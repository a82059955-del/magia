"""python3 tools/test_cn_mirror_layout60.py <CN92 executable>

Validate the CN92 arm64 call sites and field offsets against the image that
will be packaged. Does not run arm64 instructions or modify the source file.
"""
from hashlib import sha256
from pathlib import Path
import re
import struct
import sys

from cn_battle_v62 import stage


BASE = 0x100000000
SCENE = 0x1166de8
STEPS = {
    6: 0x27ee6c, 9: 0x27f340, 13: 0x2800b4, 14: 0x2801e4, 15: 0x2802bc, 17: 0x2804e4, 20: 0x280864,
    22: 0x280be0, 24: 0x281070, 27: 0x2812cc, 30: 0x2820d0, 31: 0x2820ec,
}
# In addition to the regions checked by the build, cover the four ticket
# constructors, getter bodies, PvP planning, dispatch and command controller.
REGIONS = (
    (0xa9b18, 0xa9bd8, '679a0aacbc93f56a3f8285cc4f2d29e6648456cc416d3c398c9a9ccd5d53016f'),
    (0xd39fc, 0xd3ba0, '79b805aea91ab54a79e80dffac2ff934dcb655a6ad22dd24ccd5731f495ec141'),
    (0x28a7c0, 0x28a840, 'b5c9a261123dc2959ded19f764f9a128d1e6672ed21a43f33f0a1040b3a02b6e'),
    (0x683c, 0x69e0, '86114921d76f0dbec6c1307b1f4946c76810adb99148b87baa8cb22ec213404d'),
    (0x13e98, 0x14068, '30b24e559603913fe69284b530d8b0d8595e166c9f1382ef8bf5c0605351ca81'),
    (0x239f0, 0x23adc, 'deb2374ba8de265a0e8ffd51f5874ddab11731404ca19e70739497e84d5f09a9'),
    (0x23d0c, 0x23d9c, 'd8531c805aa321e3b76a2357ed04336a5eec6d96acfb336537fa0780843a9de4'),
    (0x532cc, 0x533ac, '8b0fef80ebb520f8582cd44344481f50a86d5791b61a717b0fd9f9e131124500'),
    (0x71c4c, 0x71cf8, 'cf2cfa09ffe7cd813aa180d0d3d989043d8e7cfc72fb43951923a2870917ec37'),
    (0xa7044, 0xa70a8, '5af4ef6b01f6c5ef0cef1f7dd7d0ce3e8ad46640a8290460966f3d543fe5f60f'),
    (0xbc908, 0xbcbb0, '1a443d48c360be93b62912eeb5e96e69f9f9bb848d9ae64650646ce335dab1ff'),
    (0xf750c, 0xf9060, 'a13a60e4f219b3c4ea692fee78d44d285fbf221621a70429961ffe2eeadc1cf2'),
    (0x1225a8, 0x122b0c, '8a4a3e54932042ff06be4a5b29dae3a830bc2ab56f2aa12f7339c643697db79b'),
    (0x268e24, 0x268ecc, '177bd2ae5ff1b300f91364a4de0879512a7626e724f7e596f520654261eb9540'),
    (0x282d60, 0x282e18, '6b93eb3fe656f106acb3c418b84ff03e19640e5755ba35bab5209481e5901421'),
    (0x28760c, 0x28a624, 'ad0c44f1bb2fc62554a92619abb11c3b838956df0dcb7ac195f14b372fc94f83'),
    (0xfa49f8, 0xfa4a90, 'a08ed90eb87ed03dbc96744c82b9df8786396142ee17f81efb51952633df41ca'),
)


def word(b, pc):
    return struct.unpack_from('<I', b, pc)[0]


def check_dispatch(b):
    # The only sequence table written by the adapter must reside in __DATA.
    p = 32
    for _ in range(word(b, 16)):
        cmd, size = struct.unpack_from('<II', b, p)
        if cmd == 25 and b[p+8:p+15] == b'__DATA\0':
            va, length, offset, file_size, _, protection = struct.unpack_from('<4Q2I', b, p+24)
            assert va == BASE + offset and protection == 3
            assert offset <= SCENE and SCENE + 32*16 <= offset + min(length, file_size)
            break
        p += size
    else:
        raise AssertionError('No CN92 data segment')
    header = (Path(__file__).resolve().parents[1] / 'original/cn-offline/MagiaMirror60.hpp').read_text()
    compact = re.sub(r'\s+', '', header)
    assert f'sequenceTable={SCENE:#x}' in compact
    rows = re.findall(r'\{(\d+),(0x[\da-f]+),step<(\d+),(0x[\da-f]+)>\}', compact)
    assert len(rows) == len(STEPS)
    assert {int(n): int(pc, 16) for n, pc, _, _ in rows} == STEPS
    assert all(n == step and pc == target for n, pc, step, target in rows)
    for n, pc in STEPS.items():
        assert struct.unpack_from('<QQ', b, SCENE + n*16) == (BASE + pc, 0)
    # Skill preview, dealing and return. UI sequences 7 and 14 use virtual
    # dispatch, unlike their scene counterparts.
    for n, pc in {2: 0x287774, 3: 0x2877c0, 4: 0x287850, 5: 0x287880, 6: 0x2878bc,
                  8: 0x2878e4, 11: 0x287eb0, 18: 0x28858c}.items():
        assert struct.unpack_from('<QQ', b, 0x1167058 + n*16) == (BASE + pc, 0)
    for n, offset, pc in [(7, 24, 0x2888c4), (14, 64, 0x28a5c8)]:
        assert struct.unpack_from('<QQ', b, 0x1167058 + n*16) == (offset, 1)
        assert struct.unpack_from('<Q', b, 0xfa49f8 + 16 + offset)[0] == BASE + pc
    assert word(b, 0x287940) == word(b, 0x2886bc) == 0x52800168  # mov w8, #11
    assert word(b, 0x2894d0) == 0x52800248  # mov w8, #18 after cast
    assert word(b, 0x28a87c) == 0x52800108  # mov w8, #8 after redraw
    assert word(b, 0x28a600) == 0x52800034  # mov w20, #1
    assert word(b, 0x28a610) == 0xb9007274  # str w20, [x19, #112]
    assert word(b, 0x288890) == 0x7100051f  # cmp w8, #1
    assert struct.unpack_from('<Q', b, 0xf6f158 + 16 + 24)[0] == BASE + 0xf750c  # PvP setOrder


