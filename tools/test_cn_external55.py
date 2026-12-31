"""Exercise the actual iOS publication helpers against a real filesystem."""
import os
from pathlib import Path
import subprocess
import tempfile
import unittest

from cn_native51 import movable55, native_sources55
from cn_split51 import sha

INCLUDE = Path(__file__).resolve().parents[1] / 'original/cn-offline'

HARNESS = r"""
#include "MagiaExternal55.h"
#include <stdlib.h>
int main(int argc, char **argv) {
    if (argc!=3) return 3;
    int owner=atoi(argv[2]), managed=0;
    if (*argv[1]=='-') return !mg55retire("game","saved",owner);
    if (!mg55publish(argv[1],"game","saved","tmp",owner,"cache",&managed)) return 2;
    return managed?0:1;
}
"""


class External(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.build = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.build.cleanup)
        cls.tool = Path(cls.build.name)/'publish'
        subprocess.run([os.environ.get('CC','cc'), '-Wall', '-Wextra', '-Werror',
                        '-x', 'c', '-', '-I', INCLUDE, '-o', cls.tool],
                       input=HARNESS.encode(), check=True)

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.game, self.saved, self.cache = [self.root/x for x in ('game','saved','cache')]
        self.cache.write_bytes(b'original')
        self.next = self.root/'upgrade'
        self.next.write_bytes(b'new')

    def publish(self, src='cache', owner=False, result=0):
        proc = subprocess.run([self.tool, src, str(int(owner))], cwd=self.root)
        self.assertEqual(proc.returncode, result)
        self.assertFalse((self.root/'tmp').exists())

    def test_initial_retry_upgrade_and_retire(self):
        self.publish()
        self.assertTrue(self.game.samefile(self.saved) and self.game.samefile(self.cache))
        self.publish('saved')  # interrupted before writing the receipt
        self.cache.unlink()
        self.publish('saved', True)
        self.publish('upgrade', True)
        self.assertTrue(self.game.samefile(self.next) and self.saved.samefile(self.next))
        self.publish('-', True)
        self.assertFalse(self.saved.exists() or self.game.exists())
        self.assertEqual(self.next.read_bytes(), b'new')

    def test_same_name_and_reimport_keep_priority(self):
        self.game.write_bytes(b'local')
        self.publish(result=1)
        self.assertEqual(self.game.read_bytes(), b'local')
        self.assertTrue(self.saved.samefile(self.cache))
        self.game.unlink()
        self.publish('saved')
        self.next.replace(self.game)
        self.publish('saved', True, 1)
        self.publish('-', True)
        self.assertEqual(self.game.read_bytes(), b'new')

    def test_links_and_failed_update(self):
        self.game.symlink_to(self.cache)
        self.publish(result=2)
        self.game.unlink()
        self.saved.symlink_to(self.next)
        self.publish(result=2)
        self.saved.unlink()
        self.publish()
        self.publish('missing', True, 2)
        self.assertEqual(self.game.read_bytes(), b'original')
        self.assertTrue(self.game.samefile(self.saved))
        self.game.unlink()
        self.publish('saved')
        self.assertEqual(self.game.read_bytes(), b'original')

    def test_interrupted_first_link_and_preserved_edit(self):
        os.link(self.cache, self.game)
        self.publish('game')
        self.cache.unlink()
        self.game.write_bytes(b'custom')
        self.publish('upgrade', False, 1)
        self.assertEqual(self.saved.read_bytes(), b'new')
        self.assertEqual(self.game.read_bytes(), b'custom')

    def test_original_formats_and_startup_exclusions(self):
        root = 'resource/image_native/'
        files = {'live2d/110100/model.moc': b'moc' + bytes(25),
                 'live2d/110100/model.json': b'{}',
                 'live2d/110100/mtn/motion_000.mtn': b'original motion',
                 'effect/story/general/intro.ExportJson': b'{}',
                 'effect/quest/ef_art01.dds': b'DDS ' + bytes(124),
                 'mini/anime/mini_110100_m_r_ef01.vfxb': b'diuG1234XFPS'}
        for key, payload in files.items():
            p = self.root / root / key
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(payload)
        key = root+'live2d/110100/model.json'
        index = {key: (sha(b'{}'), 2)}
        plan = {k:(p,s) for k,p,s,_ in native_sources55(self.root,index,set())}
        self.assertEqual(plan.pop(key), (key, 'base'))
        self.assertEqual(plan, {root+k:(root+k,'delta') for k in files if root+k!=key})
        for key in ('package/loading/load.png', root+'scene/top/top.png',
                    root+'mini/anime/mini_405100_d_r0.png', root+'bg/web/web_0001.jpg',
                    'resource/sound_native/se/magireco.acb', 'resource/sound_native/bgm/bgm00_title.hca',
                    'resource/image_native/mini/anime/../title.png', 'Frameworks/loader.dylib'):
            self.assertFalse(movable55(key), key)


if __name__ == '__main__':
    unittest.main()
