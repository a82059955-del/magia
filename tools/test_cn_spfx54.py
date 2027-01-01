"""Exercise the production form selector and mini SPFX cache. Optional argument: Android 1.8.5 APK."""
import gzip
import os
from pathlib import Path
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from test_cn_quest_effects521 import INCLUDE, chunk, fixture, replace, snapshot, word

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
        MGFrameOrigin551 origin;
        MGFrameRoot551 root={src,"test"};
        if(mg551movieFrames(&root,1,stem,&info,&origin)){
            printf("%u %u %d %d %u\n", info.events,info.movies,info.first,info.second,info.other);
        }else puts("invalid");
        close(dst);close(src);close(bundle);
        return 0;
    }
    if(!strcmp(argv[2],"v65")||!strcmp(argv[2],"v66")||!strcmp(argv[2],"v67")){
        MG521Proof proof={0};
        assert(mg54proof(dst,argv[1],&proof,0));
        proof.format=!strcmp(argv[2],"v67")?670:!strcmp(argv[2],"v66")?660:621;
        assert(mg54proof(dst,argv[1],&proof,1));
        assert(!mg54inputs(src,argv[1],&proof));
    }
    if(!strcmp(argv[2],"audit")||!strcmp(argv[2],"dynamic")){
        MG494Stamp stamp={0};
        assert(mg494stamp(src,argv[1],&stamp)==1);
        uint8_t *raw=mg521read(src,argv[1],stamp);
        size_t size=stamp.bytes;
        MG66ParticleAudit audit={0};
        assert(mg66particles(raw,&size,&audit)==2);
        if(!strcmp(argv[2],"dynamic")){
            printf("%u %u %u %u %u %u\n",audit.dynamic[0],audit.dynamic[1],audit.dynamic[2],
                audit.dynamic[3],audit.distance,audit.variable);
        }else printf("%u %u %u %u\n",audit.flipbook,audit.fluid,audit.unknown,audit.variable);
        free(raw);
        close(dst);close(src);close(bundle);
        return 0;
    }
    if(!strcmp(argv[2],"v62")){
        // The old xattr ends at the output stamp. It authorizes replacing
        // this file but must never permit a cache hit under the new format.
        MG521Proof proof={0};
        char side[144];
        assert(mg54side(argv[1],side));
        assert(mg494stamp(src,argv[1],&proof.source)==1);
        assert(mg494stamp(src,side,&proof.side)==1);
        assert(mg494stamp(dst,argv[1],&proof.output)==1);
        int fd=openat(dst,argv[1],O_RDONLY|O_NOFOLLOW);
        assert(fd>=0);
        size_t oldSize=3*sizeof(MG494Stamp);
        assert(mg621proofSize(oldSize)&&!mg621proofSize(oldSize-1));
#ifdef __APPLE__
        assert(!fsetxattr(fd,MG54_PROOF,&proof,oldSize,0,0));
#else
        assert(!fsetxattr(fd,MG54_PROOF,&proof,oldSize,0));
#endif
        close(fd);
        proof.format=MG621_FORMAT;
        assert(mg54proof(dst,argv[1],&proof,0)&&!proof.format);
        assert(!mg54inputs(src,argv[1],&proof));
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


def build_driver(runner):
    lib = '-lcompression' if sys.platform == 'darwin' else '-l:liblz4.so.1'
    sanitize = []
    if os.getenv('SANITIZE66') == '1':
        sanitize = ['-fsanitize=address,undefined', '-fno-sanitize-recover=all']
        if sys.platform.startswith('linux'):
            sanitize.append('-no-pie')
    subprocess.run([os.getenv('CC', 'cc'), *sanitize, '-Wall', '-Wextra', '-Werror', '-I', str(INCLUDE),
                        '-x', 'c', '-', '-o', str(runner), lib, '-lz'],
                       input=DRIVER, text=True, check=True)


class Effects54(unittest.TestCase):
    apk = None

    @classmethod
    def setUpClass(cls):
        tmp = TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        cls.runner = Path(tmp.name)/'driver'
        build_driver(cls.runner)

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

    def test_plain_v2_and_schedule(self):
        head = self.raw.split(b'SPMC')[0]
        rev = chunk(b'.veR', word(1))
        model = chunk(b'CldM', word(0))
        replace(self.src/MODEL,head+chunk(b'kcaP',rev+model+chunk(b'unit',b'keep')))
        self.output.unlink()
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),self.built)
        self.stage('written','v67')
        self.stage('cached')
        zero = chunk(b'CxeT',word(0))
        # A real CN schedule retains the trigger even without emitters.
        def packed(extra=b'', count=1):
            unit = chunk(b'efiL',word(60))+extra
            plain = rev+model+chunk(b'CinU',word(count))+chunk(b'tinU',unit)
            compressed = bytes([0xf0,len(plain)-15])+plain
            return head+chunk(b'SPMC',b'PCPS'+word(1)+word(len(plain))+word(len(compressed))+compressed)
        replace(self.src/SIDE,zero)
        replace(self.src/MODEL,packed())
        self.stage('written')
        self.stage('cached')
        old=snapshot(self.output)
        self.assertIn(zero+model+chunk(b'CinU',word(1)), old[-1])
        self.assertIn(chunk(b'efiL',word(60)),old[-1])
        for raw in (packed(chunk(b'lctP',b'')),packed(chunk(b'timE',b'')),packed(count=0)):
            replace(self.src/MODEL,raw)
            self.stage('invalid')
            self.assertEqual(old,snapshot(self.output))
        replace(self.src/MODEL,packed())
        for table in (zero[:-1],zero+b'!',chunk(b'CxeT',word(1)),chunk(b'bad!',word(0))):
            replace(self.src/SIDE,table)
            self.stage('invalid')
            self.assertEqual(old,snapshot(self.output))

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

    def embedded(self, *particles, extra=b'', tail=chunk(b'keep',b'2VrP')):
        unit=chunk(b'tinU',b''.join(chunk(b'lctP',p) for p in particles))
        head, pack=self.built.split(b'kcaP',1)
        return head+chunk(b'kcaP',pack[4:]+unit+extra)+tail

    def test_particle_types_tables_bill_and_padding(self):
        # The table below references index 127. Keep the package consistent
        # now that conversion also checks bounds against its actual TexC.
        head, pack = self.built.split(b'kcaP', 1)
        rev, textures = pack[4:].split(b'CxeT', 1)
        tex, rest = textures[8:].split(b'CldM', 1)
        self.built = head + chunk(b'kcaP', rev + chunk(b'CxeT',word(128)) + tex*128 + b'CldM' + rest)
        tags=(b'1oCT',b'2oCT',b'3oCT',b'1sDT',b'2sDT',b'tlPT',b'mrNT',b'feRT')
        table=chunk(b'lbT\0',b'\xff\xff\x80\xff\x7f\x00\x01\x00\x00\x00')
        fixed=chunk(b'tsiL',b'\xff\x80\x7f\x01\x00')
        selector=chunk(b'oNxT',word(2))
        old=b''.join(chunk(tag,table+selector) for tag in tags)
        new=b''.join(chunk(tag,fixed+selector) for tag in tags)
        bill=chunk(b'lliB',word(1))
        raw, expected=[], []
        for i, kind in enumerate((0,10,5,3,9,8,7,6,12,0,0,2,4,13,0)):
            raw.append(chunk(b'2VrP',word(i))+bill+chunk(b'PtaD',b'')+old)
            if not kind:
                expected.append(raw[-1])
                continue
            data=chunk(b'PtaD',bill) if i==4 else bill+chunk(b'PtaD',b'')
            expected.append(chunk(b'1VrP',word(kind))+data+new)
        # Already converted model indices must not be narrowed twice.
        native=chunk(b'1VrP',word(5))+chunk(b'PtaD',fixed)
        original=self.embedded(*raw,native)
        (self.src/MODEL).write_bytes(original)
        self.stage('1 1 2 0','audit')
        self.stage('written')
        ready=self.embedded(*expected,native)
        self.assertEqual(self.output.read_bytes(),ready)
        self.assertEqual((self.src/MODEL).read_bytes(),original)
        self.stage('cached')
        replace(self.src/MODEL,ready)
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),ready)

    def test_emitter_constants_only(self):
        def count(value, random=0, variant=0):
            constant=chunk(b'lVoC',struct.pack('<f',value))+chunk(b'SRoC',word(random))
            constant+=chunk(b'GRoC',word(0))+chunk(b'TRoC',word(0))
            return chunk(b'tnCG',chunk(b'TVrP',word(variant))+chunk(b'snoC',constant))
        def emitter(first):
            keep=count(1,variant=1)+count(1,random=1)+count(0.5)+count(float('nan'))+count(32768)
            hybrid=chunk(b'ITeG',count(8)+chunk(b'nCnG',word(4)))
            return chunk(b'tinU',chunk(b'timE',chunk(b'ITeG',first)+chunk(b'ITeG',keep)+hybrid+count(2)))
        before=self.embedded(extra=emitter(count(3)))
        after=self.embedded(extra=emitter(chunk(b'nCnG',word(3))))
        (self.src/MODEL).write_bytes(before)
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),after)
        self.stage('cached')

    def test_standalone_requires_explicit_particle_and_migrates_cache(self):
        (self.src/SIDE).unlink()
        (self.dst/SIDE).unlink()
        (self.src/MODEL).write_bytes(self.embedded(chunk(b'1VrP',word(9))))
        self.stage('skip')
        original=self.embedded(chunk(b'2VrP',word(4)))
        (self.src/MODEL).write_bytes(original)
        self.stage('written','rollback')
        self.assertTrue(self.output.samefile(self.src/MODEL))
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),self.embedded(chunk(b'1VrP',word(9))))
        self.stage('cached')
        self.stage('written','v65')
        self.stage('cached')
        self.assertEqual((self.src/MODEL).read_bytes(),original)
        replace(self.output,b'override'*8)
        self.stage('skip')

    def test_android_count_rounding_and_invariant_ranges(self):
        def f(tag,x):
            return chunk(tag,struct.pack('<f',x))
        def param(kind,body):
            return chunk(b'tnCG',chunk(b'TVrP',word(kind))+body)
        def constant(x,a=0,b=0,mode=0):
            return param(0,chunk(b'snoC',f(b'lVoC',x)+f(b'GRoC',b)+
                                f(b'SRoC',a)+chunk(b'TRoC',word(mode))))
        def easing(a,b):
            return param(1,chunk(b'isaE',f(b'SVaE',a)+f(b'EVaE',b)+f(b'LTaE',3)+
                                 f(b'SRaE',0)+f(b'ERaE',0)))
        def curve(n,random,keys=1):
            def key(x):
                return struct.pack('<Iffff',0,0,x,0,0)
            return param(2,chunk(b'VuCF',chunk(b'yeK\0',key(n)*keys))+
                           chunk(b'RuCF',chunk(b'yeK\0',key(random))))
        def loop(a,b):
            return param(3,chunk(b'pooL',f(b'niMV',a)+f(b'xaMV',b)))
        folds=[(constant(0.49999997),0),(constant(0.5),1),(constant(2.5),3),
               (constant(32767.25),32767),
               (easing(2,2),2),(loop(4,4),4),(curve(5,0),5)]
        # Signed/large counts and random constants go to the full-width
        # native reader. Incomplete variants must remain unmarked.
        dynamic=[constant(32767.5),constant(-1),constant(2,0,1,1),constant(1,1,1,0),
                 constant(2,-0.3,0.3,1)]
        keep=[constant(float('nan')),easing(2,4),loop(3,6),curve(5,1),curve(3,0,2),
              param(3,chunk(b'pooL',f(b'niMV',4)*2+f(b'xaMV',4)))]
        def make(values):
            timeline=b''.join(chunk(b'ITeG',value) for value in values+keep)
            return self.embedded(extra=chunk(b'tinU',chunk(b'timE',timeline)))
        (self.src/MODEL).write_bytes(make([v for v,_ in folds]+dynamic))
        self.stage(f'0 0 0 {len(keep)}','audit')
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),make([chunk(b'nCnG',word(n)) for _,n in folds]+
                                                      [b'MC67'+v[4:] for v in dynamic]))
        self.stage('cached')

    def test_native_timeline_parameters(self):
        def p(kind,*children):
            return chunk(b'tnCG',chunk(b'TVrP',word(kind))+b''.join(children))
        def f(tag,x):
            return chunk(tag,struct.pack('<f',x))
        def curve(tag,values,random=0):
            hdr=chunk(b'erPB',word(1))+chunk(b'soPB',word(2))
            hdr+=chunk(b'pyTR',word(random))+chunk(b'PLEb',word(1))
            keys=b''.join(struct.pack('<Iffff',1,t,n,0,0) for t,n in enumerate(values))
            return chunk(tag,hdr+(chunk(b'yeK\0',keys) if keys else b''))
        def easing(kind):
            hdr=chunk(b'CsaE',word(kind))+chunk(b'rPaE',word(1))+chunk(b'oPaE',word(2))
            hdr+=f(b'OTaE',0)+f(b'LTaE',15)+f(b'SVaE',1)+f(b'EVaE',5)
            return p(1,chunk(b'isaE',hdr+f(b'SRaE',0)+f(b'ERaE',0)))
        fixed=p(0,chunk(b'snoC',f(b'lVoC',5)+f(b'SRoC',0)+f(b'GRoC',0)+chunk(b'TRoC',word(0))))
        loop=p(3,chunk(b'pooL',f(b'BVpL',0)+f(b'VVpL',0.1)+f(b'niMV',1)+
                      f(b'xaMV',8)+f(b'SRpL',0)+f(b'ERpL',0)))
        items=[fixed,easing(22),p(2,curve(b'VuCF',[1,3,9]),curve(b'RuCF',[])),
               p(2,curve(b'VuCF',[1,2]),curve(b'RuCF',[0.1,0.9],3)),loop]
        invalid=[easing(23),p(2,curve(b'VuCF',[1,2]),curve(b'RuCF',[1],8)),
                 p(2,curve(b'VuCF',[float('inf')]),curve(b'RuCF',[1])),fixed+loop,
                 p(2,curve(b'VuCF',[3]*4096),curve(b'RuCF',[]))]
        def make(marked=False):
            timeline=b''
            for i,value in enumerate(items):
                prefix=chunk(b'rFtS',word(i))+chunk(b'IDnG',word(0) if i else struct.pack('<f',3))
                suffix=chunk(b'rFdE',word(60))
                record=b'MC67'+value[4:]+prefix if marked else prefix+value
                timeline+=chunk(b'ITeG',record+suffix)
            timeline+=b''.join(chunk(b'ITeG',v) for v in invalid)
            return self.embedded(chunk(b'2VrP' if not marked else b'1VrP',word(3)),
                                 extra=chunk(b'tinU',chunk(b'timE',timeline)))
        before,after=make(),make(True)
        self.assertEqual(len(before),len(after))
        (self.src/MODEL).write_bytes(before)
        self.stage('1 1 2 1 1 5','dynamic')
        self.stage('written')
        self.assertEqual(self.output.read_bytes(),after)
        self.stage('cached')
        self.stage('written','v66')
        self.assertEqual(self.output.read_bytes(),after)
        self.assertEqual((self.src/MODEL).read_bytes(),before)

    def test_mesh_and_invalid_input_rollback(self):
        def mesh(tag, uv, index=0):
            coords=uv.to_bytes(2,'little',signed=True)*12
            return chunk(tag,bytes(range(24))+coords)+chunk(b'xdI\0',index.to_bytes(2,'little'))
        def modern(data):
            return chunk(b'2VrP',word(13))+chunk(b'PtaD',data)
        data=modern(mesh(b'L2V\0',-8192))
        (self.src/MODEL).write_bytes(self.embedded(data))
        self.stage('written')
        ready=snapshot(self.output)
        self.assertEqual(ready[-1],self.embedded(chunk(b'1VrP',word(13))+chunk(b'PtaD',mesh(b'LxtV',-1000))))
        for bad in [modern(mesh(b'R2V\0',8192,1)),modern(chunk(b'R2V\0',bytes(47))),
                    chunk(b'2VrP',word(4))+b'bad!',chunk(b'2VrP',bytes(2)),
                    *(chunk(b'2VrP',word(4))+chunk(b'1oCT',chunk(b'lbT\0',v))
                      for v in [b'X',b'\x80\x00',b'\x7f\xff',bytes(512)])]:
            replace(self.src/MODEL,self.embedded(data,bad))
            self.stage('invalid')
            self.assertEqual(snapshot(self.output),ready)

    def test_v62_conversion_and_ownership(self):
        # Embedded DDS with newer particle metadata, like the 610200 pair.
        prior=self.embedded(chunk(b'2VrP',word(4))+chunk(b'1oCT',chunk(b'lbT\0',bytes(6))))
        ready=self.embedded(chunk(b'1VrP',word(9))+chunk(b'1oCT',chunk(b'tsiL',bytes(3))))
        (self.src/MODEL).write_bytes(prior)
        replace(self.output,prior)
        self.stage('written','v62')
        self.assertEqual(self.output.read_bytes(),ready)
        self.stage('cached')
        self.assertEqual((self.src/MODEL).read_bytes(),prior)
        # Lost receipt, but exact rebuilt bytes from the retained pair.
        replace(self.output,ready)
        self.stage('written')
        self.stage('cached')
        replace(self.output,ready[:-1]+b'!')
        self.stage('skip')
        self.assertEqual(self.output.read_bytes(),ready[:-1]+b'!')

    def test_upgrade_split_output_with_and_without_receipt(self):
        # A V62 split output differs from the source AND the upgraded bytes.
        prior=chunk(b'2VrP',word(4))+chunk(b'PtaD',b'')
        current=chunk(b'1VrP',word(9))+chunk(b'PtaD',b'')
        prefix, block=self.raw.split(b'SPMC',1)
        # Skip length, PCPS header and the literal-only LZ4 prefix, excluding chunk padding.
        size=struct.unpack_from('<I',block,12)[0]
        data=block[22:22+size]+chunk(b'tinU',chunk(b'lctP',prior))
        block=bytes([0xf0,len(data)-15])+data
        model=prefix+chunk(b'SPMC',b'PCPS'+word(1)+word(len(data))+word(len(block))+block)
        (self.src/MODEL).write_bytes(model)
        old=self.embedded(prior,tail=b'')
        ready=self.embedded(current,tail=b'')
        for op in ['commit','v62']:
            replace(self.output,old)
            self.stage('written',op)
            self.assertEqual(self.output.read_bytes(),ready)
            self.stage('cached')
            self.assertEqual((self.src/MODEL).read_bytes(),model)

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