def check_fields(b):
    def load(pc, offset, width=8, rn=0, rt=0):
        op = 0xf9400000 if width == 8 else 0xb9400000
        assert offset % width == 0
        assert word(b, pc) == op | (offset // width << 10) | (rn << 5) | rt, hex(pc)

    # Scene and UI controllers, camp lock, camp member and ticket lists.
    load(0x282d68, 112, 4, 19, 8)
    load(0x288838, 112, 4, 0, 8)
    load(0x2801f8, 104)
    load(0x2802e8, 96, rn=19)
    load(0x2802d0, 136)
    load(0x2800d8, 72, rn=19)
    load(0x282698, 64, rn=19)
    load(0x2b82cc, 80)
    assert word(b, 0x2b82d0) == 0x17f5395b  # tail call entryAll at 0x683c
    assert word(b, 0x13ea8) == 0xf9015c01  # setup writes the camp used by reOpen
    load(0x13f8c, 696, rn=19)
    load(0x1223ac, 48)
    load(0x1223b4, 56)
    load(0x122964, 504)
    assert word(b, 0x189b4) == 0xf9006401  # str x1, [x0, #200]
    assert word(b, 0xa7054) == 0x91008015  # list sentinel at camp+32
    load(0xa7058, 40, rt=20)
    load(0xa7068, 16, rn=20)
    load(0xa7080, 8, rn=20, rt=20)
    load(0x189d4, 236, 4)  # QbCamp::getChargeCount
    load(0xa99ec, 208)     # QbCamp::resetDiscPool
    load(0xd4760, 8, 4)    # QbDiscBase::getDiscType
    load(0xd4768, 16)      # QbDiscBase::getDiscUnit
    load(0x175818, 32, rt=8)
    load(0x175828, 24, rt=8)
    load(0x175840, 8, rn=8, rt=8)
    load(0x175854, 16, rn=8)
    # Ticket type, actor, target, Connect, art, disc type, owner, index.
    for pc, k, width in [(0x23d0c, 8, 4), (0x23d24, 24, 8), (0x23d2c, 32, 8),
                         (0x23d3c, 40, 8), (0x23d84, 72, 4), (0x23d8c, 80, 8),
                         (0x23d94, 88, 4)]:
        load(pc, k, width)
    load(0x23d5c, 56, rt=10)
    load(0x146534, 8, 4)
    load(0xbc908, 20, 4)
    # HP, MP, CP, turn, Auto button and all three PvP decision preferences.
    for pc, k in [(0xbca2c, 152), (0xbcaf8, 200), (0xbcb80, 232), (0x1225c0, 328),
                  (0x12298c, 520), (0x1229d0, 536), (0x122a58, 568), (0x122a9c, 584)]:
        load(pc, k, 4, 0, 8)
        load(pc+20, k+8, 8, 19, 8)


def check_calls(b):
    for pc, dest in {
        0x28a7f0: 0xa9b70, 0xd37a4: 0xd39fc, 0xd3d60: 0xd39fc,
        0x2801fc: 0x288828, 0x28027c: 0x28888c, 0x2802a4: 0x282640,
        0x280234: 0x2827ec, 0x2810c0: 0x22d8d4, 0x2810cc: 0x282640,
        0x282678: 0x122380, 0x2826a4: 0xa8cf8, 0x2826b0: 0x175df8,
        0x28269c: 0x2b82cc, 0x288914: 0x2b7c6c, 0x2b7c9c: 0x13e98,
        0x13eac: 0x13ecc, 0x14564: 0x13ecc, 0x16e820: 0x28a840, 0x28a878: 0x2b7cf4,
        0x2893c8: 0x282868, 0x282890: 0x17501c, 0x2828c8: 0x174e58,
        0x280378: 0x1750c8, 0x28a020: 0x174c88, 0x28a07c: 0x174bd0,
        0x174c28: 0x71c4c, 0x174d04: 0x23adc, 0x174d60: 0x532cc, 0x174ec0: 0x268e24,
        0xf76e4: 0x12152c, 0xf8004: 0x1215f0, 0x280d94: 0x121584,
        0x280544: 0x175a54, 0x2820dc: 0x252da4,
    }.items():
        insn = word(b, pc)
        assert insn >> 26 == 0x25, hex(pc)
        assert pc + 4*((insn & 0x1ffffff) - (insn & 0x2000000)) == dest, hex(pc)


if __name__ == '__main__':
    image = stage(Path(sys.argv[1]).read_bytes())
    for start, end, digest in REGIONS:
        assert sha256(image[start:end]).hexdigest() == digest, hex(start)
    check_dispatch(image)
    check_fields(image)
    check_calls(image)
    print('CN92 V60 scene/UI dispatch, ticket ABI, actor state and player Auto decisions passed')
