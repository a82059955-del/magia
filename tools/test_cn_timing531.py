"""python3 tools/test_cn_timing531.py <CN build 92> <Android 1.8.5 APK>"""
from pathlib import Path
import re
import struct
import sys
from zipfile import ZipFile

from cn_battle_v531 import stage, previous, REGIONS
from test_cn_alignment53 import signed


def word(buf, pc):
    return struct.unpack_from('<I', buf, pc)[0]


def callee(buf, pc):
    insn = word(buf, pc)
    assert insn >> 26 == 0x25, hex(pc)
    return pc + 4*signed(insn, 26)


def reference(apk):
    with ZipFile(apk) as archive:
        a = archive.read('lib/arm64-v8a/libmadomagi_native.so')
    assert struct.unpack_from('<II',a,0x16a4d00)==(16,1)  # CONDITION_DAMAGEUP_BADNUM
    assert callee(a,0xa3d658)==0x840430  # getConditionBadTypeCount
    # Android 1.8.5 arm64: strength >= residual, received MP bonus 2,
    # success skips reset, first highest rank, cost clamp and signed clock.
    for pc, op in {
        0xa18168:0x6b00029f, 0xa1816c:0x1a9fb7e0, 0xa19758:0x321f03e2,
        0xa3b198:0x36004980, 0xaed8fc:0x6b0002df, 0xa1aec4:0x51000419,
        0xa1aed8:0x321d03e2, 0xa0ef7c:0xb9402a68, 0xa0ef80:0x4b000108,
        0xa0ef84:0xb9002a68, 0xa0edf4:0x7100041f,
    }.items():
        assert word(a,pc) == op, hex(pc)
    for pc, target in {
        0xa19760:0x85f7d0, 0xa19780:0x853260, 0xa3b194:0x8213b0, 0xa3bacc:0x85fa00,
        0xa1f440:0x857540, 0xa1f4c0:0x8232f0, 0xa1f52c:0x830440, 0xa1f574:0x8468c0,
        0xa1ae94:0x854340, 0xa1aecc:0x826080, 0xa1aee4:0x82d130, 0xa1aef4:0x8468c0,
    }.items():
        assert callee(a,pc) == target, hex(pc)


def clock(game, age, duration):
    pc = 0x145a20
    w0 = w20 = None
    for _ in range(20):
        if pc in (0x145a64,0x145a14):
            return age, pc == 0x145a14
        op = word(game,pc)
        nxt = pc+4
        if op == 0xb9402a74: w20 = age
        elif op == 0x36f800d4:
            if w20 >= 0: nxt = pc + 4*signed(op >> 5,14)
        elif op == 0xf9401260: w0 = duration is not None
        elif op == 0xaa1303e0: w0 = 'act'
        elif op >> 26 == 0x25:
            assert w0 == 'act'
            target = callee(game,pc)
            if target == 0x145d30: w0 = duration < 1
            elif target == 0x145cc0: w0 = max(0,duration-age)
            else: raise AssertionError(hex(target))
        elif op == 0x11000694: w20 += 1
        elif op == 0xb9002a74: age = w20
        elif op >> 24 in (0x34,0xb4,0x35):
            if bool(w0) == bool(op & (1<<24)): nxt = pc + 4*signed(op >> 5,19)
        elif op >> 26 == 5: nxt = pc + 4*signed(op,26)
        else: raise AssertionError(hex(op))
        pc = nxt
    raise AssertionError('clock did not return')


