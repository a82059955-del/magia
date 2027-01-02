# SPDX-License-Identifier: GPL-3.0-only
"""Probe the five group guide pages in mixed native, web and imported packs."""
import subprocess
import tempfile
import unittest
from pathlib import Path


class GroupGuide(unittest.TestCase):
    def test_pages(self):
        src = Path(__file__).resolve().parents[1]/'original/cn-offline'
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            check = root/'check'
            subprocess.run(['cc', '-I', str(src), '-x', 'c', '-', '-o', str(check)],
                           check=True, text=True, input=r'''
#include "MagiaResources.h"
static int resolve(const char *path){
    for(unsigned i=0;i<MG_WEB_COUNT64;i++){
        int fd=mgWebOpen27("user",i,path);
        if(fd>=0)return fd;
    }
    int fd=mgResourceAt("bundle",path);
    return fd>=0?fd:mgGuideBundle7116("bundle",path);
}
int main(int argc,char **argv){
    if(argc!=2)return 2;
    printf("%d",mgGuideMask7116(argv[1],resolve));
    return 0;
}
''')

            def mask(ident):
                return int(subprocess.check_output([str(check), ident], cwd=root))

            def add(folder, page):
                target = root/folder/'resource/image_web/regularEvent/groupBattle/2034'/f'navi_{page:02d}.png'
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(b'\211PNG\r\n\032\n')
                return target

            for invalid in ('', '203', '20345', '203/', '2abc'):
                self.assertEqual(mask(invalid), -1)
            self.assertEqual(mask('2034'), 0)
            add('bundle/offline-web/www/magica', 1)
            add('bundle/offline-web/updates43', 5)
            self.assertEqual(mask('2034'), 17)
            add('bundle/magica', 2)
            add('user/madomagi/magica/.cn_offline_pack17/frontend', 3)
            page = add('user/madomagi', 4)
            self.assertEqual(mask('2034'), 31)
            self.assertEqual(mask('2035'), 0)
            page.write_bytes(b'not an image')
            self.assertEqual(mask('2034'), 23)
            page.unlink()
            page.symlink_to(add('bundle/offline-web/updates43', 6))
            self.assertEqual(mask('2034'), 23)


if __name__ == '__main__':
    unittest.main()
