# SPDX-License-Identifier: GPL-3.0-only
"""CN92: extend QbFrameEvent at its per-token miss and observe native cast boundaries."""
from hashlib import sha256
from pathlib import Path
from struct import pack_into, unpack_from
import sys

from cn_battle_v621 import stage as previous
from cn_draws60 import BASE, _branch
from cn_attack63 import REGIONS as ATTACK
from cn_movie63 import REGIONS as MOVIE
from cn_visibility63 import REGIONS as VISIBILITY

# Keep the existing 35-entry table, its null terminator, the result list and
# the order of the original loop. x19 is the current auto play at the four
# cast sites. x20 is QbFrameEvent at the miss after splitString and atoi.
CODE, END, SLOT = 0x3f40, 0x4000, 0x1203050
NEXT = 0x1126bc
SITES = (
    (0x11288c, 0, 0x52800500),  # miss -> operator new(40) unless handled
    (0x0f5e24, 1, 0xf9402a60),  # Magia after setFileName
    (0x1338c8, 2, 0xf9402a60),  # Doppel after setFileName
    (0x0f6a34, 3, 0xf9401660),  # onSkillOutDone COMPLETE / LOOP_COMPLETE
    (0x134a90, 3, 0xf9401660),  # onActionDoppelOut COMPLETE / LOOP_COMPLETE
)
REGIONS = (
    (0x11265c, 0x1129f0, '4bd78f4fd8a2cc42994f21a9c5696b3048400800c80dbb139e37294bb7baf126'),
    (0x1164be0, 0x1164f30, '5a4022e015ef04e89ae267f8db0356e7b683ef25fa26291d4518b2b396959da1'),
    (0xf5de8, 0xf5e3c, '3bc984d3b7c7f1b8027f24dfca99ae358c1a18f6524dbe9c9eda735fc0624f9e'),
    (0x133884, 0x1338e8, '2951ee4c99e884ecda281c457dc592ec23004bef2f2bfebb53617a70c2408565'),
    (0xf6998, 0xf6a70, '7d238ab45d2750e2d9832f5b7e3e0e2ce246854da74f6942f483adb608184463'),
    (0x1349c8, 0x134ab8, '446860371e96b69b2d8c100f83200be917cccd57345d9690009c0a3f51d8946a'),
    (0x1121cc, 0x11225c, 'b186d8de22b674a851dfff249f0de6189f0955097d740ec0464dc3a1410d8135'),
    (0x1cbd4, 0x1cbe4, '1a2a2e721e1341bf900760d35442cacfe1bd25c4e3aad3e4cac83e0263934783'),
    (0xbc8f8, 0xbc938, '4488f398d2115bad51ed441f2e6ad5711d4c4923bb34b7a78b1854a1b43c1f30'),
    (0xbceb0, 0xbcec0, '9a89a6248af86aa341b442e3931db946e326627894cc18454494061fd057cde9'),
    (0xf67760, 0xf67888, '22840946896d5e54f217916b9efa08715ce966b660e82a438028002f3dbf5111'),
    (0xf7f748, 0xf7f870, '22840946896d5e54f217916b9efa08715ce966b660e82a438028002f3dbf5111'),
)


def check_layout(image):
    for start, stop, digest in (*REGIONS, *ATTACK, *MOVIE, *VISIBILITY):
        if sha256(image[start:stop]).hexdigest() != digest:
            raise ValueError(f'Unexpected CN92 frame dependency at {start:#x}')
    cursor, found = 32, set()
    count, length = unpack_from('<II', image, 16)
    if length + cursor > CODE or any(image[CODE:END]):
        raise ValueError('Occupied CN92 frame code area')
    for _ in range(count):
        cmd, size = unpack_from('<II', image, cursor)
        if size < 8 or cursor + size > 32+length:
            raise ValueError('Unexpected CN92 frame load command')
        if cmd == 25:
            segment, vm, span, file, disk, _, flags, n = unpack_from('<16s4Q3I', image, cursor+8)
            if size != 72+n*80:
                raise ValueError('Unexpected CN92 section count')
            if segment.rstrip(b'\0') == b'__TEXT' and vm == BASE and not file and disk >= END and flags == 5:
                found.add('code')
            if segment.rstrip(b'\0') == b'__DATA' and flags == 3:
                if vm+disk <= BASE+SLOT <= vm+span-8:
                    found.add('slot')
                if vm <= BASE+0x1164e50 and BASE+0x1164e70 <= vm+disk:
                    found.add('table')
            for pos in range(cursor+72, cursor+size, 80):
                address, width = unpack_from('<QQ', image, pos+32)
                for start, stop in ((CODE, END), (SLOT, SLOT+8)):
                    if address < BASE+stop and address+width > BASE+start:
                        raise ValueError('Occupied CN92 frame region')
        cursor += size
    if cursor != length+32 or found != {'code', 'slot', 'table'}:
        raise ValueError('Unexpected CN92 frame layout')


def stage(game):
    image = previous(game)
    check_layout(image)
    pc = CODE
    for site, event, original in SITES:
        if unpack_from('<I', image, site)[0] != original:
            raise ValueError(f'Unexpected CN92 frame instruction at {site:#x}')
        pages = (SLOT >> 12) - (pc >> 12)
        # All five sites are in functions with a saved LR and frame. They
        # follow calls or lead to calls with no live caller-saved arguments.
        # No active session: replay exactly the displaced instruction.
        words = [
            0x90000010 | (pages >> 2) << 5 | (pages & 3) << 29,
            0xf9400210 | ((SLOT & 4095) // 8) << 10,   # ldr x16, [x16, #slot]
            0xb4000010 | ((4 if event else 6) << 5),   # cbz x16, original
            0xaa1303e0 if event else 0xaa1403e0,       # mov x0, x19 / x20
            0x52800001 | event << 5,                   # mov w1, #event
            0xd63f0200,                                # blr x16
        ]
        if not event:
            words += [0x36000040, _branch(pc+28, NEXT)]  # tbz w0, #0, original
        words += [original, _branch(pc+4*(len(words)+1), site+4)]
        if pc+4*len(words) > END:
            raise ValueError('Oversize CN92 frame adapter')
        pack_into('<I', image, site, _branch(site, pc))
        pack_into(f'<{len(words)}I', image, pc, *words)
        pc += 4*len(words)
    return image


if __name__ == '__main__':
    result = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as f:
        f.write(result)
    print('V63 verified CN92 token dispatch, native movie, attack and field paths')
