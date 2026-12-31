"""CN build 92. Keep the original Cocos node tree and two-slot layout."""
import hashlib
from pathlib import Path
import struct
import sys

from cn_battle_v496 import stage as previous

REGIONS = (
    (0x10985c, 0x109ab0, '6ec070331f005942090da2b573c8ce2f218aab8e52301c04bae93bb18f41ac28'),
    (0x20d380, 0x20e488, 'fef760ae3fa4d617ef355045934906899801c19217e34b4f118fc42b967d1d8c'),
    (0x141ea8, 0x141eec, 'fb9764b3e67b949800e223564bff5924791e242a41f44aaa21bbd83d69161deb'),
)
# Six inline copies of QbEffectManager::entry. DamageNumber at 20e178
# has a separate list and is NOT a Ref. Do not change that list.
SITES = (0x20d63c, 0x20d7f0, 0x20db68, 0x20dc44, 0x20dd74, 0x20def0)
COUNTERS = 0x1203000


def check_layout(game):
    for start, end, expected in REGIONS:
        if hashlib.sha256(game[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected build 92 battle code at {start:#x}')
    if struct.unpack_from('<Q', game, 0xf728d0)[0] != 0x100109a9c:
        raise ValueError('Unexpected SparkGear deleting destructor')
    # Reserve six diagnostic words in the zero-fill tail after __common.
    # Check the VM extent, protections and every section, not file padding.
    pc = 32
    for _ in range(struct.unpack_from('<I', game, 16)[0]):
        cmd, size = struct.unpack_from('<II', game, pc)
        if cmd == 25 and game[pc+8:pc+24].rstrip(b'\0') == b'__DATA':
            vm, length, _, disk, _, prot, count = struct.unpack_from('<4Q3I', game, pc+24)
            end = 0x100000000 + COUNTERS
            if (prot == 3 and vm + disk <= end and vm + length >= end + 24
                    and size == 72 + 80*count and count and
                    max(sum(struct.unpack_from('<QQ', game, pc+104+80*i))
                        for i in range(count)) == 0x101202e60):
                return
        pc += size
    raise ValueError('Unexpected build 92 data layout')


def stage(game):
    check_layout(game)
    out = previous(game)

    def word(pc):
        return struct.unpack_from('<I', game, pc)[0]

    def put(pc, *words):
        struct.pack_into('<%dI' % len(words), out, pc, *words)

    def jump(pc, target, link=False):
        delta = target-pc
        if delta % 4 or not -(1 << 27) <= delta < 1 << 27:
            raise ValueError('branch range')
        return (0x94000000 if link else 0x14000000) | ((delta//4) & 0x3ffffff)

    def cond(pc, target, op):
        delta = target-pc
        if delta % 4 or not -(1 << 20) <= delta < 1 << 20:
            raise ValueError('conditional range')
        return op | (((delta//4) & 0x7ffff) << 5)

    def mov(dst, src):
        return 0xaa0003e0 | (src << 16) | dst

    # Collapse identical insertions to the game's own entry method. Each
    # call returns to the original monitor test / result construction.
    # Remaining 6 words per site count events on the render thread. No
    # pointers, allocation, logging or locks in the frame path.
    for index, site in enumerate(SITES):
        mgr, obj = (19, 20) if index < 2 else (20, 19)
        put(site, mov(0, mgr), mov(1, obj), jump(site+8, 0x20d6d0, True),
            jump(site+12, site+40))
        pc = site + 16
        pages = (COUNTERS >> 12) - (pc >> 12)
        put(pc, 0x90000009 | ((pages & 3) << 29) | ((pages >> 2) << 5),
            0xb940012a | index << 10, 0x1100054a, 0xb900012a | index << 10)
    made, failed, deleted, held, dropped, compiled = [s+16 for s in SITES]

    # QbSparkGear::create. Unpooled init failure still deletes at 109954.
    # For a pooled load failure use existing long/short path cleanup and
    # return null. Success keeps setName, child attachment and playback.
    put(0x1098a8, jump(0x1098a8, made))
    put(made+16, word(0x1098a8), jump(made+20, 0x1098ac))
    put(0x109944, jump(0x109944, failed))
    put(failed+16, word(0x109964), jump(failed+20, 0x1099dc))
    put(0x109aa4, jump(0x109aa4, deleted, True))
    put(deleted+16, jump(deleted+16, 0x1ec3a4))

    # The list now owns one Ref per published record, independent of its
    # parent and the autorelease pool. Tail-call retain after allocation.
    put(0x20d70c, mov(0, 19), word(0x20d70c), jump(0x20d714, held))
    put(held+16, word(0x20d710), jump(held+20, 0x9fa1a8))
    put(dropped+16, jump(dropped+16, 0x9fa1b8))

    # updateAction and clear both unlink BEFORE virtual removeLayer.
    # x19 manager, x20 record, x21 effect, x22 former next record.
    def erase(pc):
        put(pc, 0xa9405a88,         # ldp x8,x22,[x20]
            0xf9000516,             # prev->next=next
            0xf90002c8,             # next->prev=prev
            word(0x20e364), word(0x20e368), word(0x20e36c),  # --size
            word(0x20e344), word(0x20e348), mov(0, 21), 0xd63f0100,
            mov(0, 21), jump(pc+44, dropped, True),
            mov(0, 20), jump(pc+52, 0xce512c, True))
    erase(0x20e344)
    # Clear the borrowed monitor, then repeatedly pop the current front.
    put(0x20d464, 0xf900127f, 0xf9400674, 0xeb13029f,
        cond(0x20d470, 0x20d4cc, 0x54000000), 0xf9400a95)
    erase(0x20d478)
    # Re-read the head after each callback.
    put(0x20d4b0, jump(0x20d4b0, 0x20d464))
    # Revalidate the saved successor by address, without dereferencing
    # it after callbacks. Fall through to the existing sentinel check.
    put(0x20e37c, mov(20, 19), jump(0x20e380, 0x20d4b4))
    put(0x20d4b4, 0xf9400694, 0xeb13029f,
        cond(0x20d4bc, 0x20e418, 0x54000000), 0xeb16029f,
        cond(0x20d4c4, 0x20d4b4, 0x54000001), jump(0x20d4c8, 0x20e384))

    # Clear the borrowed child pointer before detach can run callbacks.
    put(0x141ecc, word(0x141ed8), word(0x141ecc), word(0x141ed0), word(0x141ed4))

    # Keep each icon's own program state. Only skip a redundant transition
    # to gray. Ready, numeric cooldown, fade and hint updates still run.
    put(0x41ad8, 0x394c6008, word(0x41ad8),
        cond(0x41ae0, 0x41b08, 0x34000001),
        cond(0x41ae4, 0x41b1c, 0x35000008), word(0x41ae0), word(0x41ae8),
        word(0x41aec), word(0x41af4))
    put(0x4200c, 0x394c6268, cond(0x42010, 0x42048, 0x35000008),
        word(0x4200c), word(0x42010), word(0x42014), word(0x4201c),
        word(0x42020), word(0x42028))
    for pc in (0x41904, 0x41af8, 0x4202c):
        put(pc, jump(pc, compiled, True))
    put(compiled+16, jump(compiled+16, 0x938c30))
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as f:
        f.write(data)
    print('V49.7 CN effect manager ownership, pooled SparkGear and icon reuse')
