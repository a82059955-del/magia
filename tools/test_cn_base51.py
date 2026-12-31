"""python3 tools/test_cn_base51.py"""
import ast
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import stat
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile, ZipInfo

import cn_base51 as base


class Base51(unittest.TestCase):
    def setUp(self):
        work = tempfile.TemporaryDirectory()
        self.addCleanup(work.cleanup)
        self.root = Path(work.name).resolve()
        self.merged = self.root/'madomagi-merged'
        self.tree = self.merged/'madomagi'
        self.tree.mkdir(parents=True)
        self.packs = self.root/'packs'
        self.packs.mkdir()

    def archives(self):
        for name in base.PACKS:
            with ZipFile(self.packs/name, 'w') as z:
                z.writestr('madomagi/', '')
                z.writestr('madomagi/resource/item', name)
                z.writestr('magica/js/skip.js', 'script')
                z.writestr('magica/resource/image_web/logo.png', 'web')
                z.writestr('madomagi/.DS_Store', 'ignored')
        with ZipFile(self.packs/base.PACKS[0], 'a') as z:
            z.writestr('madomagi/package/quest/b', 'data')
            z.writestr('madomagi/madomagi.db', 'db')

    def test_identical_sources_and_reproducible_manifest(self):
        assignments = ast.parse(Path(__file__).with_name('merge_15_packs.py').read_text()).body
        packs = next(n.value for n in assignments if isinstance(n, ast.Assign)
                     and getattr(n.targets[0], 'id', None) == 'PACKS')
        self.assertEqual(base.PACKS, tuple(ast.literal_eval(packs)))
        self.archives()
        files = {'resource/item': base.PACKS[-1], 'magica/resource/image_web/logo.png': 'web',
                 'madomagi.db': 'db', 'package/quest/b': 'data'}
        expected = {}
        for k, v in files.items():
            path = self.tree/k
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(v.encode())
            expected[k] = (sha256(v.encode()).hexdigest(), len(v))
        (self.tree/'resource/.DS_Store').write_bytes(b'ignore')
        for src in (self.tree, self.merged, self.packs):
            self.assertEqual(base.load_base(src), expected)
        output = self.root/'base.json'
        base.save_base(expected, output)
        first = output.read_bytes()
        self.assertEqual(base.load_base(output), expected)
        base.save_base(dict(reversed(list(expected.items()))), output)
        self.assertEqual(output.read_bytes(), first)
        obj = json.loads(first)
        obj['files']['resource/item'][1] += 1
        output.write_text(json.dumps(obj))
        with self.assertRaisesRegex(ValueError, 'digest'):
            base.load_base(output)
        with self.assertRaisesRegex(ValueError, 'Incomplete'):
            base.validate_base(expected)

    def test_missing_and_unsafe_archives(self):
        self.archives()
        path = self.packs/base.PACKS[0]
        path.unlink()
        with self.assertRaisesRegex(ValueError, 'Missing'):
            base.load_base(self.packs)
        link = ZipInfo('madomagi/linked')
        link.external_attr = (stat.S_IFLNK | 0o777) << 16
        for unsafe in ('madomagi/../escape', 'madomagi//test', 'madomagi/C:/foo',
                       '/madomagi/item', 'madomagi/a\\b', 'magica/resource/image_web/./x', link):
            with ZipFile(path, 'w') as z:
                z.writestr(unsafe, b'bad')
            with self.assertRaises(ValueError):
                base.load_base(self.packs)
        self.assertFalse((self.root/'escape').exists())

    def test_links_and_bad_index(self):
        linked = self.tree/'resource'
        for dst in (self.packs, self.root/'absent'):
            linked.symlink_to(dst)
            with self.assertRaises(ValueError):
                base.load_base(self.merged)
            linked.unlink()
        out = self.root/'bad.json'
        out.write_text('{"files":{},"files":{}}')
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            base.load_base(out)
        for key, value in (('../foo', ('0'*64, 1)), ('a', ('0'*64, True)),
                           ('a', ('oops', 1)), ('a', ('0'*64, -1))):
            with self.assertRaises(ValueError):
                base.save_base({key:value}, out)

    def test_stream_and_sanity(self):
        data = b'x'*(base.CHUNK+15)
        class Stream(BytesIO):
            def read(self, size):
                assert 0 < size <= base.CHUNK
                return super().read(size)
        self.assertEqual(base._hash(Stream(data), len(data)), (sha256(data).hexdigest(),len(data)))
        with self.assertRaisesRegex(ValueError, 'Truncated'):
            base._hash(Stream(data), len(data)+1)
        # Small fixtures exercise threshold arithmetic without writing 15 GB.
        index = {k: ('0'*64, n) for k, n in base.CORE.items()}
        index.update({f'resource/movie/char/{i}': ('a'*64, 2 << 30) for i in range(9)})
        with patch.object(base, 'BASELINE', {'resource/movie': 10, 'resource/movie/char': 10}):
            base.validate_base(index)
            del index['resource/movie/char/0']
            with self.assertRaisesRegex(ValueError, 'resource/movie'):
                base.validate_base(index)

    def test_explicit_parents_metadata_and_aliases(self):
        # A build on macOS often enters the resource folder via /var or /tmp.
        alias = self.root/'var'
        alias.symlink_to(self.merged)
        (self.tree/'resource').mkdir()
        image = self.tree/'magica/resource/image_web/common/grade/.png'
        image.parent.mkdir(parents=True)
        image.write_bytes(b'web')
        (self.tree/'resource/.partial').write_bytes(b'partial')
        (self.tree/'local-note.txt').write_bytes(b'irrelevant')
        (self.tree/'MagiaDelta51.mgpack').write_bytes(b'unrelated')
        (self.tree/'magica/index.html').write_bytes(b'Android')
        (self.tree/'resource/._file').write_bytes(b'Finder')
        expected = {'magica/resource/image_web/common/grade/.png': (sha256(b'web').hexdigest(), 3)}
        self.assertEqual(base.load_base(alias/'madomagi'), expected)
        self.assertEqual(base.load_base(self.packs/'..'/'madomagi-merged'), expected)
        base.save_base(expected, alias/'index.json')
        self.assertEqual(base.load_base(alias/'index.json'), expected)
        with self.assertRaises(ValueError):
            base.load_base(alias)
        (self.tree/'resource/linked').symlink_to(image)
        with self.assertRaises(ValueError):
            base.load_base(self.tree)

    def test_zip_directory_selection(self):
        self.archives()
        (self.packs/'resource').mkdir()
        (self.packs/'resource/unrelated').write_bytes(b'unrelated')
        (self.packs/'other.zip').write_bytes(b'other')
        self.assertEqual(base.load_base(self.packs)['resource/item'][0],
                         sha256(base.PACKS[-1].encode()).hexdigest())
        (self.packs/base.PACKS[2]).unlink()
        with self.assertRaisesRegex(ValueError, 'Missing'):
            base.load_base(self.packs)

    def test_core_headers_and_live2d(self):
        with patch.object(base, 'CORE', {'madomagi.db': 16, 'asset_config.json': 1}):
            for name, head in [('madomagi.db', b'SQLite format 3\0'),
                               ('asset_config.json', b'\xef\xbb\xbf \n{"version":42}')]:
                self.assertEqual(base._hash(BytesIO(head), len(head), name),
                                 (sha256(head).hexdigest(), len(head)))
                with self.assertRaisesRegex(ValueError, 'header'):
                    base._hash(BytesIO(b'?'*len(head)), len(head), name)
        index = {k: ('0'*64, n) for k, n in base.CORE.items()}
        prefix = 'resource/image_native/live2d'
        index[prefix+'/100100/model.moc3'] = ('a'*64, 12 << 30)
        with patch.object(base, 'BASELINE', {prefix+'_v4': 1}):
            base.validate_base(index)
        self.assertNotIn(prefix+'_v4/100100/model.moc3', index)
        index[prefix+'_v4/100100/model.moc3'] = ('a'*64, 12 << 30)
        with patch.object(base, 'BASELINE', {prefix+'_v4': 2}):
            with self.assertRaisesRegex(ValueError, 'live2d_v4'):
                base.validate_base(index)


if __name__ == '__main__':
    unittest.main()