def charge(game, disc, special, count, keep):
    # Execute the staged integer path. The original float instructions
    # and their ADRP page are compared byte for byte below.
    pc = 0x2bd4e4
    regs = [0]*31
    regs[0] = disc | (0x100 if keep and 1 <= disc <= 4 else 0)
    regs[21],regs[28] = 'camp',special
    index = saved = diff = None
    resets = 0
    for _ in range(50):
        if pc == 0x2bd5a4:
            assert saved == disc
            return regs[19],regs[25],index,resets
        op = word(game,pc)
        nxt = pc+4
        d,n,m = op&31,(op>>5)&31,(op>>16)&31
        if pc == 0x2bd548:
            index = regs[8]
            nxt = 0x2bd588
        elif op == 0x1e2e1008: pass
        elif op & 0xffe0ffe0 == 0xaa0003e0: regs[d] = regs[m]
        elif op == 0x12177a60: regs[d] = regs[n] & ~0x100
        elif op == 0xb90033e0: saved = regs[0]
        elif op == 0xb94033e8: regs[8] = saved
        elif op == 0xf9402be0: regs[0] = 'unit'
        elif op >> 24 == 0xb5:
            if regs[d]: nxt = pc + 4*signed(op >> 5,19)
        elif op >> 24 == 0x37:
            if regs[d] & (1 << ((op>>19)&31)): nxt = pc + 4*signed(op >> 5,14)
        elif op >> 26 == 0x25:
            target = callee(game,pc)
            if target == 0x15be00:
                assert regs[0] == disc
                regs[0] = int(1 <= disc <= 5)
            elif target == 0xa8924:
                assert regs[0] == 'camp'
                regs[0] = count
            elif target == 0x23a254:
                assert regs[:2] == ['unit',6]
                regs[:18] = [None]*18
            elif target == 0xa891c:
                assert regs[0] == 'camp'
                resets += 1
            else: raise AssertionError(hex(target))
        elif op & 0xff80001f == 0x7100001f: diff = regs[n]-((op>>10)&4095)
        elif op == 0x1a9f17e8: regs[8] = int(diff==0)
        elif op == 0x52000009: regs[9] = regs[0]^1
        elif op == 0x2a090108: regs[8] |= regs[9]
        elif op == 0x5400040b:
            if diff<0: nxt = pc + 4*signed(op >> 5,19)
        elif op >> 26 == 5: nxt = pc + 4*signed(op,26)
        elif op & 0xff800000 == 0x52800000: regs[d] = (op>>5)&65535
        elif op == 0x12800048: regs[8] = -3
        elif op == 0x1a88150a: regs[10] = regs[8] + int(diff==0)
        elif op >> 24 == 11: regs[d] = regs[n] + (regs[m] << ((op>>10)&63))
        else: raise AssertionError(hex(op))
        pc = nxt
    raise AssertionError('charge did not return')


def main():
    reference(sys.argv[2])
    game = Path(sys.argv[1]).read_bytes()
    before, after = previous(game),stage(game)
    assert len(before)==len(after)
    for i,j in [(0,0x145a20),(0x145a64,0x2bd4ec),(0x2bd4f8,0x2bd520),(0x2bd58c,len(after))]:
        assert before[i:j] == after[i:j]
    assert before[0x2bd54c:0x2bd58c] == after[0x2bd548:0x2bd588]
    for start,_,_ in REGIONS:
        changed = bytearray(game)
        changed[start] ^= 1
        try:
            stage(changed)
        except ValueError:
            continue
        raise AssertionError(hex(start))

    mm = (Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaStartupTrace.mm').read_text()
    for label in ['mpSites[][2]=','keepSites[][2]=','BOOL magiaActiveSkillsAvailable(void) {']:
        block = mm.split(label)[1].split('};')[0]
        checks = re.findall(r'\{(0x[0-9a-f]+),(0x[0-9a-f]+)\}',block)
        assert len(checks)>=7
        for addr,op in checks:
            assert word(after,int(addr,16))==int(op,16), addr
    slots = mm.split('Dispatch slots[]=')[1].split('};')[0]
    for base,off,fn in re.findall(r'\{(0x[0-9a-f]+)(?:\+(\d+))?,(0x[0-9a-f]+),',slots):
        assert struct.unpack_from('<Q',after,int(base,16)+int(off or 0))[0]==0x100000000+int(fn,16),base

    cases = 0
    for disc in range(10):
        for count in range(21):
            for special in (0,1):
                for keep in (False,True):
                    active = not special and 1<=disc<=4 and count>0
                    index = 3*(count-1)+int(disc==4) if active else None
                    assert charge(after,disc,special,count,keep)==(int(active),count if active else 0,index,int(active and not keep))
                    cases += 1
    for duration in [None,-1,0]:
        assert clock(after,-1,duration)==(-1,False)
    for duration in range(1,11):
        for age in range(-5,duration):
            assert clock(after,age,duration)==(age+1,age+1>=duration)
    print('Android six effect paths, CN dispatch, signed expiry and',cases,'Charge cases passed')


if __name__ == '__main__':
    main()
