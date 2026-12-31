"""python3 tools/test_cn_condition532.py <CN build 92> <Android 1.8.5 APK>"""
from pathlib import Path
import plistlib
import struct
import sys
from zipfile import ZipFile

from cn_battle_v532 import stage
from test_cn_timing531 import callee, word


def check_words(buf, expected):
    for pc, value in expected.items():
        assert word(buf, pc) == value, hex(pc)


def check_android(cn, apk):
    with ZipFile(apk) as archive:
        a = archive.read('lib/arm64-v8a/libmadomagi_native.so')
        frames = plistlib.loads(archive.read('assets/package/quest/iconStatus.plist'))['frames']
    assert cn.startswith(b'resource/image_native/effect/quest/ef_art1324.vfxb\0',0x2b6000+11890688+105)
    assert {'icon_status_1089.png', 'icon_status_l_1089.png'} <= frames.keys()
    assert struct.unpack_from('<6I', a, 0x16a4cf0) == (14, 1, 15, 1, 16, 1)
    assert word(a, 0xa17884) == 0x52800b20  # BadDamageUpBadNum::getStatusIcon, 89
    for offset, effect in [(0x169f438, 1344), (0x169f46e, 1343)]:
        assert a.startswith(f'resource/image_native/effect/quest_v2/ef_art{effect}.vfxb'.encode(), offset)
    # The exact immunity test is followed by IGNORE/CONDITION_BAD. The
    # IGNORE/DEBUFF lookup belongs to the separate isBuffDebuff branch.
    check_words(a, {0xa17248: 0x320003e2, 0xa1f0d0: 0x321d03e1, 0xa1f108: 0x321c03e2,
                    0xa1f114: 0xaa1303e3, 0xa1f158: 0x6b00027f, 0xa1f15c: 0x5400108a,
                    0xa1f160: 0xd00096a8, 0xa1f168: 0xf9469d08, 0xa1f16c: 0xf9400103})
    for pc, fn in [(0xa17250, 0x8599a0), (0xa1f0ec, 0x8255b0), (0xa1f11c, 0x857540),
                   (0xa1f184, 0x857540), (0xa1f280, 0x857540)]:
        assert callee(a, pc) == fn, hex(pc)
    for slot, target in [(0x1cf5d38, 0x16a4cf8), (0x1d01b08, 0x16a4cf0)]:
        reloc = a.index(struct.pack('<Q', slot), 0x528960, 0x7b3348)
        assert word(a, reloc+8) == 0x401
        sym = 0x59e28 + 24*word(a, reloc+12)
        assert struct.unpack_from('<Q', a, sym+8)[0] == target
    # Same group-1 resistance subtraction and strict comparison with the roll.
    assert a[0xa14d04:0xa14d18] == cn[0x2dc3e8:0x2dc3fc]
    assert a[0xa14d20:0xa14d28] == cn[0x2dc400:0x2dc408]


