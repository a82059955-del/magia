"""python3 tools/test_cn_engine532.py <CN build 92> [Android 1.8.5 APK]

Check the actual runtime dispatch and instruction checks against the final
packaged image, including edits inherited from earlier staging passes.
"""
from pathlib import Path
import re
import struct
import sys
from uuid import UUID
from zipfile import ZipFile

from cn_battle_v67 import stage
from test_cn_resume532 import check as check_resume
from test_cn_timing531 import word


def sections(game):
    assert struct.unpack_from('<II',game)==(0xfeedfacf,0x100000c)
    cursor=32
    mapped={}
    for _ in range(word(game,16)):
        cmd,size=struct.unpack_from('<II',game,cursor)
        if cmd==25:
            name=bytes(game[cursor+8:cursor+24]).rstrip(b'\0')
            vm,_,offset,length,_,flags=struct.unpack_from('<QQQQII',game,cursor+24)
            if name in (b'__TEXT',b'__DATA'):
                assert vm-offset==0x100000000
                assert flags==(5 if name==b'__TEXT' else 3)
                mapped[name]=range(offset,offset+length)
        elif cmd==27:
            mapped[b'uuid']=str(UUID(bytes=bytes(game[cursor+8:cursor+24]))).upper()
        cursor+=size
    return mapped


def addresses(source, game):
    layout=sections(game)
    assert layout[b'uuid'] in source
    src=re.sub(r'//[^\n]*|\s+','',source.split('static NSDictionary *hitDispatch34')[1])
    block=src.split('Dispatchslots[]={')[1].split('};')[0]
    entries=re.findall(r'\{(0x[\da-f]+)(?:\+(\d+))?,(0x[\da-f]+),\(uintptr_t\)mgactive::(\w+)\}',block)
    assert len(entries)==block.count('{')>=30
    slots=set()
    for base,extra,original,handler in entries:
        slot=int(base,16)+int(extra or 0)
        assert slot%8==0 and slot not in slots and slot in layout[b'__DATA'],hex(slot)
        slots.add(slot)
        fn=int(original,16)
        assert fn%4==0 and fn in layout[b'__TEXT'],original
        assert struct.unpack_from('<Q',game,slot)[0]==0x100000000+fn,(hex(slot),handler)
        assert 'd.handler==(uintptr_t)mgactive::'+handler in src,handler
    calls=src.split('calls[]={')[1].split('};')[0].rstrip(',').split(',')
    assert len(calls)>=10
    for entry in calls:
        addr=int(entry,0)
        assert addr in layout[b'__TEXT'] and word(game,addr)==0xd63f0100,entry
    checks={}
    groups=re.findall(r'unsigned(\w+)\[\]\[2\]=\{(.*?)\};',src)
    assert len(groups)==src.count('[][2]={')>=4
    for group,body in groups:
        pairs=re.findall(r'\{(0x[\da-f]+),(0x[\da-f]+)\}',body)
        assert len(pairs)==body.count('{')>0,group
        for location,op in pairs:
            pc=int(location,16)
            assert pc in layout[b'__TEXT'] and pc%4==0,(group,location)
            assert word(game,pc)==int(op,16),(group,location,op,hex(word(game,pc)))
        checks[group]=len(pairs)
    return slots, calls, checks


def main():
    here=Path(__file__).resolve().parent
    mm=(here.parent/'original/cn-offline/MagiaStartupTrace.mm').read_text()
    assert 'tools/cn_battle_v67.py' in (here/'build_cn_offline.sh').read_text()
    original=Path(sys.argv[1]).read_bytes()
    game=stage(original)
    slots,calls,checks=addresses(mm,game)
    assert {0xf86058,0xf54928,0xfa1a38,0xf82f18,0xf83ac8,0xf83ad0}<=slots
    assert {0x2bf5c8,0x2bf654,0x2bf69c,0x1416d4,0x1416d8}<=set(
        int(x,16) for x in re.findall(r'\{\s*(0x[\da-f]+)\s*,\s*0x[\da-f]+\s*\}',mm))
    if len(sys.argv)>2:
        with ZipFile(sys.argv[2]) as archive:
            check_resume(original,archive.read('lib/arm64-v8a/libmadomagi_native.so'))
    print('CN92 final image:',len(slots),'slots,',len(calls),'calls,',sum(checks.values()),'runtime checks',checks)


if __name__=='__main__':
    main()
