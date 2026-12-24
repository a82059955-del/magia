"""Check the arm64 accessors emitted by cross/cc before distributing a build."""
from pathlib import Path
import struct
import sys
import zipfile

def check(binary):
    magic,cpu,_,kind,n=struct.unpack_from('<5I',binary)
    if (magic,cpu,kind)!=(0xfeedfacf,0x100000c,2):
        raise ValueError('Expected arm64 Mach-O executable')
    pos=32
    offsets={}
    for _ in range(n):
        cmd,size=struct.unpack_from('<II',binary,pos)
        if cmd==25 and binary[pos+8:pos+15]==b'__TEXT\0':
            vm,_,fo,_=struct.unpack_from('<4Q',binary,pos+24)
            bias=vm-fo
        if cmd==2:
            table,count,names,_=struct.unpack_from('<4I',binary,pos+8)
            for j in range(count):
                idx,typ,_,_,addr=struct.unpack_from('<IBBHQ',binary,table+16*j)
                if (typ&14)!=14:continue
                name=binary[names+idx:binary.index(b'\0',names+idx)].decode()
                offsets[name]=addr
        pos+=size
    for cls in ('MagiaPacks','MagiaSaves'):
        for sel,expected in [('port',0xf9400400),('setPort:',0xf9000402)]:
            name=f'-[{cls} {sel}]'
            if name not in offsets:raise ValueError('Missing symbol '+name)
            # ldr x0,[x0,#8] or str x2,[x0,#8] followed by ret.
            op,ret=struct.unpack_from('<II',binary,offsets[name]-bias)
            if op!=expected or ret!=0xd65f03c0:
                raise ValueError(f'{name} unexpected instructions {op:08x} {ret:08x}. Check NSObject layout and toolchain.')
            print(name,'offset +8 OK')

if __name__=='__main__':
    path=Path(sys.argv[1])
    if path.suffix=='.ipa':
        with zipfile.ZipFile(path) as z:check(z.read('Payload/Magia.app/Magia'))
    else:check(path.read_bytes())