def check_cn(cn):
    def pointer(offset):
        return struct.unpack_from('<Q', cn, offset)[0] - (1 << 32)

    # The two detail panels use a pair of C strings for each icon.
    # Android frame 89 cannot be used as an index in the CN name table.
    assert cn.startswith('异常状态伤害提升'.encode(), pointer(0x1164338+16*47))
    assert all(0 < pointer(0x1164338+8*i) < len(cn) for i in range(77*2))
    assert pointer(0x1164338+16*89) < 0
    assert pointer(0xf75080) == 0x11deb8 and pointer(0xf750a8) == 0x11dee0
    assert [pointer(0xfa0cd0+i*8) for i in range(18)] == [
        0x269234, 0x269238, 0x2690a4, 0x26909c, 0x2d76b4, 0x269188, 0x2d76c0,
        0x2d76c8, 0x2d76d0, 0x2d76d8, 0x2d76e0, 0x269194, 0x2d76f0, 0x269214,
        0x2d7700, 0x26921c, 0x269224, 0x26922c]
    # Both code 6 and code 16 parse "DEBUFF" into the condition field,
    # without setting a buff/debuff. Only code 6 falls outside its factory.
    assert cn.startswith(b'DEBUFF\0', pointer(0x11660e8 + 14*8))
    for code, branch in [(6, 0xf27c8), (16, 0xf2730)]:
        row = 0xf89830 + code*24
        assert word(cn, row+8) == 6 and 0x189974 + 4*cn[0xd03b71+5] == 0x1899c8
        assert 0xf2644 + 4*cn[0xcfa74a + word(cn, row+16)] == branch
    check_words(cn, {
        0x1899e4: 0xf9005668, 0x189b90: 0xb940a008, 0x189ba4: 0xb940a408,
        0xf27dc: 0x51000508, 0xf27e0: 0x7100311f, 0xf27e4: 0x54000d08,
        0xf2984: 0xd2800014, 0xf2988: 0x17ffff63, 0xf2718: 0xf9404902, 0xf272c: 0xd61f0040,
        0x269074: 0xf9000a68, 0x11f2f0: 0xf9000a68, 0x11deb8: 0x9102a000,
        # Native bad resolve, resistance, exact IGNORE, parameter comparison.
        0x2690c4: 0x52800022, 0xf1de8: 0x52800101, 0xf1e30: 0x52800202,
        0xf1e34: 0xaa1903e3, 0xf1ecc: 0x6b08031f, 0xf1ed0: 0x1a9fa7fc,
        0x189c68: 0xb940ac09, 0x189c70: 0x54000101, 0x189c74: 0xb940a808,
        0x189c78: 0x6b02011f, 0x189c7c: 0x1a9f17e8,
        # Status and options use bounded tables. Bad dispel expects nonzero,
        # code 6 and group 1. Ignore only treats 14 as debuff immunity.
        0x1c63b4: 0x7100351f, 0x1c63b8: 0x54000142, 0x1c63fc: 0x71001d1f,
        0x1c6400: 0x54000088, 0x2425b0: 0x34fffdf7, 0x2425b8: 0x71001adf,
        0x2425ec: 0x7100079f, 0x11f350: 0x7100391f, 0x11f354: 0x54000061,
        0x11f534: 0x7100393f, 0x11f538: 0x1a9f17e3,
        0x2b60dc: 0x528005e0,
        # QbSaveArtBase112 stores the art ID (+24) and the two condition
        # bytes (+7/+8). Nonzero group takes loadParam's direct path.
        0x11cae4: 0xb9001b20, 0x11cb24: 0x39001f28, 0x11cb3c: 0x39002328,
        0x11cc08: 0x52800388, 0x11cc14: 0x2942db98, 0x11cc4c: 0xaa1603e2,
        0x189108: 0x29018402, 0x11cc7c: 0x39401f86, 0x11cc84: 0x39402388,
        0x18947c: 0x3400007a, 0x189480: 0x29156a95,
    })
    for pc, fn in [(0x2690c8, 0xf1b6c), (0xf1dec, 0x23a654), (0xf1dfc, 0x2dc3dc),
                   (0xf1e40, 0x23ded0), (0xf1ef0, 0x189b90), (0xf2740, 0x11f2b8),
                   (0x11cc64, 0x1890d4), (0x11cc90, 0x1893d4),
                   (0x11cca0, 0xf25fc), (0x23af70, 0x1c636c), (0x237c20, 0x1c636c)]:
        assert callee(cn, pc) == fn, hex(pc)


def check_count(cn):
    check_words(cn, {
        0x237c04: 0xb240b508, 0x237c1c: 0x9101e100, 0x237c34: 0x8a280128,
        0x237c40: 0xf103e2df, 0x1c6370: 0x34000108, 0x1c6378: 0x1100390a,
        0x1c6388: 0x1a880140, 0x1c6390: 0x52800000, 0x23af40: 0xf9403508,
        0x23af48: 0xd63f0100, 0x23af60: 0x121f7808, 0x23af64: 0x7100191f,
        0x23af74: 0x7100b81f, 0x23af80: 0x9ac022a8, 0x23af8c: 0xf9016668,
        0x23a834: 0x8a090108, 0x23a838: 0x9240b508, 0x23a840: 0x0e205800,
    })
    native = [struct.unpack_from('<II', cn, 0xd0719c+8*i) for i in range(46)]
    assert native == [(0, 0)] + [(i, 1) for i in range(1, 15)] + [(i, 2) for i in range(1, 32)]
    mask = (1 << len(native))-1
    for i, group in native[15:]:
        mask &= ~(1 << (i+14))
    assert mask == 0x7fff
    assert native[16] == (2, 2) and not (mask & (1 << 16))
    # Identical new ailments share bit 0. Neither DamageDown nor another
    # instance of the same ordinary condition counts as an extra type.
    occupied = 0
    for bit, expected in [(16, 0), (0, 1), (0, 1), (6, 2), (6, 2), (2, 3)]:
        occupied |= 1 << bit
        assert (mask & occupied).bit_count() == expected


if __name__ == '__main__':
    game = stage(Path(sys.argv[1]).read_bytes())
    check_android(game, sys.argv[2])
    check_cn(game)
    check_count(game)
    print('CN92 and Android bad-condition, immunity, count and save contracts OK')
