"""Exercise the production form selector and mini SPFX cache. Optional argument: Android 1.8.5 APK."""
import gzip
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from test_cn_quest_effects521 import INCLUDE, fixture, replace, snapshot

STEM = 'mini_405300_d_r_ef00'
MODEL, SIDE = STEM+'.vfxb', STEM+'.mobile.vfxt'
DRIVER = r"""
#include <assert.h>
#include "MagiaEffectSource54.h"
#include "MagiaBattleForms54.h"
#include "MagiaMovieFrames54.h"

int main(int argc,char **argv){
    assert(argc==3);
    MG54Forms f={0};
    mg54visit(&f,2,1,1,0);
    assert(!mg54ready(f,1)&&mg54ready(f,2)&&mg54missing(f,0)==5);
    mg54visit(&f,1,1,1,0);
    assert(mg54ready(f,7)&&mg54missing(f,1)==4); // base-only native action
    mg54visit(&f,4,0,0,0);
    assert(!mg54ready(f,7)&&!mg54missing(f,1)); // present but broken
    MG54Forms flipped={0};
    mg54visit(&flipped,1,-1,0,0);
    assert(mg54missing(flipped,1)==7);
    mg54visit(&flipped,1,1,1,1);
    assert(mg54ready(flipped,1)&&flipped.flipped==1);
    int dst=open("anime",O_RDONLY|O_DIRECTORY),src=open("anime_v2",O_RDONLY|O_DIRECTORY);
    int bundle=open("bundle",O_RDONLY|O_DIRECTORY);
    assert(dst>=0&&src>=0&&bundle>=0);
    if(!strcmp(argv[2],"frames")){
        char stem[11];
        assert(!mg54movieStem("movie_220200_d_r_1.usm",stem));
        assert(!mg54movieStem("movie_220200_d_x.usm",stem));
        assert(mg54movieStem("movie_220200_d_r.usm",stem));
        assert(!strcmp(stem,"220200_d_r"));
        MGFrameInfo54 info;
        if(mg54scanFrames(src,stem,&info)){
            printf("%u %u %d %d %u\n", info.events,info.movies,info.first,info.second,info.other);
        }else puts("invalid");
        close(dst);close(src);close(bundle);
        return 0;
    }
    MG261Change change;
    int recorded=0;
    int r=mg54mini(dst,src,bundle,argv[1],&change,&recorded);
    if(r==MG521_WRITTEN||r==MG521_CACHED){
        MG521Proof proof={0};
        assert((r==MG521_CACHED||recorded)&&mg54proof(dst,argv[1],&proof,0));
        assert(mg54inputs(src,argv[1],&proof));
    }
    if(r==MG521_WRITTEN){
        if(!strcmp(argv[2],"rollback"))assert(mg261restore(dst,src,&change));
        else assert(mg485commit(dst,&change));
    }
    close(dst);close(src);close(bundle);
    const char *status[]={"skip","cached","written","invalid","io"};
    puts(status[r]);
}
"""


