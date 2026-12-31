"""Check that V53 cache lookups inspect exactly the selected V51 input files."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import cn_base51 as base


class BaseFingerprint(unittest.TestCase):
    def setUp(self):
        work = TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name)
        self.merged = self.root/'merged'
        self.tree = self.merged/'madomagi'
        self.asset = self.tree/'resource/image_native/mini/anime/a.png'
        self.asset.parent.mkdir(parents=True)
        self.asset.write_bytes(b'picture')
        self.index = self.root/'base51.json'
        base.save_base(base.load_base(self.tree), self.index)
        self.packs = self.root/'packs'
        self.packs.mkdir()
        for name in base.PACKS:
            with ZipFile(self.packs/name, 'w') as archive:
                archive.writestr('madomagi/resource/item', name)

    def test_no_content_reads(self):
        for src in (self.index, self.packs, self.merged):
            with self.subTest(src=src):
                with patch('os.open', side_effect=AssertionError), \
                     patch('builtins.open', side_effect=AssertionError), \
                     patch('io.open', side_effect=AssertionError), \
                     patch.object(base, 'ZipFile', side_effect=AssertionError):
                    first = base.base_fingerprint(src)
                self.assertRegex(first, r'^[a-f0-9]{64}$')
                base.load_base(src)
                self.assertEqual(base.base_fingerprint(src), first)

    def test_equal_size_replacement_with_original_mtime(self):
        for src, path in ((self.index, self.index), (self.packs, self.packs/base.PACKS[4]),
                          (self.merged, self.asset)):
            with self.subTest(src=src):
                before = base.base_fingerprint(src)
                old = path.stat()
                new = self.root/'replace'
                new.write_bytes(b'x' * old.st_size)
                os.utime(new, ns=(old.st_atime_ns, old.st_mtime_ns))
                new.replace(path)
                self.assertNotEqual(base.base_fingerprint(src), before)

    def test_each_stat_field_matters(self):
        # Avoid depending on the clock resolution of the filesystem used by CI.
        original = self.index.stat()
        before = base.base_fingerprint(self.index)
        for field in ('st_dev', 'st_ino', 'st_size', 'st_mtime_ns', 'st_ctime_ns'):
            with self.subTest(field=field), patch.object(base, '_regular_stat') as read:
                for name in ('st_dev', 'st_ino', 'st_size', 'st_mtime_ns', 'st_ctime_ns'):
                    setattr(read.return_value, name, getattr(original, name) + int(name == field))
                self.assertNotEqual(base.base_fingerprint(self.index), before)

    def test_tree_members_and_noise(self):
        original = base.base_fingerprint(self.merged)
        self.assertEqual(base.base_fingerprint(self.tree), original)
        for name in ('note.txt', 'MagiaDelta51.mgpack', 'resource/.DS_Store',
                     'magica/js/entry.js', 'resource/temp/._meta'):
            p = self.tree/name
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(b'x')
        self.assertEqual(base.base_fingerprint(self.tree), original)
        for name in ('resource/new', 'package/quest/item', 'madomagi.db',
                     'magica/resource/image_web/common/grade/.png'):
            with self.subTest(name=name):
                p = self.tree/name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_bytes(b'x')
                self.assertNotEqual(base.base_fingerprint(self.tree), original)
                p.unlink()
                self.assertEqual(base.base_fingerprint(self.tree), original)

    def test_zip_selection_and_missing_archive(self):
        first = base.base_fingerprint(self.packs)
        (self.packs/'unrelated.zip').write_bytes(b'other')
        self.assertEqual(base.base_fingerprint(self.packs), first)
        (self.packs/base.PACKS[-1]).unlink()
        with self.assertRaisesRegex(ValueError, 'Missing'):
            base.base_fingerprint(self.packs)

    def test_linked_inputs(self):
        for src, path in ((self.index, self.index), (self.packs, self.packs/base.PACKS[0]),
                          (self.merged, self.tree), (self.tree, self.asset.parent),
                          (self.tree, self.asset)):
            with self.subTest(path=path):
                target = self.root/'target'
                path.rename(target)
                path.symlink_to(target)
                with self.assertRaises(ValueError):
                    base.base_fingerprint(src)
                path.unlink()
                target.rename(path)


if __name__ == '__main__':
    unittest.main()
