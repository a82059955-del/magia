"""Exercise the independent full/slim comparison using small local 15-pack fixtures."""
from contextlib import redirect_stdout
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZIP_DEFLATED, ZipFile

from cn_base51 import PACKS, load_base, save_base
import cn_cache53 as cache
from cn_split51 import BASIC, SPLIT, UP, WEB, dump, external, make_upgrade, read_pack, sha, write_pack
import verify_cn_split51 as compare


ROOT = 'Payload/Game.app/'
STEM = 'resource/image_native/mini/anime/mini_121700_r'
EXPORT = STEM + '.ExportJson'
SHEET = STEM + '0.png'
PLIST = STEM + '0.plist'
IMAGE = 'resource/image_web/item/55.png'
UPDATE = 'resource/scenario/json/adv/55.json'
PNG = b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR' + bytes(16)


def current(key):
    return key.replace('/anime/', '/anime_v2/')


def archive(path, files):
    with ZipFile(path, 'w', compression=ZIP_DEFLATED) as out:
        for key, payload in files.items():
            out.writestr(ROOT + key, payload)


class SplitComparison(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.base = self.root / 'packs'
        self.base.mkdir()
        # Exercise real ZIP precedence, index checks and cache reuse. Only skip
        # validate_base's minimum total size, file count and category checks.
        for module in (cache, compare):
            guard = patch.object(module, 'validate_base')
            guard.start()
            self.addCleanup(guard.stop)
        self.original = {SHEET: PNG, PLIST: b'bplist00',
                         EXPORT: b'{"config_file_path":["mini_121700_r0.plist"],'
                                 b'"config_png_path":["mini_121700_r0.png"]}'}
        for name in PACKS:
            with ZipFile(self.base / name, 'w') as z:
                if name == PACKS[0]:
                    z.writestr('madomagi/madomagi.db', b'db')
                    z.writestr('madomagi/' + current(SHEET), PNG[:-1] + b'A')
                    z.writestr(external(IMAGE), PNG[:-1] + b'B')
                if name == PACKS[-1]:
                    for key in (SHEET, PLIST):
                        z.writestr('madomagi/' + current(key), self.original[key])
        self.index = self.root / 'base51.json'
        save_base(load_base(self.base), self.index)

    def build(self, name='cold', *, legacy=False, native=None, image=PNG+b'web'):
        folder = self.root / name
        app = folder / ROOT
        files = dict(self.original)
        # The plan and native layer reference the same bytes at two paths.
        plan = {}
        if legacy:
            del files[EXPORT]
        else:
            files[WEB + IMAGE] = image
            files[UP + UPDATE] = files[EXPORT]
            plan[UPDATE] = dict(layer='JS101', policy='delta', sha=sha(files[EXPORT]), bytes=len(files[EXPORT]))
            if native is not None:
                files[EXPORT] = native
        files.update({'Game': b'executable', UP + 'plan.json': dump(plan)})
        for key, data in files.items():
            dest = app / key
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        with redirect_stdout(io.StringIO()):
            removed, index, publish = cache.prepare_split(app, self.index, folder, cache=self.root/'cache.zip')
        if publish:
            publish()
        self.full = folder / 'full.ipa'
        self.slim = folder / 'slim.ipa'
        self.pack = folder / cache.PACK
        self.files = files
        self.remaining = {k: v for k, v in files.items() if k not in removed}
        self.remaining[BASIC] = (app/BASIC).read_bytes()
        self.remaining[SPLIT] = (app/SPLIT).read_bytes()
        self.info = json.loads(self.remaining[SPLIT])
        archive(self.full, files)
        archive(self.slim, self.remaining)
        return index is None

    def verify(self, base=None):
        return compare.verify(self.full, self.slim, base or self.base, self.pack)

    def test_full_reconstruction_and_cache(self):
        self.assertFalse(self.build())
        result = self.verify()
        self.assertEqual(self.info['native'][SHEET]['path'], current(SHEET))
        self.assertEqual(self.info['native'][EXPORT]['path'], EXPORT)
        self.assertEqual(self.info['web'][IMAGE]['path'], external(IMAGE))
        self.assertEqual(result['providers']['native_base']['files'], 2)
        self.assertEqual(result['providers']['native_delta']['files'], 1)
        self.assertEqual(result['providers']['web_delta']['files'], 1)
        self.assertEqual(result['providers']['updates_delta']['files'], 1)
        self.assertEqual(result['cumulative_members'], 2)
        self.assertEqual(result['restored_files'], 5)
        self.assertEqual(result['full_ipa_bytes'], self.full.stat().st_size)
        self.assertEqual(result['slim_ipa_bytes'], self.slim.stat().st_size)
        self.assertEqual(result['saved_ipa_bytes'], self.full.stat().st_size - self.slim.stat().st_size)
        self.assertEqual(result['pack_bytes'], self.pack.stat().st_size)
        self.assertTrue(self.build('warm'))
        self.assertEqual(self.verify(self.index), dict(result, base_input='index'))

    def test_cross_path_donor(self):
        self.build(image=PNG)
        stats = self.verify()
        row = self.info['web'][IMAGE]
        self.assertEqual((row['path'], row['reuse']), (external(IMAGE), current(SHEET)))
        self.assertEqual(stats['providers']['web_base']['files'], 1)
        self.assertEqual(stats['cumulative_members'], 1)
        self.assertTrue(self.build('warm', image=PNG))
        self.assertEqual(self.verify(), stats)
        self.info['web'][IMAGE]['reuse'] = 'resource/unknown.png'
        self.remaining[SPLIT] = dump(self.info)
        archive(self.slim, self.remaining)
        with self.assertRaises(ValueError):
            self.verify()

    def test_v51_base_alias_and_empty_pack(self):
        self.build(legacy=True)
        stats = self.verify()
        self.assertEqual(stats['cumulative_members'], 0)
        self.assertEqual(stats['providers']['native_base']['files'], 2)
        self.assertEqual(stats['restored_files'], 2)

    def test_upgrade_from_v51_and_repeat(self):
        self.build('old', legacy=True)
        self.build('new')
        previous = self.root/'old'/cache.MANIFEST
        current = self.root/'new'/cache.MANIFEST
        upgrade = self.root/'upgrade.mgpack'
        with redirect_stdout(io.StringIO()):
            make_upgrade(previous, current, self.pack, upgrade)
            self.assertEqual(dict(read_pack(upgrade)), dict(read_pack(self.pack)))
            make_upgrade(current, current, self.pack, upgrade)
            self.assertEqual(list(read_pack(upgrade)), [])

    def test_only_native_changed(self):
        self.build()
        old = self.root/'cold'/cache.MANIFEST
        changed = self.original[EXPORT] + b'\n'
        self.assertFalse(self.build('new', native=changed))
        self.assertEqual(self.verify()['cumulative_members'], 3)
        upgrade = self.root/'upgrade.mgpack'
        with redirect_stdout(io.StringIO()):
            make_upgrade(old, self.root/'new'/cache.MANIFEST, self.pack, upgrade)
        self.assertEqual(dict(read_pack(upgrade)), {sha(changed): changed})
        # Having a valid updates + web pack cannot mask a missing native entry.
        members = dict(read_pack(self.pack))
        del members[sha(changed)]
        write_pack(self.pack, members)
        with self.assertRaisesRegex(ValueError, 'Cannot reconstruct .*ExportJson'):
            self.verify()

    def test_delta_damage_or_wrong_membership(self):
        self.build()
        saved = self.pack.read_bytes()
        members = dict(read_pack(self.pack))
        self.pack.write_bytes(saved[:-1])
        with self.assertRaises(ValueError):
            self.verify()
        for data in ({}, {sha(PNG): PNG}, {**members, sha(b'x'): b'x'}):
            write_pack(self.pack, data)
            with self.assertRaises(ValueError):
                self.verify()

    def test_wrong_native_provider_even_when_digest_matches(self):
        self.build()
        self.info['native'][EXPORT]['path'] = current(EXPORT)
        self.remaining[SPLIT] = dump(self.info)
        archive(self.slim, self.remaining)
        with self.assertRaisesRegex(ValueError, 'Invalid native provider'):
            self.verify()

    def test_protected_native_and_reserved_paths(self):
        self.build()
        row = self.info['native'].pop(EXPORT)
        original = self.files.pop(EXPORT)
        # The same payload at a protected path is not an allowed removal.
        protected = 'resource/image_native/bg/web/web_0002.jpg'
        self.info['native'][protected] = dict(row, path=protected)
        archive(self.full, {**self.files, protected: original})
        archive(self.slim, {**self.remaining, SPLIT: dump(self.info)})
        with self.assertRaisesRegex(ValueError, 'Invalid native provider'):
            self.verify()
        # A V43 update owns both spellings, even with a matching hash.
        del self.info['native'][protected]
        self.info['native'][EXPORT] = row
        plan = json.loads(self.files[UP + 'plan.json'])
        for path, data in ((current(EXPORT), original), (IMAGE, PNG), (IMAGE.replace('.png', '.PNG'), PNG)):
            row = dict(layer='JS102', policy='delta', bytes=len(data), sha=sha(data))
            raw = dump({**plan, path: row})
            self.info['plan'] = sha(raw)
            extra = {UP + 'plan.json': raw, UP + path: data}
            archive(self.full, {**self.files, **extra, EXPORT: original})
            archive(self.slim, {**self.remaining, **extra, SPLIT: dump(self.info)})
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, 'overlapping path'):
                self.verify()

    def test_tampered_full_slim_and_base(self):
        self.build()
        for key in (EXPORT, SHEET, WEB + IMAGE, UP + UPDATE, 'Game'):
            bad = self.files[key][:-1] + b'X'
            archive(self.full, {**self.files, key: bad})
            with self.subTest(key=key), self.assertRaises(ValueError):
                self.verify()
        archive(self.full, self.files)
        archive(self.slim, {**self.remaining, 'Game': b'new binary'})
        with self.assertRaisesRegex(ValueError, 'Retained entry'):
            self.verify()
        archive(self.slim, self.remaining)
        with ZipFile(self.base / PACKS[-1], 'w') as z:
            z.writestr('madomagi/' + current(SHEET), PNG[:-1] + b'X')
            z.writestr('madomagi/' + current(PLIST), self.original[PLIST])
        with self.assertRaisesRegex(ValueError, 'base index differs'):
            self.verify()


if __name__ == '__main__':
    unittest.main()
