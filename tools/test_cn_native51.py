"""Regression tests for V51 read-only native IPA candidate planning."""
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from cn_native51 import native_candidates
from cn_sd44 import FORMS

N = 'resource/image_native/'
PNG = b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR'+bytes(8)
JPG = b'\xff\xd8\xff'+bytes(8)
PLIST = b'bplist00'
VFX = b'diuG1234XFPS'
HCA = b'HCA\0'+bytes(4)+b'fmt\0'+bytes(12)
USM = b'CRID'+bytes(30)


class Native51(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.app = Path(tmp.name)/'Magia.app'
        self.base = {}

    def add(self, src, data, dst=None):
        path = self.app/src
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        self.base[dst or src] = (hashlib.sha256(data).hexdigest(), len(data))
        return path

    def plan(self, *reserved):
        return native_candidates(self.app, lambda p, h, n: self.base.get(p) == (h, n), set(reserved))

    def test_exact_only_no_side_effects(self):
        records = {
            N+'bg/story/bg_adv_31033.jpg': JPG, N+'art/icon_skill_1086.png': PNG,
            N+'card/image/card_99911_m.png': PNG, N+'memoria/memoria_1158_s.png': PNG,
            'resource/scenario/img/1100.jpg': JPG, 'resource/scenario/json/adv/s1.json': b'\xef\xbb\xbf  []',
            'resource/sound_native/voice/vo_hca.hca': HCA,
            'resource/sound_native/fullvoice/section_1/test.hca': b'\xc8\xc3\xc1\0'+HCA[4:],
            'resource/movie/char/high/movie_3017_1.usm': USM,
            'resource/movie/other/102005_defeat2.usm': USM, N+'mini/movie/movie_210700_m_r.usm': USM,
        }
        for key, data in records.items():
            self.add(key, data)
        self.assertEqual(self.plan(), {p:p for p in records})
        for key, data in records.items():
            self.assertEqual((self.app/key).read_bytes(), data)
        a, b, c, d, *_ = records
        self.base[a] = ('0'*64, len(JPG))
        self.base[b] = (self.base[b][0], 999)
        del self.base[c]
        self.assertEqual(set(self.plan(d)), set(records)-{a,b,c,d})

    def test_mapped_groups(self):
        expected = {}
        for old, new, parts in (
            ('scene/gacha', 'scene/gacha_v2', {'debug/normalCard.json': b'{}', 'Txt_Back.png': PNG}),
            ('effect/quest', 'effect/quest_v2', {'ef_hit01.vfxb': VFX, 'ef_hit01.mobile.vfxt': b'test'}),
            ('mini/anime', 'mini/anime_v2', {'mini_111111_d_l0.png': PNG, 'mini_111111_d_l0.plist': PLIST}),
            ('live2d/101700', 'live2d_v4/101700',
                {'model.model3.json': b'{}', 'model.moc3': b'MOC3abcd', 'model.1024/texture_00.png': PNG}),
        ):
            for tail, data in parts.items():
                src, dst = N+old+'/'+tail, N+new+'/'+tail
                self.add(src, data, dst)
                expected[src] = dst
        self.assertEqual(self.plan(), expected)
        for src, dst in expected.items():
            self.assertEqual(self.plan(src), self.plan(dst))
            self.assertNotIn(src, self.plan(dst))
        self.assertEqual(len(self.plan(N+'live2d_v4/101700/model.moc3')), len(expected)-3)
        del self.base[N+'effect/quest_v2/ef_hit01.vfxb']
        self.assertFalse(any('/effect/' in p for p in self.plan()))
        self.base[N+'live2d_v4/101700/model.2048/texture_00.png'] = self.base.pop(
            N+'live2d_v4/101700/model.1024/texture_00.png')
        self.assertFalse(any('/live2d/' in p for p in self.plan()))

    def test_missing_member_retains_only_its_group(self):
        mini = N+'mini/anime_v2/mini_111111_'
        for stem in ['r0', 'r1', 'l0']:
            self.add(mini+stem+'.png', PNG)
            self.add(mini+stem+'.plist', PLIST)
        self.add(mini+'l.ExportJson.gz', b'kept')
        self.add(mini+'r_ef00.vfxb', VFX)
        self.add(mini+'r_ef00.mobile.vfxt', b'bad')
        del self.base[mini+'r1.png']
        self.assertEqual(set(self.plan()), {mini+'l0.png', mini+'l0.plist'})
        self.assertFalse(self.plan(mini+'l0.png'))

    def test_protected_unsupported_and_corrupt(self):
        for form in FORMS:
            for folder in ('anime', 'anime_v2'):
                for suffix, data in [('0.png', PNG), ('0.plist', PLIST), ('.ExportJson', b'{}')]:
                    self.add(N+'mini/'+folder+'/mini_'+form+'_r'+suffix, data,
                             N+'mini/anime_v2/mini_'+form+'_r'+suffix)
        for key, data in {
            'AppIcon.png': PNG, 'Info.plist': PLIST, '_CodeSignature/CodeResources': PNG,
            N+'bg/web/web_0002.jpg': JPG, N+'card/frame/star_rank_1.png': PNG,
            N+'bg/story/ios/bg.jpg': JPG, N+'bg/story/boot.png': PNG,
            N+'bg/story/invalid%.png': PNG, N+'art/.hidden.png': PNG, N+'art/x.js': b'{}',
            N+'scene/gacha_v2/unsafe/normal.json': b'{}', N+'scene/gacha_v2/short.png': PNG[:8],
            N+'mini/anime_v2/mini_111111_r0.png': PNG, N+'live2d_v4/101700/model.moc3': b'MOC3abcd',
            N+'effect/quest_v2/ef.vfxb': VFX, N+'art/large.png': PNG + bytes(16<<20),
            'resource/sound_native/bgm/bgm00_system01_hca.hca': HCA,
            'resource/sound_native/voice/audio.acb': HCA, 'resource/movie/char/movie.usm.1': USM,
            'resource/movie/char/a.usm': b'bad'+USM, 'resource/movie/other/new/movie.usm': USM,
            'resource/scenario/json/scenario.json': b'html', 'resource/image_web/3.png': PNG,
        }.items():
            self.add(key, data)
        self.assertFalse(self.plan())

    def test_gacha_pages_and_model_integrity(self):
        g = N+'scene/gacha_v2/Gacha'
        for i in range(6):
            self.add(g+str(i)+'.png', PNG)
            self.add(g+str(i)+'.plist', PLIST)
        self.assertEqual(len(self.plan()), 12)
        self.assertFalse(self.plan(N+'scene/gacha/Gacha2.plist'))
        del self.base[g+'3.png']
        model = N+'live2d_v4/123456/'
        self.add(model+'model.moc3', b'MOC3abcd')
        self.add(model+'model.model3.json', b'{}')
        self.add(model+'model.1024/texture_00.png', PNG)
        self.assertEqual(len(self.plan()), 3)
        self.add(model+'model.moc', b'legacy')
        self.assertFalse(self.plan())

    def test_links_and_alias_collisions(self):
        file = self.add('outside/x.png', PNG)
        for src in (N+'art/link.png', N+'gift/x.png'):
            self.base[src] = self.base['outside/x.png']
        (self.app/N/'art').mkdir(parents=True)
        (self.app/N/'art/link.png').symlink_to(file)
        (self.app/N/'gift').symlink_to(file.parent, target_is_directory=True)
        for group in ('gacha', 'gacha_v2'):
            self.add(N+'scene/'+group+'/x.png', PNG, N+'scene/gacha_v2/x.png')
        self.assertFalse(self.plan())


if __name__ == '__main__':
    unittest.main()
