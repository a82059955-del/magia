"""python3 tools/test_cn_draws60.py <CN92 executable>"""
from pathlib import Path
import os
import struct
import subprocess
import sys
import tempfile

from cn_battle_v532 import stage
from cn_draws60 import CODE, GROUPS, ORIGINAL, SLOTS, apply


def word(b, p):
    return struct.unpack_from('<I', b, p)[0]


def branch(b, p, link=False):
    op = word(b, p)
    assert op >> 26 == (0x25 if link else 5)
    return p + 4 * ((op & 0x1ffffff) - (op & 0x2000000))


def main():
    out = stage(Path(sys.argv[1]).read_bytes())
    for pc in (CODE, 0xc50, 0xd374c, 0x2bf6d4, 0x1de2fc, 0x1896cc):
        out[pc] ^= 1
        try:
            apply(out)
        except ValueError:
            pass
        else:
            raise AssertionError('Accepted modified input ' + hex(pc))
        out[pc] ^= 1
    before = bytes(out)
    apply(out)
    allowed = set(range(CODE, CODE + 96))
    assert len(set().union(*GROUPS)) == 28
    for i, group in enumerate(GROUPS):
        start = CODE + i * 32
        for pc in group:
            assert branch(before, pc, True) == ORIGINAL[i]
            assert branch(out, pc, True) == start
            allowed.update(range(pc, pc + 4))
        # Independently evaluate each arm64 adapter's addressing, branch
        # conditions and ABI. The empty-slot path must be a direct tail call.
        adr, add, acquire, zero, move = struct.unpack_from('<5I', out, start)
        assert adr & 0x9f00001f == 0x90000010
        page = (start & ~4095) + (((adr >> 5 & 0x7ffff) << 2 | (adr >> 29 & 3)) << 12)
        assert add & 0xffc003ff == 0x91000210
        assert page + (add >> 10 & 4095) == SLOTS + i * 8
        assert acquire == 0xc8dffe10 and zero & 0xff00001f == 0xb4000010
        dest = start + 12 + (zero >> 5 & 0x7ffff) * 4
        assert dest == start + (28 if i == 2 else 24)
        assert branch(out, dest) == ORIGINAL[i]
        assert move == (0xaa1e03e0 if i == 1 else 0xaa1e03e1)
        if i == 2:
            assert word(out, start + 20) == 0xf94007a2
        assert word(out, dest - 4) == 0xd61f0200
    # In particular no changes to system imports, original functions,
    # non-gameplay callers, section flags, or file-backed data.
    assert len(before) == len(out)
    reverted = bytearray(out)
    for pc in allowed:
        reverted[pc] = before[pc]
    assert reverted == before
    with tempfile.TemporaryDirectory() as folder:
        host = Path(folder) / 'draws'
        subprocess.run([os.environ.get('CXX', 'c++'), '-std=c++17', '-pthread', '-O1',
                        '-Wall', '-Wextra', '-Werror', '-fsanitize=address,undefined',
                        str(Path(__file__).with_suffix('.cpp')), '-o', host], check=True)
        subprocess.run([host], input=out[:0x300000], check=True,
                       env=dict(os.environ, UBSAN_OPTIONS='halt_on_error=1'))
    print('CN92 V60 verified 28 gameplay calls, 3 adapters and unchanged surrounding image')


if __name__ == '__main__':
    main()
