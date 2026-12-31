"""python3 tools/test_cn_round532.py <CN build 92> <Android 1.8.5 APK>"""
from itertools import product
from math import floor
from pathlib import Path
import re
import struct
import sys
from zipfile import ZipFile

from cn_battle_v532 import REGIONS, previous, stage
import cn_group532
import cn_resume532
from test_cn_timing531 import callee, signed, word


def f32(value):
    return struct.unpack('<f',struct.pack('<f',value))[0]


def check_android(game, apk):
    with ZipFile(apk) as z:
        a=z.read('lib/arm64-v8a/libmadomagi_native.so')
    # Check the actual QbDef alignment clamps, arena Disc/Magia rates
    # and cap as well as their order in the two arm64 clients.
    assert a[0x16a5acc:0x16a5b04]==game[0xcef650:0xcef688]
    for pc,fn in [(0xa3d658,0x840430), (0xa3d6f8,0x85d980),
                  (0xa3d80c,0x860ab0), (0xa3d85c,0x85ddb0), (0xa3d894,0x851bf0)]:
        assert callee(a,pc)==fn,hex(pc)
    for pc,op in [
        (0xa3d65c,0x1b147c13), (0xa3d6a4,0x1e20098c),  # type count and best effect
        (0xa3d7c4,0x1e2a0980), (0xa3d7c8,0x1e2d0809),  # disc and element
        (0xa3d7f0,0x1e200929), (0xa3d818,0x52942408),  # arena, flat cap 500000
        (0xa3d81c,0x72a000e8), (0xa3d82c,0x1e202929),  # flat addition
        (0xa3d83c,0x1e2a2120), (0xa3d880,0x1e240159),  # limit then fcvtas
    ]:
        assert word(a,pc)==op,hex(pc)
    for i,number in enumerate([1127,1116,1124,1117,1118]):
        assert a.startswith(f'resource/image_native/effect/quest_v2/ef_art{number}.vfxb'.encode(),0x16a2cd2+82*i)


def expected(power,disc,element,weak,bad,flat,arena,minimum):
    # Every intermediate is binary32, as on arm64. Clamp and round once.
    value=f32(power*f32((1000+bad)/1000))
    value=f32(value*disc)
    value=f32(value*f32(min(2000,max(300,1000+weak))/1000))
    value=f32(value*f32([1,.7,.5][arena]))
    value=f32(value+min(500000,max(0,flat)))
    random=value<minimum
    if random:value=f32(minimum*(1.125-.0625))
    return floor(min(value,9999999)+.5),random


