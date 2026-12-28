"""Test SPFX staging without redistributing client assets.
Optional: python tools/test_cn_spfx251.py <extracted mini/anime> <Android archive> [sample dir]
"""
import ctypes as c
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import zipfile

def chunk(tag, data):
    return tag + struct.pack('<I',len(data)) + data + bytes(-len(data)%4)

def u32(n):
    return struct.pack('<I',n)

def fixture(texture=b'', count=1):
    pack=chunk(b'CxeT',u32(count))+texture+chunk(b'CldM',u32(0))
    return chunk(b'diuG',b'XFPS')+chunk(b'reV\x00',bytes([1]*4))+chunk(b'kcaP',pack)

def run(tmp):
    path=Path(tmp)
    (path/'test.c').write_text("""
#include "MagiaSPFX251.h"
int check(const uint8_t *a,size_t n,const uint8_t *b,size_t m,uint8_t **r,size_t *len){
 return mg251assemble((MG251Span){a,n},(MG251Span){b,m},r,len);
}
int valid(const uint8_t *a,size_t n){return mg26container((MG251Span){a,n});}
void dispose(uint8_t *r){free(r);}
""")
    lib=path/'test.so'
    include=Path(__file__).resolve().parents[1]/'original/cn-offline'
    subprocess.run(['cc','-Wall','-Wextra','-Werror','-shared','-fPIC','-I',str(include),str(path/'test.c'),*(['-lcompression'] if sys.platform=='darwin' else ['-l:liblz4.so.1']),'-o',str(lib)],check=True)
    dll=c.CDLL(str(lib))
    dll.check.argtypes=[c.c_char_p,c.c_size_t,c.c_char_p,c.c_size_t,c.POINTER(c.c_void_p),c.POINTER(c.c_size_t)]
    dll.dispose.argtypes=[c.c_void_p]
    def check(binary,side=b''):
        r,n=c.c_void_p(),c.c_size_t()
        status=dll.check(binary,len(binary),side,len(side),c.byref(r),c.byref(n))
        try:
            return status,c.string_at(r,n.value) if r else None
        finally:
            dll.dispose(r)
    dds=b'DDS '+u32(124)+u32(0)+u32(8)+u32(8)+bytes(128)
    def tex(tag):
        return chunk(b'xeT\0',chunk(tag,dds)+chunk(b'lbL\0',b'\0'))
    native=fixture(tex(b'ataD'))
    side=chunk(b'CxeT',u32(1))+tex(b'ABGR')
    assert check(native,side)==(1,None)
    assert check(fixture(),side)==(2,native)
    extra=chunk(b'attr',b'x')
    assert check(fixture()+extra,side)==(2,native+extra)
    assert dll.valid(native,len(native))==1
    assert dll.valid(native,len(native)-1)==0
    assert dll.valid(b'invalid',7)==0
    assert check(fixture(count=2),side)[0]==0
    assert check(fixture(),side.replace(b'DDS ',b'bad!'))[0]==0
    for i in range(len(side)):
        assert check(fixture(),side[:i])[0]==0
    for i in range(len(native)):
        assert check(native[:i])[0]==0
    print('SPFX layout, split, embedded, mismatch and truncation passed')
    if len(sys.argv)>3:
        for stem,count in [('Gacha_ef00',17),('mini_302100_r_ef00',30)]:
            base=Path(sys.argv[3])/stem
            binary=base.with_suffix('.vfxb').read_bytes()
            mobile=base.with_suffix('.mobile.vfxt').read_bytes()
            status,built=check(binary,mobile)
            assert status==2 and check(built)==(1,None),stem
            assert built.count(b'DDS ')==count and b'CxeT'+u32(4)+u32(count) in built
            for bad in (mobile[:-1],mobile.replace(b'CTE\0',b'bad!',1)):
                assert check(binary,bad)==(0,None)
            assert check(binary[:-1],mobile)==(0,None)
            print(stem,len(built),'bytes',count,'DDS')
    if len(sys.argv)>1:
        files=list(Path(sys.argv[1]).glob('*.vfxb'))
        assert files
        for f in files:
            assert check(f.read_bytes())==(1,None),f
        print('Embedded files:',len(files))
    if len(sys.argv)>2:
        with zipfile.ZipFile(sys.argv[2]) as archive:
            stem=next(n[:-5] for n in archive.namelist() if n.endswith('mini_610200_l_ef00.vfxb'))
            original=archive.read(stem+'.vfxb')
            mobile=archive.read(stem+'.mobile.vfxt')
        pos=original.index(b'kcaP')+4
        start=original.index(b'CxeT',pos)+12
        end=original.index(b'CldM',start)
        split=original[:pos]+u32(len(original)-pos-4-end+start)+original[pos+4:start]+original[end:]
        assert check(split,mobile)==(2,original)
        print('610200 byte-exact round trip passed')

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        run(tmp)
