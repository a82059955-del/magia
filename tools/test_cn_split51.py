"""Build the same fixture twice, round-trip the split archive and issue upgrades."""
import contextlib
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from cn_split51 import (BASIC, SPLIT, UP, WEB, dump, external, make_upgrade, read_pack,
                        sha, stage51, verify51, write_pack)

ROOT = 'Payload/Game.app/'
PIC = b'\x89PNG\r\n\x1a\n' + bytes(32)
DATA = b'{"version":1}'
BASE = 'resource/scenario/json/adv/101.json'
BANNER = 'resource/image_web/banner/11.png'
OTHER = 'resource/image_web/banner/12.png'
WEB_ART = 'resource/image_web/item/11.png'
NATIVE = 'resource/image_native/bg/story/scene_22.jpg'
GENERAL = 'resource/scenario/json/general/101000.json'
SD = 'resource/image_native/mini/anime_v2/mini_405200_d_r0.png'


def identity(data):
    return sha(data), len(data)


class Split(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.app = self.root / ROOT
        self.index = {'madomagi.db': identity(b'db'), BASE: identity(DATA),
                      external(BANNER): identity(b'old'), external(WEB_ART): identity(PIC+b'web'),
                      NATIVE: identity(b'\xff\xd8\xff' + bytes(8)), SD: identity(PIC)}
        self.files = {WEB+'engine.js': b'code', WEB+WEB_ART: PIC+b'web', WEB+BANNER: PIC,
                      NATIVE: b'\xff\xd8\xff'+bytes(8), SD: PIC}
        self.plan = {}
        self.update(BASE, DATA, 'JS101', 'delta')
        self.update(BANNER, PIC, 'Pack68', 'known')
        self.update(OTHER, PIC, 'Pack68', 'known')
        self.update(GENERAL, DATA, 'JS102', 'delta')
        self.update(SD, PIC, 'CN-SD44', 'delta')

    def update(self, key, data, layer, policy):
        self.files[UP+key] = data
        self.plan[key] = dict(layer=layer, policy=policy, bytes=len(data), sha=sha(data))

    def build(self, name, previous=None):
        self.files[UP+'plan.json'] = dump(self.plan)
        for key, data in self.files.items():
            path = self.app/key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        folder = self.root/name
        with contextlib.redirect_stdout(io.StringIO()):
            removed = stage51(self.app, self.index, folder, previous)
        target = folder/'game.ipa'
        with ZipFile(target, 'w') as z:
            for key in (self.files.keys() | {SPLIT, BASIC}) - removed:
                z.write(self.app/key, ROOT+key)
        with ZipFile(target) as z:
            info = verify51(z, ROOT+WEB, folder, self.index)
        return folder, info, removed

    def test_exact_split(self):
        folder, info, removed = self.build('one')
        self.assertEqual(removed, {UP+BASE, UP+BANNER, UP+OTHER, WEB+WEB_ART, NATIVE})
        self.assertEqual(info['updates'][BASE]['source'], 'base')
        self.assertEqual(info['updates'][BANNER]['source'], 'delta')
        self.assertNotIn(external(BANNER), (self.app/BASIC).read_text().splitlines())
        self.assertIn('madomagi.db', (self.app/BASIC).read_text().splitlines())
        self.assertEqual(dict(read_pack(folder/'MagiaDelta51.mgpack')), {sha(PIC): PIC})
        for key in removed:
            self.assertEqual((self.app/key).read_bytes(), self.files[key])
        with ZipFile(folder/'game.ipa') as z:
            with self.assertRaises(ValueError):
                verify51(z, ROOT+WEB, folder, {**self.index, BASE:identity(b'edited')})

    def test_retain_unsupported_and_ship_changed_files(self):
        self.index[NATIVE] = identity(b'other')
        self.files[WEB+WEB_ART] = b'bad resource'
        self.index[external(WEB_ART)] = identity(self.files[WEB+WEB_ART])
        _, info, removed = self.build('one')
        self.assertEqual(info['native'][NATIVE]['source'], 'delta')
        self.assertIn(NATIVE, removed)
        self.assertEqual(info['web'], {})
        self.assertNotIn(WEB+WEB_ART, removed)
        self.files[UP+BASE] = b'changed during staging'
        with self.assertRaises(ValueError):
            self.build('bad')

    def test_byte_identical_update_elsewhere_in_base(self):
        donor = 'magica/resource/image_web/misc/old.png'
        self.index[donor] = identity(PIC)
        folder, info, _ = self.build('cross')
        for key in (BANNER, OTHER):
            self.assertEqual(info['updates'][key]['reuse'], donor)
            self.assertEqual(info['updates'][key]['path'], external(key))
        self.assertEqual(list(read_pack(folder/'MagiaDelta51.mgpack')), [])

    def test_retained_alias_generation(self):
        # These original files can suppress a native alias even though
        # they are not supplied by the split pack.
        key = 'resource/image_native/live2d/100100/default.json'
        movie = 'resource/movie/char/high/title.usm'
        self.files[key] = b'{"v":1}'
        self.files[movie] = b'CRID' + bytes(48)
        _, original, removed = self.build('v1')
        self.assertNotIn(key, removed)
        self.assertNotIn(movie, removed)
        self.files[WEB+'engine.js'] = b'new JavaScript'
        self.files['Game'] = b'new executable'
        _, code, _ = self.build('v2')
        self.assertEqual(original, code)
        self.files[key] = b'{"v":2}'
        _, model, _ = self.build('v3')
        self.assertNotEqual(model['aliasInputs551'], original['aliasInputs551'])
        self.files[movie] = b'CRID' + bytes(47) + b'!'
        _, film, _ = self.build('v4')
        self.assertNotEqual(film['aliasInputs551'], model['aliasInputs551'])
        self.files[NATIVE] += b'changed'
        _, external, _ = self.build('v5')
        self.assertEqual(film['aliasInputs551'], external['aliasInputs551'])
        self.assertNotEqual(film['native'], external['native'])

    def test_upgrade(self):
        old = self.build('old')[0]/'resources51.json'
        same = self.build('same', old)[0]
        self.assertEqual(list(read_pack(same/'MagiaUpgrade51.mgpack')), [])
        self.assertEqual((same/'MagiaDelta51.mgpack').read_bytes(),
                         (old.parent/'MagiaDelta51.mgpack').read_bytes())
        new = PIC + b'v2'
        self.update(BANNER, new, 'Pack68', 'known')
        path = self.build('new', old)[0]
        self.assertEqual(dict(read_pack(path/'MagiaUpgrade51.mgpack')), {sha(new): new})
        self.assertEqual(len(dict(read_pack(path/'MagiaDelta51.mgpack'))), 2)
        # A new destination needs a provider even if another location already used the hash.
        self.update(OTHER+'2.png', PIC, 'Pack68', 'known')
        path = self.build('extra', old)[0]
        self.assertEqual(len(dict(read_pack(path/'MagiaUpgrade51.mgpack'))), 2)
        with self.assertRaises(ValueError):
            make_upgrade(old, path/'resources51.json', same/'MagiaDelta51.mgpack', self.root/'x')
        self.index['madomagi.db'] = identity(b'other')
        with self.assertRaises(ValueError):
            self.build('incompatible', old)
        self.assertEqual(json.loads(old.read_bytes())['schema'], 51)

    def test_corrupt_pack_and_failed_replacement(self):
        path = self.root/'test.mgpack'
        write_pack(path, {sha(PIC): PIC})
        good = path.read_bytes()
        with self.assertRaises(ValueError):
            write_pack(path, {sha(PIC): DATA})
        self.assertEqual(path.read_bytes(), good)
        for data in (good[:7], b'x'+good[1:], good+b'x', good[:-1],
                     good[:12]+bytes(32)+good[44:], good[:-1]+bytes([good[-1]^1])):
            path.write_bytes(data)
            with self.assertRaises(ValueError):
                list(read_pack(path))


if __name__ == '__main__':
    unittest.main()
