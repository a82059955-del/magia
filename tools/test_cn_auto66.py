# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_auto66.py <CN build 92> <Android 1.8.5 APK>"""
from itertools import product
from pathlib import Path
from zipfile import ZipFile
import sys

from cn_battle_v66 import stage, scan, SCANS, START
from test_cn_timing531 import word, callee, signed


def run(image, pc, stop, regs, first=0, comparison=0):
    # Evaluate the instructions in the staged adapters, including the
    # original public reduction. The comparison operands are small signed
    # status codes. No device or object layout is simulated here.
    for _ in range(20):
        if pc in stop:
            return pc
        op = word(image, pc)
        rd, rn, rm = op & 31, op >> 5 & 31, op >> 16 & 31
        def matches(flag):
            return {0:comparison == 0, 1:comparison != 0, 11:comparison < 0, 12:comparison > 0}[flag]
        if op >> 26 == 5:
            pc += 4*signed(op, 26)
            continue
        if op & 0xff000010 == 0x54000000:
            if matches(op & 15):
                pc += 4*signed(op >> 5, 19)
                continue
        elif op & 0xffc0001f == 0x7100001f:
            comparison = regs[rn] - ((op >> 10) & 4095)
        elif op & 0x7fe0fc1f == 0x6b00001f:
            comparison = regs[rn] - regs[rm]
        elif op & 0xffe00000 == 0x52800000:
            regs[rd] = (op >> 5) & 65535
        elif op & 0xffe00c00 == 0x1a800000:
            regs[rd] = regs[rn if matches(op >> 12 & 15) else rm]
        elif op == 0x1a9f17e9:
            regs[9] = int(comparison == 0)
        elif op & 0xffe0fc00 == 0x2a000000:
            regs[rd] = regs[rn] | regs[rm]
        elif op == 0xf9401675:
            regs[21] = first
        else:
            raise AssertionError((hex(pc),hex(op)))
        pc += 4
    raise AssertionError('AUTO adapter failed to return')


def eligible(image, mode, statuses):
    r = {26:mode, 31:0}
    if statuses:
        run(image,0x291290,{0x291294},r)
        for code in statuses:
            if not code:  # original branch to immediate success
                r[8] = 1
                break
            r[0] = code
            run(image,0x291298,{0x2912a0},r)
        else:
            r[8] = 0
    else:
        r[8] = r[23] = 0
    run(image,0x291308,{0x291314},r)
    return r[0]


def check(game, android):
    for call in (0xa387b0,0xa387ec):
        assert callee(android,call) == 0x843c00
    for pc,op in {
        0xa387ac:0x2a1f03e2,0xa387e8:0x320003e2, # scan without/with deferral
        0xa1444c:0x32000ffa,0xa144a4:0x1a9ac01a,0xa144c0:0x0a130100,
        0xa1e748:0x1a9f0400, # checkTargetArtTurnWait
        0xa17070:0x321f03e3,0xa186ec:0x321f07e3,0xa18a08:0x320007e3,0xa19608:0x528000a3,
        0xabf934:0x7100141f,0xabf968:0x7100041f,0xabf988:0x7100081f,
    }.items():
        assert word(android,pc)==op,hex(pc)
    image = stage(game)
    for site,call,stub,move,zero in (
        (0x23c81c,0xaa6ec,0x36e0,0x2a1403f8,0x2a1f03f8),
        (0x291260,0x23c888,0x3700,0x2a1803fa,0x2a1f03fa)):
        assert callee(image,call)==stub
        assert run(image,site,{stub+12}, {}) == stub+12
        for addr,setting in ((stub,move),(stub+12,zero)):
            assert word(image,addr)==word(game,site) and word(image,addr+4)==setting
            assert run(image,addr+8,{site+4},{})==site+4
    for mode,first in product(range(3),(0,9)):
        r = {20:mode,22:0}
        retry = mode==1 and first!=0
        assert run(image,0xaa6fc,{0xaa700,0xaa718},r,first) == (0xaa700 if retry else 0xaa718)
        assert r[20]==(2 if retry else mode)
    cases = 0
    for n in range(5):
        for statuses in product((0,1,2,10,15),repeat=n):
            for mode in range(3):
                expected = 0 in statuses or (1 in statuses and
                    (mode==2 or (mode==0 and max(statuses)==1)))
                assert eligible(image,mode,statuses)==expected,(mode,statuses)
                cases += 1
    for roster,chosen in (([(1,),(0,)],1), ([(1,10),(10,)],0), ([(10,),()],None)):
        found=next((i for mode in (1,2) for i,s in enumerate(roster) if eligible(image,mode,s)),None)
        assert found==chosen
    for at in [START]+[row[0] for row in SCANS]:
        bad=bytearray(game)
        bad[at] ^= 1
        try:
            scan(bad)
        except ValueError:
            pass
        else:
            raise AssertionError(hex(at))
    print('V66 AUTO:',cases,'status reductions, team priority, manual path and guards passed')


if __name__ == '__main__':
    with ZipFile(sys.argv[2]) as apk:
        check(Path(sys.argv[1]).read_bytes(), apk.read('lib/arm64-v8a/libmadomagi_native.so'))
