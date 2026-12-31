"""python3 tools/test_cn_menu62.py <original CN92 executable>"""
from pathlib import Path
import struct
import sys

from cn_battle_v61 import stage as previous
from cn_battle_v62 import check_layout, stage, PROMPT, CODE, END


def word(b, pc):
    return struct.unpack_from('<I', b, pc)[0]


def jump(b, pc, target, link=False):
    op = word(b, pc)
    assert op >> 26 == (0x25 if link else 5), hex(pc)
    assert pc + 4 * ((op & 0x1ffffff) - (op & 0x2000000)) == target, hex(pc)


def page(b, pc, reg):
    op = word(b, pc)
    assert op & 0x9f00001f == 0x90000000 | reg
    assert not op & 0x800000
    return (pc & ~4095) + (((op >> 5 & 0x7ffff) << 2 | (op >> 29 & 3)) << 12)


def verify_blocks(before, b):
    # All stock paths are reproduced with an empty slot. The only four
    # redirects run in the native menu, outside gameplay and replay draws.
    restored = bytearray(b)
    restored[CODE:END] = before[CODE:END]
    for site, block in ((0x1212cc, 0x4060), (0x62cf8, 0x4078), (0x121214, 0x4090), (0x1e4254, 0x40a8)):
        jump(b, site, block, site == 0x62cf8)
        restored[site:site+4] = before[site:site+4]
        load = word(b, block+4)
        assert load & 0xffc003ff == (0xf9400202 if site == 0x1e4254 else 0xf9400210)
        assert page(b, block, 16) + 8*((load >> 10) & 4095) == PROMPT
    assert restored == before
    assert word(b, 0x4068) == word(before, 0x1212cc) == 0x1a9f97f5
    assert word(b, 0x406c) == word(b, 0x409c) == 0xb4000050  # cbz x16, +8
    assert word(b, 0x4070) == 0x2a1403f5  # w21 = w20, prologue veto
    jump(b, 0x4074, 0x1212d0)
    assert word(b, 0x4080) == 0xb5000050  # cbnz x16, +8
    jump(before, 0x62cf8, 0x1211a8, True)
    jump(b, 0x4084, 0x1211a8)
    assert struct.unpack_from('<II', b, 0x4088) == (0x52800000, 0xd65f03c0)
    assert word(b, 0x4098) == word(before, 0x121214) == 0x5280054a
    assert word(b, 0x40a0) == 0x5280050a
    assert ((word(b, 0x4098) ^ word(b, 0x40a0)) >> 5) == (1 << 1)
    jump(b, 0x40a4, 0x121218)
    assert word(b, 0x40b0) == 0xb5000062  # cbnz x2, +12
    assert page(b, 0x40b4, 2) == page(before, 0x1e4254, 2) == 0xe03000
    jump(b, 0x40b8, 0x1e4258)
    jump(b, 0x40bc, 0x1e425c)
    assert word(b, 0x1e4258) == 0x913bd442
    # A different scene, type check, button or slot must fail the build.
    for pc in (CODE, END-1, 0x1212cc, 0x62cf8, 0x121214, 0x1e4254, 0x17d198,
               0x17e250, 0x1e458c, 0x252ae0, 0x282d14, 0x9a110c, 0xfd38b8+1352,
               0x5f648, 0xe0cf8, 0x16fee8, 0x17036c, 0x27f364, 0x94af08, 0xcef4c8):
        restored[pc] ^= 1
        try:
            check_layout(restored)
        except ValueError:
            pass
        else:
            raise AssertionError(f'Unexpected menu layout accepted at {pc:#x}')
        restored[pc] ^= 1


