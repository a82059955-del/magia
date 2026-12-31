"""Build through the real IPA writer with small, already staged test data."""
from contextlib import ExitStack, redirect_stdout
from io import StringIO
import json
import os
from pathlib import Path
import plistlib
import shutil
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import cn_cache53 as cache
import cn_incremental55 as inc
import cn_resources43 as updates
from cn_resources43 import stage43, verify43
from cn_base51 import save_base
from cn_split51 import SPLIT, UP, WEB, dump, sha, read_pack
import repack_cn_ipa as repack
import test_cn_split51 as fixture


class Incremental(unittest.TestCase):
    def setUp(self):
        self.sample = fixture.Split()
        self.sample.setUp()
        self.addCleanup(self.sample.doCleanups)
        self.root = self.sample.root
        self.cache = self.root/'split.zip'
        self.out = self.root/'release.mgpack'
        self.src = self.root/'extracted'
        self.app = self.src/fixture.ROOT
        self.base = self.root/'madomagi'
        self.base.mkdir()
        (self.base/'madomagi.db').write_bytes(b'base')
        self.put(self.base/fixture.NATIVE, self.sample.files[fixture.NATIVE])
        self.sample.files[UP+'plan.json'] = dump(self.sample.plan)
        for key, data in self.sample.files.items():
            self.put((self.root if key.startswith('offline-web/') else self.app)/key, data)
        (self.app/'Info.plist').write_bytes(plistlib.dumps({'CFBundleExecutable':'Game'}))
        (self.app/'Game').write_bytes(b'original')
        self.model = self.app/'resource/image_native/live2d/210300'
        self.put(self.model/'model.json', b'{"model":"model.moc","textures":["model.1024/texture_00.png"]}')
        self.put(self.model/'model.moc', b'moc'+bytes(8))
        self.put(self.model/'model.1024/texture_00.png', fixture.PIC)
        self.put(self.model/'mtn/motion_013.mtn', b'motion')
        self.stack = ExitStack()
        self.addCleanup(self.stack.close)
        for name in ('cn_offline50.stage_offline50', 'repack_cn_ipa.stage_pages',
                     'cn_resources43.stage43',
                     'cn_resources43.verify43', 'cn_sd44.verify_native44', 'cn_cache53.validate_base'):
            self.stack.enter_context(patch(name))
        self.stack.enter_context(patch('cn_sd44.native44', return_value={}))
        self.web_stage = self.stack.enter_context(patch('cn_web_v26.stage'))

    @staticmethod
    def put(path, data):
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)

    def build(self, name, *, cold=False, code_only=False, refresh=False, previous='', reuse=False):
        dest = self.root/name
        dest.mkdir()
        binary, lib = self.root/'patched', self.root/'MagiaOffline.dylib'
        binary.write_bytes(name.encode())
        lib.write_bytes(b'lib-'+name.encode())
        argv = ['repack', self.src, binary, lib, dest/'game.ipa', self.root/'offline-web',
                '--web-v31', '--slim51', self.base, '--cache53', self.cache]
        env = {'MG_VERIFY51':str(int(refresh)), 'MG_CODE_ONLY51':str(int(code_only)),
               'MG_PREVIOUS51':str(previous)}
        if code_only and not refresh:
            argv.extend(['--published55', self.out])
        with patch('sys.argv', list(map(str, argv))), patch.dict(os.environ, env), \
                patch.object(cache, 'stage51', wraps=cache.stage51) as split, redirect_stdout(StringIO()):
            repack.main()
            self.assertEqual(split.call_count, int(cold))
            self.assertEqual((dest/'reuse55.json').exists(), reuse)
            if not reuse:
                (dest/cache.PACK).replace(self.out)
            inc.confirm_pack(self.cache, self.out, dest/'reuse55.json')
        with ZipFile(dest/'game.ipa') as z:
            from cn_replay_assets62 import replay_assets62
            for asset,raw in replay_assets62(fixture.ROOT).items():
                self.assertEqual(z.namelist().count(asset),1)
                self.assertEqual(z.read(asset),raw)
            self.assertEqual(z.read(fixture.ROOT+'Game'), binary.read_bytes())
            self.assertEqual(z.read(fixture.ROOT+lib.name), lib.read_bytes())
            self.assertEqual(z.read(fixture.ROOT+fixture.SD), self.sample.files[fixture.SD])
            self.assertEqual(z.read(fixture.ROOT+SPLIT), (dest/cache.MANIFEST).read_bytes())
        self.assertEqual((self.app/'Game').read_bytes(), b'original')
        self.assertEqual(self.web_stage.call_args.kwargs['native_catalog'], [['210300'],{'210300':[[],[13]]}])
        return dest

    def test_skip_raw_trees_reuse_output_and_catalog(self):
        cold = self.build('cold', cold=True)
        with patch.object(inc, '_tree', side_effect=AssertionError('native enumeration')):
            warm = self.build('warm')
            stamp = self.out.stat()
            original_stamp = inc._stamp
            def check_stamp(path, kind):
                self.assertNotEqual(Path(path), self.app/fixture.NATIVE)
                self.assertNotEqual(Path(path), self.base/fixture.NATIVE)
                return original_stamp(path, kind)
            with patch.object(inc, 'base_fingerprint', side_effect=AssertionError('base enumeration')), \
                 patch.object(cache, 'base_fingerprint', side_effect=AssertionError('base enumeration')), \
                 patch.object(inc, '_stamp', check_stamp), \
                 patch.object(cache, '_copy_pack', side_effect=AssertionError('copied cumulative pack')):
                fast = self.build('fast', code_only=True, reuse=True, previous=cold/cache.MANIFEST)
            self.assertEqual(self.out.stat().st_ino, stamp.st_ino)
            self.assertEqual((fast/cache.MANIFEST).read_bytes(), (warm/cache.MANIFEST).read_bytes())
            self.assertEqual(list(read_pack(fast/'MagiaUpgrade51.mgpack')), [])
            with ZipFile(cold/'game.ipa') as a, ZipFile(fast/'game.ipa') as b:
                self.assertEqual(set(a.namelist()), set(b.namelist()))
                for key in a.namelist():
                    if key not in (fixture.ROOT+'Game', fixture.ROOT+'MagiaOffline.dylib'):
                        self.assertEqual(a.read(key), b.read(key))

    def test_normal_edit_and_directory_invalidation(self):
        self.build('cold', cold=True)
        src = self.app/fixture.NATIVE
        old = src.stat()
        changed = src.read_bytes()[:-1]+b'9'
        src.write_bytes(changed)
        os.utime(src, ns=(old.st_atime_ns, old.st_mtime_ns))
        hot = self.build('changed', cold=True)
        self.assertEqual(json.loads((hot/cache.MANIFEST).read_bytes())['native'][fixture.NATIVE]['sha'], sha(changed))
        other = src.with_name('another.jpg')
        other.write_bytes(changed)
        self.build('added', cold=True)
        other.unlink()
        self.build('deleted', cold=True)
        self.build('warm')
        (self.base/fixture.NATIVE).write_bytes(changed)
        self.build('base-change', cold=True)

    def test_update_volumes_skip_external_only(self):
        # Use the real volume reader, split, IPA writer and verification pass.
        # The general scenario and the iOS-specific correction must stay.
        shutil.rmtree(self.root/UP)
        self.put(self.root/WEB/'talk/lines.js', b'')
        root = self.root/'Resources43'
        root.mkdir()
        volume = root/'data-000.zip'
        plan = {}
        with ZipFile(volume, 'w') as archive:
            for i in range(2821):
                key = {0:fixture.GENERAL, 1:fixture.SD}.get(i, f'resource/test/{i}.png')
                data = fixture.DATA if i == 0 else fixture.PIC
                plan[key] = dict(layer='JS101', policy='exact' if i == 1 else 'delta',
                                 bytes=len(data), sha=sha(data))
                archive.writestr(key, data)
        self.put(root/'index.json', dump(dict(files=plan, parts={volume.name:sha(volume.read_bytes())})))
        self.stack.enter_context(patch.object(updates, 'ROOT', root))
        self.stack.enter_context(patch.object(updates, 'update_plan'))
        self.stack.enter_context(patch.object(updates, 'voices43', return_value=({}, [])))
        self.stack.enter_context(patch.object(updates, 'sd44', return_value={}))
        updates.stage43.side_effect = lambda web, **kw: stage43(web, root, **kw)
        updates.verify43.side_effect = verify43
        cold = self.build('cold', cold=True)
        read = ZipFile.read
        seen = []
        def trace(archive, name, *args, **kwargs):
            if Path(archive.filename) == volume:
                seen.append(name.filename if hasattr(name, 'filename') else name)
            return read(archive, name, *args, **kwargs)
        with patch.object(ZipFile, 'read', trace):
            hot = self.build('hot', code_only=True, reuse=True)
        self.assertEqual(seen, [fixture.GENERAL, fixture.SD])
        self.assertEqual((cold/cache.MANIFEST).read_bytes(), (hot/cache.MANIFEST).read_bytes())
        with ZipFile(cold/'game.ipa') as a, ZipFile(hot/'game.ipa') as b:
            self.assertEqual(set(a.namelist()), set(b.namelist()))
            for path in a.namelist():
                if path.startswith(fixture.ROOT+UP):
                    self.assertEqual(a.read(path), b.read(path))
        volume.write_bytes(b'broken')
        with self.assertRaisesRegex(ValueError, 'V43 corrupt'):
            self.build('broken', code_only=True)

    def test_recover_damaged_pack_cache_and_output(self):
        self.build('first', cold=True)
        good = self.out.read_bytes()
        self.out.write_bytes(b'bad')
        self.build('recover', code_only=True)
        self.assertEqual(self.out.read_bytes(), good)
        reused = self.build('reuse', code_only=True, reuse=True)
        self.out.write_bytes(b'changed while building')
        with self.assertRaisesRegex(ValueError, 'changed while building'):
            inc.confirm_pack(self.cache, self.out, reused/'reuse55.json')
        self.cache.write_bytes(self.cache.read_bytes()[:10])
        self.build('recheck', code_only=True, cold=True)
        self.assertEqual(self.out.read_bytes(), good)

    def test_index_and_web_changes_and_forced_refresh(self):
        self.base = self.root/'base51.json'
        save_base(self.sample.index, self.base)
        self.build('first', cold=True)
        self.build('same', code_only=True, reuse=True)
        save_base(dict(self.sample.index, extra=fixture.identity(b'new')), self.base)
        self.build('index', cold=True, code_only=True)
        (self.root/WEB/fixture.WEB_ART).write_bytes(fixture.PIC+b'edit')
        self.build('web', cold=True, code_only=True)
        self.build('forced', refresh=True, code_only=True, cold=True)
        self.build('final', code_only=True, reuse=True)


if __name__ == '__main__':
    unittest.main()
