# SPDX-License-Identifier: GPL-3.0-only
"""CN92 skill selection. Keep the native roster, cost checks and shared_ptr handoff."""
from pathlib import Path
import struct
import sys

from cn_battle_v65 import stage as previous
from cn_layout66 import check_area
from cn_draws60 import _branch
import cn_stats66
import cn_diagonal66
import cn_lines66

START, END = 0x36c0, 0x3760
SCANS = (
    (0xaa6b4, 0xaa7a0, '0f4c4fcd99d2addd8859ca29b5b54d02ffa3530304cdf9c5c71094fb8b104848'),
    (0x23c81c, 0x23c8b0, '461d970998911b47e6f17e35ba9e02b536be047f171b5630e92943208188711c'),
    (0x291260, 0x29132c, 'fd453739b70c652c7c62111a975606d4c245d9b6ef299dba5715846c82772391'),
)


def scan(out):
    check_area(out, START, END, SCANS, 'auto skill selection')

    def put(addr, *words):
        struct.pack_into(f'<{len(words)}I', out, addr, *words)

    def cond(at, dest, cc=0):
        delta = (dest-at)//4
        if not -(1 << 18) <= delta < (1 << 18):
            raise ValueError('Auto skill branch out of range')
        return 0x54000000 | ((delta & 0x7ffff) << 5) | cc

    # Android a38760. Only after *all* living owners miss, restart from the
    # list head once. Native scanSkill(false) and empty rosters never retry.
    # w20 starts as auto 0/1. Both 1 and 2 supply the original ticket manager.
    put(0xaa6fc, cond(0xaa6fc, START))
    put(START, 0x7100069f, cond(0x36c4, 0xaa718, 1),  # cmp w20,1 / b.ne
        0xf9401675, 0xeb1602bf, cond(0x36d0, 0xaa718),  # x21=camp->first
        0x52800054, _branch(0x36d8, 0xaa700))  # w20=2 / check dead

    # Two private entries carry the pass number in otherwise unused saved
    # registers. The public entries pass zero, preserving all other callers.
    # Both paths execute the original prologue exactly once.
    for site, call, stub, forward, default in (
            (0x23c81c, 0xaa6ec, 0x36e0, 0x2a1403f8, 0x2a1f03f8),  # w24=w20
            (0x291260, 0x23c888, 0x3700, 0x2a1803fa, 0x2a1f03fa)):  # w26=w24
        first, = struct.unpack_from('<I', out, site)
        put(stub, first, forward, _branch(stub+8, site+4),
            first, default, _branch(stub+20, site+4))
        put(site, _branch(site, stub+12))
        put(call, _branch(call, stub, True))

    # Android a1444c..a144c8 takes the minimum failure code of all arts:
    # 0 succeeds immediately, 1 is eligible only on the fallback pass.
    # The public isEnabledCast path retains its original reduction.
    put(0x291290, _branch(0x291290, 0x3720))
    put(0x3720, 0x7100035f, 0x528001f7, 0x1a9f12f7,  # cmp w26,0 / w23=pass?15:0
        _branch(0x372c, 0x291294))
    put(0x291298, _branch(0x291298, 0x3730))
    put(0x3730, 0x7100035f, cond(0x3734, 0x3744),
        0x6b0002ff, 0x1a97c017, _branch(0x3740, 0x2912a0),  # csel gt
        0x6b0002ff, _branch(0x3748, 0x29129c))
    put(0x291310, _branch(0x291310, 0x3750))
    put(0x3750, 0x7100075f, 0x1a8903e9, 0x2a090100,  # if first pass clear wait
        _branch(0x375c, 0x291314))


def stage(game):
    out = previous(game)
    scan(out)
    cn_stats66.apply(out)
    cn_diagonal66.apply(out)
    cn_lines66.apply(out)
    return out


if __name__ == '__main__':
    staged = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(staged)
    print('V66 verified CN92 stats, diagonal Blast and two-pass AUTO')
