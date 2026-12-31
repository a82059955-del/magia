# SPDX-License-Identifier: GPL-3.0-only
"""python3 -B tools/test_cn_cast621.py <original CN92 executable>"""
from pathlib import Path
from struct import pack, unpack_from
import sys

from cn_battle_v62 import END, stage as previous
from cn_battle_v621 import DATA, LIMIT, SITES, check_layout, stage
from test_cn_menu62 import jump, page, word


# Independent CN92 instruction, trace entry and counter assignments.
BLOCKS = (
    # site, displaced word, entry, slot
    (0x0f66f0, 0x52800201, 0x40c0, 1),
    (0x13459c, 0x52800201, 0x40e0, 2),
    (0x0f6604, 0x91038274, 0x4100, 3),
    (0x1344b0, 0x91034274, 0x4118, 3),
    (0x0f647c, 0xaa0003f3, 0x4130, 0),
    (0x1340f4, 0xaa0003f3, 0x4140, 0),
    (0x159d4c, 0xf9000be0, 0x4150, 4),
    (0x159dd0, 0xd2800019, 0x4170, 5),
    (0x15a024, 0x910143e0, 0x4190, 6),
    (0x15a080, 0xf90053e0, 0x41b0, 7),
    (0x01c880, 0xaa0003f3, 0x41d0, 8),
    (0x01c8c8, 0x910022f4, 0x41f0, 9),
    (0x01d744, 0xaa1503e1, 0x4210, 10),
    (0x1ec774, 0xf9417680, 0x4230, 11),
)


def run_counter(image, entry, original, slot, active):
    # Follow the emitted instructions up to the displaced word. Only x16
    # and w17 may be used, and none of these instructions change NZCV.
    base = page(image, entry, 16)
    assert base == 0x1203000
    values = [active] + list(range(100, 111))
    expected = values.copy()
    if slot < 3:
        expected[0] = int(slot != 0)
    if slot and (slot <= 3 or active):
        expected[slot] += 1
    pc, w17 = entry + 4, None
    reads, writes = [], []
    while pc < original:
        op = word(image, pc)
        access = op & 0xffc003ff
        if access in (0xb9400211, 0xb9000211, 0xb900021f):
            addr = base + 4 * ((op >> 10) & 4095)
            index = (addr - DATA) // 4
            assert 0 <= index < len(values), hex(addr)
            if access == 0xb9400211:  # ldr w17, [x16, #imm]
                reads.append(index)
                w17 = values[index]
            else:  # str w17 / wzr, [x16, #imm]
                writes.append(index)
                values[index] = 0 if access == 0xb900021f else w17
        elif op == 0x52800031:
            w17 = 1
        elif op == 0x11000631:
            w17 = (w17 + 1) & 0xffffffff
        else:
            assert op & 0xff00001f == 0x34000011, hex(pc)  # cbz w17
            target = pc + 4 * (((op >> 5) & 0x3ffff) - ((op >> 5) & 0x40000))
            assert slot > 3 and target == original and w17 == active
            if not w17:
                pc = target
                continue
        pc += 4
    assert pc == original and values == expected, (hex(entry), active)
    count = [slot] if slot and (slot <= 3 or active) else []
    assert reads == ([0] if slot > 3 else []) + count
    assert writes == ([0] if slot < 3 else []) + count


def verify_blocks(before, image):
    assert (END, LIMIT, DATA) == (0x40c0, 0x4254, 0x1203020)
    assert SITES == tuple((site, slot) for site, _, _, slot in BLOCKS)
    restored = bytearray(image)
    for i, (site, op, entry, slot) in enumerate(BLOCKS):
        jump(image, site, entry)
        end = BLOCKS[i+1][2] if i+1 < len(BLOCKS) else 0x4250
        assert word(before, site) == word(image, end-8) == op, hex(site)
        jump(image, end-4, site+4)
        for active in (0, 1):
            run_counter(image, entry, end-8, slot, active)
        restored[site:site+4] = image[end-8:end-4]
        restored[entry:end] = before[entry:end]
    assert restored == before


def verify_rejections(before):
    check_layout(before)
    changed = bytearray(before)

    def reject(offset, replacement):
        end = offset + len(replacement)
        changed[offset:end] = replacement
        try:
            check_layout(changed)
        except ValueError:
            pass
        else:
            raise AssertionError(f'Unexpected effect layout accepted at {offset:#x}')
        finally:
            changed[offset:end] = before[offset:end]

    for pc in (END, LIMIT-1, *(site for site, _ in SITES)):
        reject(pc, bytes([before[pc] ^ 1]))
    # CN92 segment protections, file-backed data, zero-fill bounds and
    # section overlaps at the two edges of the reserved ranges.
    text, data = 0x68, 0x470
    assert before[text+8:text+14] == b'__TEXT' and before[data+8:data+14] == b'__DATA'
    reject(text+60, pack('<I', 3))
    reject(data+60, pack('<I', 5))
    data_vm = unpack_from('<Q', before, data+24)[0]
    offset = 0x100000000 + DATA - data_vm
    reject(data+48, pack('<Q', offset+4))
    reject(data+32, pack('<Q', offset+44))
    reject(text+72+32, pack('<Q', 0x100000000 + LIMIT-4))
    reject(data+72+32, pack('<Q', 0x100000000 + DATA+44))


if __name__ == '__main__':
    raw = Path(sys.argv[1]).read_bytes()
    before = previous(raw)
    verify_blocks(before, stage(raw))
    verify_rejections(before)
    print('CN92 V62.1 passed all 14 cast sites, both gate states, V62 restoration and layout checks')
