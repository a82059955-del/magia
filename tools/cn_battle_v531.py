"""Stage the CN92 turn clock and conditional Charge reset on top of V53."""
import hashlib
from pathlib import Path
import struct
import sys

from cn_battle_v53 import stage as previous

REGIONS = (
    (0x1459b0, 0x145a7c, '5d385c10874d0f3dc323a95ed89da5bc1376f770ed04d9a45ad89685669d3afe'),
    (0x145cc0, 0x145d94, '37be0886d15d02953abc8677e19363b67738a45cde098be6311102f6b9121031'),
    (0x2bd4cc, 0x2bd5a4, 'a60e8c2e462dceaefdfd7ddb7339ed3fd9f57568e5df4a10a1460b1d7e1ce45e'),
    (0x15be00, 0x15be18, '32a35396f2110242a0d6447d469a7c2ceb82c24b7db4867975d76b0412bb5bdf'),
    (0xa891c, 0xa8964, '9200a0c6861e128bbfaa039e6b7b9e660c7c55afc5b8ffe51e015b2e9b6b3953'),
)


def call(site, target):
    return 0x94000000 | (((target - site) // 4) & 0x3ffffff)


def stage(game):
    out = previous(game)
    for start, end, expected in REGIONS:
        if hashlib.sha256(out[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 battle timing at {start:#x}')

    # QbArtAct::checkRemove. Retain camp and disabled checks, flagged
    # removal and epilogue. A negative elapsed value may now be a newly
    # extended finite buff. Use CN's own base-duration and remaining-turn
    # getters. Leave checkRemoveBadCondition and permanent effects alone.
    struct.pack_into('<17I', out, 0x145a20,
                     0xb9402a74,  # ldr w20, [x19, #40]
                     0x36f800d4,  # tbz w20, #31, 145a3c
                     0xf9401260,  # ldr x0, [x19, #32]
                     0xb40001c0,  # cbz x0, 145a64
                     0xaa1303e0, call(0x145a34, 0x145d30),  # isInfinite
                     0x35000160,  # cbnz w0, 145a64
                     0x11000694,  # add w20, w20, #1
                     0xb9002a74,  # str w20, [x19, #40]
                     0xaa1303e0, call(0x145a48, 0x145cc0),  # getRemainTurn
                     0x34fffe40,  # cbz w0, 145a14
                     0x14000005,  # b 145a64
                     *([0xd503201f] * 4))

    # Only the discType return at this exact call can carry bit 8 for
    # types 1..4. Keep it in callee-saved w19. Store the real enum for
    # all subsequent users, including the original isCommandDiscType call.
    struct.pack_into('<3I', out, 0x2bd4ec,
                     0x12177a60,  # and w0, w19, #0xfffffeff
                     0xb90033e0,  # str w0, [sp, #48]
                     0xb500055c)  # cbnz x28, 2bd59c
    # getChargeCount is a pure clamped read. Reuse the first return to
    # free one instruction. Keep the original Charge table, Connect
    # multiplier, buff rate and cap, then skip only the camp reset.
    out[0x2bd548:0x2bd588] = out[0x2bd54c:0x2bd58c]  # same ADRP page
    struct.pack_into('<10I', out, 0x2bd520,
                     0xaa0003f9,  # mov x25, x0
                     0xf9402be0,  # ldr x0, [sp, #80]
                     0x528000c1, call(0x2bd52c, 0x23a254),  # getBuffRate(6)
                     0xb94033e8,  # ldr w8, [sp, #48]
                     0x7100111f,  # cmp w8, #4
                     0x12800048,  # mov w8, #-3
                     0x1a88150a,  # cinc w10, w8, eq
                     0x0b190728,  # add w8, w25, w25, lsl #1
                     0x0b0a0108)  # add w8, w8, w10
    struct.pack_into('<I', out, 0x2bd588, 0x37400073)  # tbnz w19, #8, 2bd594
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V53.1 CN native turn clock, Charge reset, alignment and effect ownership')