def verify_native(b):
    # Independent field and Cocos Menu listeners. A redeal enables the
    # former, which playback disables before user input is dispatched.
    jump(b, 0x5f740, 0x9eae8c, True)
    jump(b, 0x9a1080, 0x94249c, True)
    jump(b, 0x9a110c, 0x9eae8c, True)
    jump(b, 0x17e250, 0x26be18, True)
    jump(b, 0x287908, 0x5f78c, True)
    assert word(b, 0x5f794) == 0xf9419c00  # QbView + 824
    assert word(b, 0x5f7a0) == 0x3901e401  # listener + 121
    jump(b, 0x27ef2c, 0x1212a0, True)
    jump(b, 0x121304, 0x61ba8)
    assert word(b, 0x61c00) == 0x39101295  # Menu enabled flag + 1028
    assert word(b, 0x62368) == 0xf941d800  # AUTO + 944
    assert word(b, 0x17d0d4) == 0x10003be8  # onButtonAutoMenu
    jump(b, 0x17d114, 0xc2224, True)
    jump(b, 0xc23a4, 0x9a3044, True)
    assert word(b, 0x17d198) == 0xf9027f55  # Auto settings item + 1272
    assert struct.unpack_from('<Q', b, 0xfd38b8+1352)[0] == 0x1009a2c88
    # Replay installs its own scene-graph gesture with only a long tap.
    jump(b, 0x5f4f0, 0xe0684, True)
    jump(b, 0x5f500, 0xe0750, True)
    assert word(b, 0x5f648) == 0x91068101  # std::function at +416
    jump(b, 0x5f664, 0x630f4, True)
    assert word(b, 0xe0cf8) == 0xf940de60  # long tap callback at +416+24
    assert struct.unpack_from('<f', b, 0xcef4c8) == (0.25,)
    assert word(b, 0x55c8) == 0xf940f800  # Node::getEventDispatcher()
    jump(b, 0x5fea4, 0x2c2e80)             # same CacheManager as the quest
    jump(b, 0x27f364, 0x1212a0, True)      # onStoryWait may restore controls
    assert word(b, 0x25263c) == 0xf9001274  # director+32 owns this view
    assert word(b, 0x252784) == 0xf9000674 and word(b, 0x253b84) == 0xf9400400
    assert word(b, 0x16fee8) == 0x39542500  # MessageBox::isOpened
    jump(b, 0x17036c, 0x1d97c8, True)      # CommonWindowEx with two buttons
    jump(b, 0x1703c4, 0x9513d4, True)
    # Methods resolved directly in the replay banner code are identical
    # on the original armature and view vtables.
    for vtable in (0xf5fee8, 0xfc81d8):
        for slot, target in ((128, 0x9607a4), (200, 0x9608dc), (368, 0x960a34),
                             (528, 0x96195c), (904, 0x55c8)):
            assert struct.unpack_from('<Q', b, vtable+16+slot) == (0x100000000+target,)
    # Pause and resume. The paused update never dispatches the sequence
    # table, so it cannot record or consume a new ticket.
    jump(b, 0x61d80, 0x17de98)
    assert word(b, 0x61d64) == 0xf9401108 and word(b, 0x61dac) == 0xf9401501
    assert word(b, 0x27ec30) == 0x39026408 and word(b, 0x27ec44) == 0x3902641f
    assert word(b, 0x282d14) == 0x39426668 and word(b, 0x282d18) == 0x34000248
    jump(b, 0x282d5c, 0x282dfc)
    # The actual confirmation constructs a fresh play scene, sets the
    # director's retire flag and requests a native fade to sequence 30.
    jump(b, 0x17deb0, 0x121204, True)
    jump(b, 0x17db78, 0x1e3e98, True)
    jump(b, 0x1e457c, 0x252754, True)
    jump(b, 0x1e458c, 0x252ad4)
    assert word(b, 0x252ae0) == 0x3900b408 and word(b, 0x252f88) == 0x3940b668
    jump(b, 0x252b08, 0x282968)
    assert word(b, 0x282990) == 0xfd43e500 and word(b, 0x282994) == 0xfd003800
    assert struct.unpack_from('<II', b, page(b, 0x28298c, 8)+1992) == (3, 30)
    jump(b, 0x2829bc, 0x62658)
    jump(b, 0x2820dc, 0x252da4, True)


if __name__ == '__main__':
    raw = Path(sys.argv[1]).read_bytes()
    image = stage(raw)
    verify_blocks(previous(raw), image)
    verify_native(image)
    print('CN92 V62 scoped menu, replay gesture/dialog, native pause, input isolation and retire-to-close path passed')
