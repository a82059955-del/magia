"""Exercise the V53 cache with independent staging trees and real V51 IPA checks."""
from contextlib import ExitStack, redirect_stdout
import io
import os
import plistlib
import unittest
from unittest.mock import patch
from zipfile import ZipFile

from cn_base51 import save_base
import cn_cache53 as cache
from cn_split51 import BASIC, SPLIT, UP, WEB, dump, read_pack, sha, verify51
import test_cn_split51 as fixture


class SplitCache(unittest.TestCase):
    def setUp(self):
        self.sample = fixture.Split()
        self.sample.setUp()
        self.addCleanup(self.sample.doCleanups)
        self.root = self.sample.root
        self.base = self.root/'base51.json'
        save_base(self.sample.index, self.base)
        self.cache = self.root/'split.zip'
        # Use the real index parser and splitter. Only the 15-pack minimum
        # size and category thresholds are inappropriate for this tiny base.
        checks = patch.object(cache, 'validate_base')
        checks.start()
        self.addCleanup(checks.stop)

    def build(self, name, *, hit=False, previous=None, refresh=False, enabled=True, publish=True):
        folder = self.root/name
        app = folder/fixture.ROOT
        files = dict(self.sample.files)
        files[UP+'plan.json'] = dump(self.sample.plan)
        for key, data in files.items():
            path = app/key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        with redirect_stdout(io.StringIO()), \
             patch.object(cache, 'load_base', wraps=cache.load_base) as load, \
             patch.object(cache, 'stage51', wraps=cache.stage51) as stage:
            removed, index, commit = cache.prepare_split(
                app, self.base, folder, previous, self.cache if enabled else None, refresh)
        self.assertEqual(load.call_count, int(not hit))
        self.assertEqual(stage.call_count, int(not hit))
        self.assertEqual(index, None if hit else self.sample.index)
        self.assertEqual(callable(commit), enabled and not hit)
        target = folder/'new.ipa'
        with ZipFile(target, 'w') as z:
            for path in app.rglob('*'):
                key = path.relative_to(app).as_posix()
                if path.is_file() and key not in removed:
                    z.write(path, fixture.ROOT+key)
        with ZipFile(target) as z:
            prefix = fixture.ROOT+WEB
            info = verify51(z, prefix, folder, index)
            if hit:
                self.assertEqual(info, verify51(z, prefix, folder, self.sample.index))
            expected = (files.keys() | {SPLIT, BASIC}) - removed
            self.assertEqual(set(z.namelist()), {fixture.ROOT+k for k in expected})
            for key in files.keys() - removed:
                self.assertEqual(z.read(fixture.ROOT+key), files[key])
        if commit and publish:
            commit()
        return folder, removed

    def test_logic_only_build_and_no_cache_match(self):
        cold, removed = self.build('first')
        self.assertEqual(removed, {UP+fixture.BASE, UP+fixture.BANNER, UP+fixture.OTHER,
                                   WEB+fixture.WEB_ART, fixture.NATIVE})
        with ZipFile(self.cache) as z:
            self.assertEqual(set(z.namelist()), {cache.PACK, cache.MANIFEST, 'base51.txt', 'proof.json'})
        self.sample.files.update({WEB+'engine.js': b'edited', WEB+'entry.js': b'new',
                                  'Game': b'current binary', 'MagiaOffline.dylib': b'current library'})
        hot, hot_removed = self.build('renamed', hit=True)
        uncached, fresh_removed = self.build('standalone', enabled=False)
        self.assertEqual(hot_removed, removed)
        self.assertEqual(fresh_removed, removed)
        for path in (cache.MANIFEST, cache.PACK, fixture.ROOT+BASIC):
            self.assertEqual((cold/path).read_bytes(), (hot/path).read_bytes())
            self.assertEqual((uncached/path).read_bytes(), (hot/path).read_bytes())

    def test_resource_changes_and_base_replacement(self):
        self.build('first')
        self.sample.files[fixture.NATIVE] = b'\xff\xd8\xff' + b'1'*8
        self.assertNotIn(fixture.NATIVE, self.build('native')[1])
        self.sample.files[WEB+fixture.WEB_ART] = fixture.PIC[:-1] + b'x'
        self.assertNotIn(WEB+fixture.WEB_ART, self.build('web')[1])
        self.sample.index[fixture.NATIVE] = fixture.identity(self.sample.files[fixture.NATIVE])
        save_base(self.sample.index, self.base)
        self.assertIn(fixture.NATIVE, self.build('reindexed')[1])
        del self.sample.files[fixture.NATIVE]
        self.assertNotIn(fixture.NATIVE, self.build('deleted')[1])
        self.build('repeat', hit=True)

    def test_stale_plan_cannot_hide_changed_staged_update(self):
        self.build('first')
        previous = self.cache.read_bytes()
        self.sample.files[UP+fixture.BANNER] = b'unplanned edit'
        with self.assertRaisesRegex(ValueError, 'Staged update changed'):
            self.build('changed')
        self.assertEqual(self.cache.read_bytes(), previous)

    def test_plan_change_and_upgrades_on_hit(self):
        first = self.build('first')[0]/cache.MANIFEST
        replacement = fixture.PIC + b'v2'
        self.sample.update(fixture.BANNER, replacement, 'Pack68', 'known')
        second = self.build('second')[0]/cache.MANIFEST
        self.assertNotEqual(first.read_bytes(), second.read_bytes())
        upgrade = 'MagiaUpgrade51.mgpack'
        changed = self.build('upgrade', previous=first, hit=True)[0]/upgrade
        self.assertEqual(dict(read_pack(changed)), {sha(replacement): replacement})
        empty = self.build('same', previous=second, hit=True)[0]/upgrade
        self.assertEqual(empty.stat().st_size, 12)
        self.assertEqual(list(read_pack(empty)), [])
        self.sample.index['madomagi.db'] = fixture.identity(b'different')
        save_base(self.sample.index, self.base)
        self.build('other')
        with self.assertRaisesRegex(ValueError, 'Base packs differ'):
            self.build('incompatible', previous=second, hit=True)

    def test_truncation_and_wrong_member_digest(self):
        first, _ = self.build('first')
        self.cache.write_bytes(self.cache.read_bytes()[:15])
        self.build('truncated')
        # Construct a valid ZIP with a damaged pack. CRC alone cannot catch this.
        with ZipFile(self.cache) as z:
            members = {name:z.read(name) for name in z.namelist()}
        members[cache.PACK] = b'bad pack'
        with ZipFile(self.cache, 'w') as z:
            for name, data in members.items():
                z.writestr(name, data)
        repaired, _ = self.build('repaired')
        self.assertEqual((first/cache.PACK).read_bytes(), (repaired/cache.PACK).read_bytes())
        self.build('repeat', hit=True)

    def test_refresh_and_deferred_publication(self):
        self.build('unchecked', publish=False)
        self.assertFalse(self.cache.exists())
        self.build('first')
        self.build('forced', refresh=True)
        self.build('warm', hit=True)
        previous = self.cache.read_bytes()
        with patch.object(cache, 'RULES', cache.RULES + ('cn_resources43.py',)):
            self.build('changed-rules', publish=False)
        self.assertEqual(previous, self.cache.read_bytes())
        self.build('rollback', hit=True)

    def test_change_during_split_does_not_publish(self):
        original = cache.stage51
        def change(*args):
            result = original(*args)
            save_base(self.sample.index, self.base)
            return result
        with patch.object(cache, 'stage51', change), self.assertRaisesRegex(ValueError, 'Base changed'):
            self.build('unstable')
        self.assertFalse(self.cache.exists())

    def test_repack_uses_fresh_binary_and_checks_before_publication(self):
        import repack_cn_ipa
        source = self.root/'extracted'
        app = source/fixture.ROOT
        web = self.root/'offline-web'
        binary, lib = self.root/'patched', self.root/'MagiaOffline.dylib'
        self.sample.files[UP+'plan.json'] = dump(self.sample.plan)
        for key, data in self.sample.files.items():
            path = (self.root if key.startswith('offline-web/') else app)/key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        (app/'Game').write_bytes(b'original')
        (app/'Info.plist').write_bytes(plistlib.dumps({'CFBundleExecutable': 'Game'}))
        with ExitStack() as stack:
            # The fixture already supplies staged resources. Exercise the actual
            # copy, argument handling, IPA writer, split verifier and cache commit.
            for name in ('cn_offline50.stage_offline50', 'cn_gallery50.stage_gallery50',
                         'cn_frontend50.stage_frontend50', 'cn_web_v26.stage',
                         'cn_resources43.stage43', 'cn_sd44.verify_native44'):
                stack.enter_context(patch(name))
            stack.enter_context(patch('cn_sd44.native44', return_value={}))
            check = stack.enter_context(patch('cn_resources43.verify43'))
            stack.enter_context(patch.dict(os.environ, {'MG_VERIFY51':'0', 'MG_PREVIOUS51':''}))
            stack.enter_context(redirect_stdout(io.StringIO()))
            for name in ('failed', 'cold', 'hot'):
                out = self.root/name/'game.ipa'
                out.parent.mkdir()
                binary.write_bytes(name.encode())
                lib.write_bytes(b'lib-'+name.encode())
                argv = ['repack', source, binary, lib, out, web, '--web-v31',
                        '--slim51', self.base, '--cache53', self.cache, '--defer-cache53']
                pending = out.parent/'split53.pending'
                with patch('sys.argv', list(map(str, argv))), \
                     patch.object(cache, 'stage51', wraps=cache.stage51) as stage:
                    if name == 'failed':
                        check.side_effect = ValueError('staging failed')
                        with self.assertRaisesRegex(ValueError, 'staging failed'):
                            repack_cn_ipa.main()
                        self.assertFalse(self.cache.exists())
                        self.assertFalse(pending.exists())
                        check.side_effect = None
                        continue
                    repack_cn_ipa.main()
                    self.assertEqual(stage.call_count, int(name == 'cold'))
                    if name == 'cold':
                        self.assertFalse(self.cache.exists())
                        pending.replace(self.cache)
                    self.assertFalse(pending.exists())
                with ZipFile(out) as ipa:
                    verify51(ipa, fixture.ROOT+WEB, out.parent, self.sample.index)
                    self.assertEqual(ipa.read(fixture.ROOT+'Game'), binary.read_bytes())
                    self.assertEqual(ipa.read(fixture.ROOT+lib.name), lib.read_bytes())
                self.assertEqual((app/'Game').read_bytes(), b'original')


if __name__ == '__main__':
    unittest.main()
