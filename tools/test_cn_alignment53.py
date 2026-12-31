"""Usage: python3 tools/test_cn_alignment53.py <CN build 92> [Android 1.8.5 APK]."""
from pathlib import Path
import re
import struct
import sys
from zipfile import ZipFile

import cn_group532
from cn_battle_v53 import previous, stage, REGIONS


def signed(x, bits):
    top = 1 << (bits - 1)
    return (x & (top - 1)) - (x & top)


def rate_call(game, source, target, group, member):
    """Run the actual ordinary lookup tail up to either native model call."""
    pc, sp, flags = 0x23b8e0, 0, None
    reg = [0]*31
    reg[0], reg[19], reg[20], reg[21] = group, target, 'unit', 'model'
    saved = ['x22', 'x21', 'x20', 'x19', 'fp', 'lr']
    calls = 0
    for _ in range(32):
        if pc in (0x121a98, 0x121b8c):
            assert sp == 48 and calls == int(group)
            assert reg[22:18:-1] + reg[29:31] == saved
            assert reg[0] == 'model' and reg[3] == 0
            return pc, reg[1], reg[2]
        assert 0x23b8e0 <= pc < 0x23b938
        op, = struct.unpack_from('<I', game, pc)
        d, n, m = op & 31, (op >> 5) & 31, (op >> 16) & 31
        nxt = pc + 4
        if op >> 26 == 5:
            nxt = pc + 4*signed(op, 26)
        elif op >> 24 == 0x34:
            if not reg[d]:
                nxt = pc + 4*signed(op >> 5, 19)
        elif op >> 24 == 0x35:
            if reg[d]:
                nxt = pc + 4*signed(op >> 5, 19)
        elif op == 0x4b093049:
            reg[d] = (reg[n] - (reg[m] << ((op >> 10) & 63))) & 0xffffffff
        elif op == 0xf9400288:
            assert reg[20] == 'unit'
            reg[8] = 'vtable'
        elif op == 0xf9409108:
            assert reg[8] == 'vtable'
            reg[8] = 'member'
        elif op == 0xd63f0100:
            assert reg[0] == 'unit' and reg[8] == 'member'
            calls += 1
            reg[0] = member
        elif op == 0xb9406a81:
            assert reg[20] == 'unit'
            reg[1] = source
        elif op & 0xffe0ffe0 == 0xaa0003e0:
            reg[d] = reg[m]
        elif op & 0xff800000 == 0x52800000:
            reg[d] = (op >> 5) & 0xffff
        elif op & 0xff80001f == 0x7100001f:
            flags = reg[n] == (((op >> 10) & 4095) << (12 if op & (1 << 22) else 0))
        elif op & 0xff00001f == 0x54000001:
            assert flags is not None
            if not flags:
                nxt = pc + 4*signed(op >> 5, 19)
        elif op in (0xa9427bfd, 0xa9414ff4, 0xa8c357f6):
            assert sp == 0
            post = op == 0xa8c357f6
            offset = 0 if post else (op >> 15) & 127
            # saved[] is in pairs of 64-bit registers.
            reg[d], reg[(op >> 10) & 31] = saved[offset:offset+2]
            if post:
                sp += 8*((op >> 15) & 127)
        else:
            raise AssertionError(hex(op))
        pc = nxt
    raise AssertionError('alignment lookup did not return')


def main():
    game = Path(sys.argv[1]).read_bytes()
    before, after = previous(game), stage(game)
    assert before[:0x23b8e0] == after[:0x23b8e0] and before[0x23b938:] == after[0x23b938:]
    for start, _, _ in REGIONS:
        damaged = bytearray(game)
        damaged[start] ^= 1
        try:
            stage(damaged)
        except ValueError:
            continue
        raise AssertionError(hex(start))
    cn_group532.apply(after)
    # Runtime capability gates must describe the final staged binary.
    src = Path(__file__).resolve().parents[1]/'original/cn-offline'
    sites = (src/'MagiaStartupTrace.mm').read_text().split('superiorSites[][2]=')[1].split(';')[0]
    checks = re.findall(r'\{(0x[0-9a-f]+),(0x[0-9a-f]+)\}', sites)
    assert len(checks) >= 18
    for at, op in checks:
        assert struct.unpack_from('<I', after, int(at,16))[0] == int(op,16), at
    cases = 0
    for group, member in [(False, False), (True, False), (True, True)]:
        for source in range(7):
            for target in [*range(7), 0xffffffff]:
                args = source, target, group, member
                assert rate_call(before, *args) == rate_call(after, *args)
                cases += 1
            fn = 0x121b8c if group and member else 0x121a98
            assert rate_call(after, source, 0x53000, group, member) == (fn,1,3)
    rates = struct.unpack_from('<8f', after, 0xcef820)
    assert rates == (1.5,0.5,3.,0.5)*2
    if len(sys.argv) > 2:
        with ZipFile(sys.argv[2]) as apk:
            android = apk.read('lib/arm64-v8a/libmadomagi_native.so')
        assert struct.unpack_from('<8f', android, 0x16a5ca4) == rates
        print('Android and CN ordinary alignment rate tables match')
    print('CN53 verified', cases, 'unchanged lookups, 21 favorable cases and', len(checks), 'capability checks')


if __name__ == '__main__':
    main()
