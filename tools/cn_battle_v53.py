"""CN92 ordinary alignment rate for the Android Force Superior condition."""
import hashlib
from pathlib import Path
import struct
import sys

from cn_battle_v497 import stage as previous

# The call sites and the two native rates must be from the same build.
REGIONS = (
    (0x23b8b0, 0x23b938, 'f981badf635f8be2df8af6c8632186fca58dd24d701ca4302f84e9a9a8ce2584'),
    (0x2be640, 0x2be664, 'e5d92d9d51f5231321db2348e28671903e60a1ed0ba31b8a38620540fe33e892'),
    (0x121a98, 0x121b8c, '34f24f148b9650e4ece7a546404e701ec681af11597468d9a61e3f6a3b1276b2'),
    (0x2beadc, 0x2beb14, 'e4b5887c6a4690250224a24d4ea9eeba9516e69747684de85e032dd7bb429659'),
)


def stage(game):
    out = previous(game)
    for start, end, expected in REGIONS:
        if hashlib.sha256(out[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 alignment lookup at {start:#x}')

    # QbUnit::getAligmentRate has identical argument setup and stack restores
    # in both tails. Share those instructions. They preserve the condition
    # flags from the original group check, including the non-group short cut.
    struct.pack_into('<I', out, 0x23b8e0, 0x340000a0)   # cbz w0, 23b8f4
    struct.pack_into('<I', out, 0x23b8f4, 0x7100001f)   # cmp w0, 0
    # Only calcDamageByPower's ordinary lookup can supply the private
    # superiorTarget53 argument. Use the native favorable pair even for
    # VOID, whose own attribute has no weak counterpart. Do not change
    # either unit, the group lookup, or the engine's per-mode rate table.
    struct.pack_into('<8I', out, 0x23b914,
                     0x540000e1,  # b.ne 23b930
                     0x71414c5f,  # cmp w2, 0x53, lsl 12
                     0x540000c1,  # b.ne 23b934
                     0x52800021,  # mov w1, 1
                     0x52800062,  # mov w2, 3
                     0x14000003,  # b 23b934
                     0xd503201f,  # nop
                     0x14000000 | (((0x121b8c - 0x23b930) // 4) & 0x3ffffff))
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V53 CN native alignment rates and V49.7 effect ownership')