def run(game,power,disc,element,weak,bad,flat,arena,minimum):
    """Walk the staged getter, elemental/arena arithmetic and native limits."""
    pc=0x2bf5b8
    reg=[None]*32
    reg[21:24]=['result','target','ticket']
    fp=[None]*32
    fp[0],fp[8],fp[10],fp[11],fp[13]=disc,.125,1.125,power,2*minimum
    stack={40:int(arena!=0),44:int(arena==2)}
    random=water=False
    for _ in range(96):
        if pc==0x2bf6e0:
            # The remaining original cleanup preserves d9 up to frinta.
            assert water==(element==2 and weak!=0)
            return floor(fp[9]+.5),random
        op=word(game,pc)
        nxt=pc+4
        d,n,m=op&31,(op>>5)&31,(op>>16)&31
        offset=(op>>10)&4095
        if op>>26==5: nxt=pc+4*signed(op,26)
        elif op>>26==0x25:
            fn=callee(game,pc)
            if fn==0x23a654:
                assert reg[:2]==['target',15]
                reg[0]=-weak
            elif fn==0x1bbc64:
                assert reg[:5]==['result',0,0xe0df46,80,0]
                water=True
            elif fn==0xc0104:
                assert fp[0]==.125
                random=True
                fp[0]=.0625
            else: raise AssertionError(hex(fn))
        elif op==0xd503201f: pass
        elif op in (0x4ea01c09,0x4ea81d00): fp[d]=fp[n]
        elif op==0xf94002e8: reg[8]='ticket table'
        elif op==0xf9400d08: reg[8]='actor getter'
        elif op==0xf9400008:
            assert reg[0]=='actor'
            reg[8]='unit table'
        elif op==0xf9402908: reg[8]='alignment getter'
        elif op==0xd63f0100:
            if reg[8]=='actor getter':
                assert pc+4==0x2bf658 and reg[0]=='ticket' and reg[1]==64
                assert [stack[i] for i in (64,72,80,84,88)]==['target','result',power,1,0]
                # Only the projected cases fill the step. Stock CN ignores x1.
                if bad:stack[80]=f32(stack[80]*f32((1000+bad)/1000))
                if element!=2 and weak:stack[84]=f32(min(2,max(.3,(1000+weak)/1000)))
                if flat:stack[88]=min(500000,max(0,flat))
                reg[0]='actor'
            else:
                assert reg[8]=='alignment getter' and reg[0]=='actor'
                reg[0]=element
            fp[:8]=[None]*8  # no accidental reliance on caller-saved floats
        elif op==0x910103e1: reg[d]=offset
        elif op==0xa9005436: stack[reg[n]],stack[reg[n]+8]=reg[d],reg[(op>>10)&31]
        elif op==0x1e2e100c: fp[d]=1.
        elif op==0x2d02302b:
            p=reg[n]+4*((op>>15)&127)
            stack[p],stack[p+4]=fp[d],fp[(op>>10)&31]
        elif op==0xb900183f: stack[reg[n]+offset*4]=0.
        elif op==0x2d4a33eb:
            p=4*((op>>15)&127)
            fp[d],fp[(op>>10)&31]=stack[p],stack[p+4]
        elif op&0xffe0ffe0==0xaa0003e0: reg[d]=reg[m]
        elif op&0xff800000 in (0x52800000,0xd2800000):
            reg[d]=((op>>5)&65535)<<(16*((op>>21)&3))
        elif op>>24==0x34:
            if not reg[d]:nxt=pc+4*signed(op>>5,19)
        elif op&0xff80001f==0x7100001f: diff=reg[n]-offset
        elif op>>24==0x54:
            if {1:diff!=0,5:diff>=0,12:diff>0}[op&15]:nxt=pc+4*signed(op>>5,19)
        elif op&0x9f000000==0x90000000:
            reg[d]=(pc&~4095)+(((op>>5)&0x7ffff)*4+((op>>29)&3))*4096
        elif op==0x913d1842: reg[d]=reg[n]+offset
        elif op==0x1e2202c0: fp[d]=float(reg[n])
        elif op==0x1e270101: fp[d]=struct.unpack('<f',struct.pack('<I',reg[n]))[0]
        elif op>>22==0xbd400000>>22:
            fp[d]=stack[4*offset] if n==31 else struct.unpack_from('<f',game,reg[n]+offset*4)[0]
        elif op>>22==0xb9400000>>22: reg[d]=stack[4*offset]
        elif op==0x1e2c1001: fp[d]=.5
        elif op==0x1e211c41: fp[d]=fp[n] if diff!=0 else fp[m]
        elif op in (0x1e292000,0x1e2b2000): diff=fp[n]-fp[m]
        elif op&0xffe0fc00==0x1e200800: fp[d]=f32(fp[n]*fp[m])
        elif op&0xffe0fc00==0x1e203800: fp[d]=f32(fp[n]-fp[m])
        elif op==0x1e212800: fp[d]=f32(fp[n]+fp[m])
        elif op==0x1e21180c: fp[d]=f32(fp[n]/fp[m])
        elif op==0x1e224800: fp[d]=max(fp[n],fp[m])
        elif op==0x1e235800: fp[d]=min(fp[n],fp[m])
        else: raise AssertionError((hex(pc),hex(op)))
        pc=nxt
    raise AssertionError('damage path did not terminate')


def main():
    raw=Path(sys.argv[1]).read_bytes()
    game=stage(raw)
    check_android(game,sys.argv[2])
    before=previous(raw)
    cn_resume532.apply(before)
    cn_group532.apply(before)
    assert before[:0x2bf5c8]==game[:0x2bf5c8] and before[0x2bf6a8:]==game[0x2bf6a8:]
    assert word(game,0x2bf710)==0x1e264128 and word(game,0x2bf748)==0x1e380100
    for start,_,_ in REGIONS:
        reject=bytearray(raw)
        reject[start]^=1
        try: stage(reject)
        except ValueError: continue
        raise AssertionError(hex(start))
    mm=(Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaStartupTrace.mm').read_text()
    for addr,op in re.findall(r'\{(0x2bf[567][0-9a-f]+),(0x[0-9a-f]+)\}',mm):
        assert word(game,int(addr,16))==int(op,16),addr
    count=0
    for args in product(map(f32,[.49,.5,4.49,100.5,123.45,9999997,10000002]),
                        map(f32,[1,1.33]), [1,2], [0,150,1234,-800], [0,120], [0,3000,600000],
                        [0,1,2], [0,5000]):
        assert run(game,*args)==expected(*args),args
        count+=1
    print('Android and CN damage order, native water, rounding and limits verified for',count,'cases')


if __name__=='__main__':
    main()
