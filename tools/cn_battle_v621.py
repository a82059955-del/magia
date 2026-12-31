# SPDX-License-Identifier: GPL-3.0-only
"""CN92. Count character effect dispatch separately from QbSparkGear."""
from hashlib import sha256
from pathlib import Path
from struct import pack_into, unpack_from
import sys

from cn_battle_v62 import stage as previous, END
from cn_draws60 import BASE, _branch

# Scratch words in the same zero-filled range as lifetime497. No object,
# string or callback is retained. Only the game thread accesses the counts.
DATA = 0x1203020
LIMIT = 0x4254
REGIONS = (
    (0xf646c, 0xf6760, '5ecfba5c039f2075360379e74ee68733c230d50397cf980ea28e59824167220c'),
    (0x1340e4, 0x13460c, 'e4357694f8d07fac1658d5f018dac5f084e1320e0b67b53f8f0533fe9666c5dc'),
    (0x159cfc, 0x15a110, 'a0b88f6bab03d97919a4d70215abb710058c6dafe8c5e359498bb13a2af9d813'),
    (0x1c868, 0x1c8ec, '86c09ce76235a2de21fe970d3e2a695d7f7865fe9f82b4bf1e6c06c204f19dce'),
    (0x1d6ec, 0x1d774, 'be44500a55d0fa1fd90c3ddaeb4ec11a1029dce90459397f65a889d29a2a7bf9'),
    (0x1ec6a4, 0x1ec780, 'cbf0f2a26548b71a6767284bd6596ca89ffb672239efe2d80440ce3f857f744f'),
)
# Use only non-PC-relative instructions at sites with dead IP0/IP1.
# An event may resolve multiple nodes. Play excludes stop and finish.
SITES = (
    (0xf66f0, 1), (0x13459c, 2),   # regular Magia / Doppel
    (0xf6604, 3), (0x1344b0, 3),   # stock AUTO short versions
    (0xf647c, 0), (0x1340f4, 0),   # Magia end / Doppel close
    (0x159d4c, 4), (0x159dd0, 5),  # config lookup / nonempty result
    (0x15a024, 6), (0x15a080, 7),  # ef_dummy substitution / node factory return
    (0x1c880, 8), (0x1c8c8, 9),    # onVfx / nonempty getDataList
    (0x1d744, 10), (0x1ec774, 11), # play(int) / engine trigger
)


def check_layout(out):
    for first, last, digest in REGIONS:
        if sha256(out[first:last]).hexdigest() != digest:
            raise ValueError(f'Unexpected CN92 effect code at {first:#x}')
    cursor, found = 32, set()
    for _ in range(unpack_from('<I', out, 16)[0]):
        cmd, size = unpack_from('<II', out, cursor)
        if cmd == 25:
            name, vm, length, offset, used, _, flags, n = unpack_from('<16s4Q3I', out, cursor+8)
            if name.rstrip(b'\0') == b'__TEXT' and vm == BASE and not offset and used >= LIMIT and flags == 5:
                found.add('text')
            if name.rstrip(b'\0') == b'__DATA' and vm+used <= BASE+DATA <= vm+length-48 and flags == 3:
                found.add('data')
            for pos in range(cursor+72, cursor+72+n*80, 80):
                addr, span = unpack_from('<QQ', out, pos+32)
                for start, end in ((END, LIMIT), (DATA, DATA+48)):
                    if addr < BASE+end and addr+span > BASE+start:
                        raise ValueError('Occupied CN92 effect counter area')
        cursor += size
    if cursor > END or found != {'text', 'data'} or any(out[END:LIMIT]):
        raise ValueError('Unexpected CN92 effect layout')


def stage(game):
    out = previous(game)
    check_layout(out)
    pc = END
    # Never call a function, touch the stack, change flags, or branch around
    # game logic. Replay the original instruction in both counter paths.
    base = (DATA & 4095) // 4
    read = 0xb9400211 | (base << 10)   # ldr w17,[x16,#offset]
    write = 0xb9000211 | (base << 10)
    for site, slot in SITES:
        pages = (DATA >> 12) - (pc >> 12)
        code = [0x90000010 | (pages >> 2) << 5 | (pages & 3) << 29]
        if slot == 0:
            code += [write | 31]  # str wzr,[x16,#offset]
        else:
            if slot in (1, 2):
                code += [0x52800031, write]  # mark the full animation active
            elif slot > 3:
                code += [read, 0x34000091]   # cbz w17, original
            code += [read + (slot << 10), 0x11000631, write + (slot << 10)]
        code.append(unpack_from('<I', out, site)[0])
        code.append(_branch(pc+4*len(code), site+4))
        if pc+4*len(code) > LIMIT:
            raise ValueError('CN92 effect trace too large')
        pack_into('<I', out, site, _branch(site, pc))
        pack_into(f'<{len(code)}I', out, pc, *code)
        pc += 4*len(code)
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V62.1 verified CN92 menu, replay, Magia and Doppel effect paths')
