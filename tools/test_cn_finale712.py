# SPDX-License-Identifier: GPL-3.0-only
"""Run the actual C resolver against an isolated copy of the import layout."""
import subprocess
import tempfile
from pathlib import Path
import unittest

RESOURCES = Path(__file__).resolve().parents[1]/'original/cn-offline'


class GlassAssets(unittest.TestCase):
    def test_resolver(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            test = root/'check.c'
            test.write_text(r'''
#include "MagiaResources.h"
int main(int argc,char **argv){
  if(argc!=2)return 2;
  int fd=mgWebOpen27(".",1,argv[1]);
  if(fd<0)return 1;
  close(fd);
  return 0;
}
''')
            subprocess.run(['cc', '-I', str(RESOURCES), str(test), '-o', str(root/'check')], check=True)
            def found(path):
                return subprocess.run([str(root/'check'), str(path)], cwd=root).returncode==0
            config = Path('resource/image_native/scene/quest/chapter2_battle.json')
            target = root/'madomagi'/config
            target.parent.mkdir(parents=True)
            target.write_bytes(b'{"game_clear":6}')
            self.assertTrue(found(config))
            other = target.with_name('other.json')
            target.rename(other)
            target.symlink_to(other)
            self.assertFalse(found(config))
            self.assertFalse(found(config.with_name('other.json')))
            target.unlink()
            for bad in [b'{}'+b' '*16384, b'bad']:
                target.write_bytes(bad)
                self.assertFalse(found(config))
            for name in ('bg','boss','marker','other'):
                image = Path(f'resource/image_native/effect/story/{name}_mirror_battle0.png')
                target = root/'madomagi'/image
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(b'\211PNG\r\n\032\n')
                self.assertEqual(found(image),name!='other')
                target.write_bytes(b'not a PNG')
                self.assertFalse(found(image))


if __name__ == '__main__':
    unittest.main()
