"""CN92 damage modifiers before limits and native rounding. Layer over V53.1."""
import hashlib
from pathlib import Path
import struct
import sys

from cn_battle_v531 import stage as previous
import cn_group532
import cn_resume532

# The whole caller is checked, including register lifetimes, cleanup paths,
# the original water effect and the two alignment edits inherited from V53.
REGIONS = (
    (0x2be3b4, 0x2bf77c, 'e152eb7e09331b87c6a2d59785fa89a1448700fa5caf2c8a281ea1a992ae6959'),
    (0x23d24, 0x23d2c, 'bd237e5d99f6462770946dd64c9d5273577f92aeb78154ba485fef49e0d73851'),
    (0xcef650, 0xcef688, '8b1b166282e8929580d9dcd14ede051c9c17676ec76f3f4121d95caa6c304de7'),
    (0x2c08fc, 0x2c09d0, '4e090892deacd53b3ca406ca219f3eb4321114dbe69df8b5e3e457ee550aa31e'),
    (0x1bbc64, 0x1bbcf0, 'f1375c0a3d0e80f0006a9e56300b0a7d0f0198fbce30b3a5250e7947d27b956f'),
    (0x23a82c, 0x23a850, '2aaaf33d346b44fe6c0d63653170cabeaccb087d0789a25ac1c82d4c96ed986f'),
    (0x23a0a0, 0x23a0e8, 'd7fe8a7f9124c87340a222e8190aaa5a1040645fb784e2d06b702a0c31aea4cf'),
)


def stage(game):
    out = previous(game)
    for start, end, expected in REGIONS:
        if hashlib.sha256(out[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 damage path at {start:#x}')

    # calcDamageByPower, after native getWeakEffect. CN's clamp of a
    # nonzero integer is equivalent to min(max(1000-value,300),2000).
    # Retain the original water lookup and addDiscHitEffectDirect call.
    struct.pack_into('<11I', out, 0x2bf614,
                     0x1e2202c0,  # scvtf s0, w22
                     0x52a88f48, 0x1e270101,  # s1 = 1000
                     0x1e203820,  # fsub s0, s1, s0
                     0x90005188,  # adrp x8, cef000
                     0xbd465502,  # ldr s2, [x8, #1620]
                     0xbd465103,  # ldr s3, [x8, #1616]
                     0x1e224800,  # fmax s0, s0, s2
                     0x1e235800,  # fmin s0, s0, s3
                     0x1e21180c,  # fdiv s12, s0, s1
                     0x1400000d)  # b 2bf670

    # x0 stays the ticket. Only this getter call supplies DamageStep532
    # in x1. The stock getter ignores it, leaving the neutral values in
    # place. sp+64..95 were temporary skill copies, released before this
    # block. Keep every value local to this target and this invocation.
    struct.pack_into('<I', out, 0x2bf5c8, 0x1400001e)  # b 2bf640
    struct.pack_into('<12I', out, 0x2bf640,
                     0x910103e1,  # add x1, sp, #64
                     0xa9005436,  # stp x22, x21, [x1]
                     0x1e2e100c,  # fmov s12, #1
                     0x2d02302b,  # stp s11, s12, [x1, #16]
                     0xb900183f,  # str wzr, [x1, #24]
                     0xd63f0100,  # blr x8
                     0x17ffffdd,  # b 2bf5cc
                     *([0xd503201f] * 5))
    struct.pack_into('<I', out, 0x2bf5d8, 0x2d4a33eb)  # ldp s11, s12, [sp, #80]

    # Native sequence: s11 * disc weakness * element weakness * arena.
    # Reuse the two rates from the same constant page, add flat damage
    # after arena, then fall through to the original cap, random floor and
    # frinta/fcvtzs. No integer post-processing except shield absorption.
    struct.pack_into('<12I', out, 0x2bf678,
                     0x90005188,  # adrp x8, cef000
                     0xb9402bea,  # ldr w10, [sp, #40]
                     0x340000ea,  # cbz w10, 2bf69c
                     0xb9402fea,  # ldr w10, [sp, #44]
                     0xbd467901,  # ldr s1, [x8, #1656]
                     0xbd467d02,  # ldr s2, [x8, #1660]
                     0x7100015f,  # cmp w10, #0
                     0x1e211c41,  # fcsel s1, s2, s1, ne
                     0x1e210800,  # fmul s0, s0, s1
                     0xbd405be1,  # ldr s1, [sp, #88]
                     0x1e212800,  # fadd s0, s0, s1
                     0xd503201f)
    cn_resume532.apply(out)
    cn_group532.apply(out)
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V53.2 CN pre-rounding modifiers, native damage limits and V53.1 timing')
