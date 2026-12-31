"""Run with python3 tools/test_cn_v495.py <original CN build 92 executable>."""
from pathlib import Path
import struct
import sys
from cn_battle_v495 import stage, stage_ui, REGIONS

src = Path(sys.argv[1]).read_bytes()
old = stage_ui(src)
new = stage(src)
assert len(src) == len(new)


def word(pc, data=new):
    return struct.unpack_from('<I', data, pc)[0]


def count(pc, capacity, total, data=new):
    op = word(pc, data)
    assert op >> 22 in (0xb9400000 >> 22, 0xb9800000 >> 22)
    return {1064: capacity, 1216: total}[((op >> 10) & 4095) * 4]


# Simulate shrink -> detach from atlas -> restore without realloc.
private = (0x9b4a1c, 0x9b4abc, 0x9b4b80, 0x9b4c14, 0x9b4c94, 0x9b4cc8, 0x9b4dc4)
for cap in (1, 2, 3, 64, 257, 4096):
    for small in range(cap + 1):
        for pc in private:
            assert count(pc, cap, small, old) == small
            assert count(pc, cap, small) == cap
        for pc in (0x9b4db4, 0x9b5804, 0x9b558c):
            assert count(pc, cap, small) == small
        for stride in (96, 12):
            assert count(private[0], cap, small) * stride >= cap * stride
            assert (count(private[0], cap, small, old) * stride < cap * stride) == (small < cap)


def check(pc, dest, opcode=0x14000000, bits=26, shift=0):
    mask = (1 << bits) - 1
    assert word(pc) & ~(mask << shift) == opcode, hex(pc)
    imm = (word(pc) >> shift) & mask
    if imm >> (bits - 1):
        imm -= mask + 1
    assert pc + 4 * imm == dest, hex(pc)


jumps = {0x9d9284:0x9b48f4, 0x9b48fc:0x9d9288, 0x94b7dc:0x94b860,
         0x94b868:0x94b7e0, 0x94b810:0x94b838, 0x94b840:0x94b814,
         0x94b818:0x94b844, 0x94b84c:0x94b81c, 0x94b498:0x94b86c,
         0x94b874:0x94b49c, 0x94b4d8:0x94b850, 0x94b858:0x94b4dc}
zeros = {0x9b48f8:0x9d92cc, 0x94b860:0x94b8bc, 0x94b800:0x94b83c,
         0x94b838:0x94b8ac, 0x94b848:0x94b8ac, 0x94b400:0x94b72c,
         0x94b86c:0x94b72c, 0x94b4bc:0x94b72c, 0x94b4c8:0x94b570, 0x94b850:0x94b568}
moves = {0x9b48f4:0x9d9284, 0x94b864:0x94b7dc, 0x94b83c:0x94b810,
         0x94b844:0x94b818, 0x94b870:0x94b498, 0x94b4c0:0x94b4bc,
         0x94b4c4:0x94b4c0, 0x94b854:0x94b4d8}
for pc, dest in jumps.items():
    check(pc, dest)
for pc, dest in zeros.items():
    check(pc, dest, 0xb4000000 | {0x94b800:8, 0x94b4c8:24}.get(pc, 0), 19, 5)
for pc, origin in moves.items():
    assert word(pc) == word(origin, old)
check(0x94b4e0, 0x94b568, 0x54000000, 19, 5)
check(0x9afc14, 0x9afc80, 0x36000000, 14, 5)
check(0x9b48d0, 0x9b4900, 0x36000000, 14, 5)
check(0x9b4900, 0x9b49a8)
check(0x9b4854, 0x9b4864, 0x34000000, 19, 5)
allowed = set(private).union(jumps, zeros, moves, (0x94b4e0, 0x9afc14, 0x9b48d0))
for pc in allowed:
    assert word(pc) != word(pc, old)
    old[pc:pc+4] = new[pc:pc+4]
assert old == new
for pc in [start for start, _, _ in REGIONS] + [0xe271ac, 0x418e4]:
    bad = bytearray(src)
    bad[pc] ^= 1
    try:
        stage(bad)
    except ValueError:
        continue
    raise AssertionError(hex(pc))
print(len(allowed), 'engine instructions verified, capacity and branch checks passed')