class Effects54(unittest.TestCase):
    apk = None

    @classmethod
    def setUpClass(cls):
        tmp = TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.runner = Path(tmp.name)/'driver'
        lib = '-lcompression' if sys.platform == 'darwin' else '-l:liblz4.so.1'
        subprocess.run([os.getenv('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', str(INCLUDE),
                        '-x', 'c', '-', '-o', str(cls.runner), lib, '-lz'],
                       input=DRIVER, text=True, check=True)

    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.src, self.dst, self.bundle = [self.root/x for x in ('anime_v2','anime','bundle')]
        for d in (self.src,self.dst,self.bundle):
            d.mkdir()
        self.raw, self.side, self.built = fixture()
        self.output = self.dst/MODEL
        (self.src/MODEL).write_bytes(self.raw)
        (self.src/SIDE).write_bytes(self.side)
        os.link(self.src/SIDE, self.dst/SIDE)
        os.link(self.src/MODEL, self.output)

    def stage(self, expected, op='commit'):
        result = subprocess.check_output([self.runner,MODEL,op],cwd=self.root,text=True)
        self.assertEqual(result.strip(),expected)
        self.assertFalse([x for x in self.dst.iterdir() if x.name.startswith('.mg')])

    def test_upgrade_and_rollback(self):
        self.stage('written')
        old = snapshot(self.output)
        self.assertEqual(old[-1],self.built)
        self.stage('cached')
        self.assertEqual(snapshot(self.output),old)
        raw2,side2,built2=fixture(2,2)
        replace(self.src/SIDE,side2)
        self.stage('written','rollback')
        self.assertEqual(snapshot(self.output),old)
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),fixture(1,2)[2])
        self.assertEqual((self.dst/SIDE).read_bytes(),self.side)
        replace(self.src/MODEL,raw2)
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),built2)
        self.stage('cached')
        (self.src/SIDE).write_bytes(self.side)
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),fixture(2,1)[2])
        (self.src/SIDE).unlink()
        self.stage('invalid')
        replace(self.src/MODEL,self.built)
        self.stage('written')
        self.stage('cached')
        self.assertEqual(self.output.read_bytes(),self.built)
        self.assertNotEqual(self.output.stat().st_ino,(self.src/MODEL).stat().st_ino)

    def test_broken_update(self):
        self.stage('written')
        old=snapshot(self.output)
        replace(self.src/SIDE,bytes(len(self.side)))
        self.stage('invalid')
        self.assertEqual(snapshot(self.output),old)
        replace(self.src/SIDE,self.side)
        self.stage('written')
        self.stage('cached')
        self.assertEqual((self.src/MODEL).read_bytes(),self.raw)

    def test_v53_and_override(self):
        replace(self.output,self.built)
        replace(self.src/SIDE,fixture(1,2)[1])
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),fixture(1,2)[2])
        self.stage('cached')
        replace(self.output,fixture(3,2)[2])
        old=snapshot(self.output)
        self.stage('skip')
        self.assertEqual(snapshot(self.output),old)
        self.output.unlink()
        self.stage('written','rollback')
        self.assertFalse(self.output.exists())
        (self.bundle/MODEL).write_bytes(self.built)
        self.stage('skip')
        self.assertFalse(self.output.exists())

    def test_frame_scan(self):
        name=self.src/'mini_220200_d_r.ExportJson.gz'
        sample=(b'{"label":"playMovie","frames":[{"fi":17,"evt":"attackS,vfx,playMovie_123"},'
                b'{"evt":"hidePlayer,changeBg_0,playMovie,showPlayer","fi":260},'
                b'{"evt":"playMovie2,attackB,voice_41"}]}')
        name.write_bytes(gzip.compress(sample+b'\0'))
        self.stage('3 2 17 260 5','frames')
        name.write_bytes(name.read_bytes()[:-4])
        self.stage('invalid','frames')
        name.with_suffix('').write_bytes(sample)
        self.stage('3 2 17 260 5','frames')

    def test_android(self):
        if not self.apk:
            self.skipTest('supply the source APK for a real Doppel pair')
        with ZipFile(self.apk) as z:
            for name in (MODEL,SIDE):
                entry,=[x for x in z.namelist() if x.endswith('/mini/anime_v2/'+name)]
                (self.src/name).write_bytes(z.read(entry))
        raw=snapshot(self.src/MODEL)
        tex=snapshot(self.src/SIDE)
        self.stage('written')
        old=snapshot(self.output)
        self.assertGreater(len(old[-1]),2000000)
        self.assertIn(b'DDS ', old[-1])
        self.stage('cached')
        self.assertEqual(snapshot(self.output),old)
        self.assertEqual(snapshot(self.src/MODEL),raw)
        self.assertEqual(snapshot(self.src/SIDE),tex)
        replace(self.src/SIDE,tex[-1])
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),old[-1])
        self.stage('cached')
        print('405300_d_r_ef00',len(old[-1]),'bytes')


if __name__=='__main__':
    if len(sys.argv)>1 and sys.argv[1].endswith('.apk'):
        Effects54.apk=Path(sys.argv.pop(1))
    unittest.main()
