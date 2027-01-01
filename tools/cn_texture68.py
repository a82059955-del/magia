# SPDX-License-Identifier: GPL-3.0-only
"""Extend CN92 SPFX packages without changing the model or binder bit fields."""
from struct import pack_into

from cn_draws60 import _branch
from cn_layout66 import check_area

START, END = 0x2260, 0x22f0
REGIONS = (
    # Package ctor, destruction and size pass. The latter already calculates
    # the full TexC * 8 and TexC * 40 allocations before loading.
    (0x48b6e4, 0x48c018, '0a1534a831b8c1e9ef5d70eb52da5dff6a482771d5d39b6ea723acde18d606fc'),
    (0x48d028, 0x48eae8, '1508095f884012645d81cf5007fabe9f223539ff4793197bbf13d94195f6dcd9'),
    (0x490bf8, 0x490f20, 'fd083b8fa96a869175de76d82069ebee0b876b42c66d29c2741854693db54673'),
    (0x499868, 0x4998bc, '50c988d52a7d9351521c0ad0f39fa232ccc969ed31d2bc2d8c60173dde28e508'),
    # Color, distortion, palette, normal, reflection. All five return a signed
    # byte for static and animated textures. Check their dispatch to IPackage.
    (0x47e300, 0x47fe40, 'b2c3855591c762fe21b7856da09e4a6062cf20ef7e3f6f75b9ec95168a8eac1c'),
    (0x494bbc, 0x4954dc, '1f2d634880f8873b39992ad718ebb9ff757f5360a22c7a50f3b7668965a3ec60'),
    (0xfba0d0, 0xfba148, 'ae571e0fefaad58f63a431155156035d6eff7d19f5372d8b8a0f91c9eaf8c323'),
)


def apply(image):
    check_area(image, START, END, REGIONS, 'SPFX texture capacity')

    def put(pc, *words):
        pack_into(f'<{len(words)}I', image, pc, *words)

    # Package +64 bits 0..5 subobjects, 6..12 textures, 13..19 models,
    # 20..26 binders. Put only TexC[7] in spare bit 27. w10 is overwritten
    # immediately after the store. w16 is a live parser tag in this block.
    put(0x48da5c, _branch(0x48da5c, START))
    put(START, 0x331a1909,  # bfi w9,w8,#6,#7
        0x53071d0a,         # ubfx w10,w8,#7,#1
        0x33050149,         # bfi w9,w10,#27,#1
        _branch(START+12, 0x48da60))
    put(0x48da64, 0x531d1d0a)  # ubfiz w10,w8,#3,#8 (texture pointers)
    put(0x48d250, 0x12001d08)  # and w8,w8,#255 (label records)

    # Release test, release loop, SetLabelTexture, GetLabelTextureEnable and
    # GetTextureCount. Input w8 must survive both destructor count reads.
    reads = ((0x48b864, 9), (0x48b89c, 10), (0x490e38, 22),
             (0x490eb4, 8), (0x49986c, 0))
    for i, (site, dst) in enumerate(reads, 1):
        pc = START + 16*i
        put(site, _branch(site, pc))
        put(pc, 0x531b6d10,      # ubfx w16,w8,#27,#1
            0x53063100 | dst,    # ubfx dst,w8,#6,#7
            0x2a101c00 | dst << 5 | dst,  # orr dst,dst,w16,lsl #7
            _branch(pc+12, site+4))

    # Both native copy textures (-2 and -3) are handled before this point.
    # Unpack only sign-extended bytes, then check the full count before the
    # engine indexes either array. -1 becomes 255 and cannot pass the check.
    # In ordinary packages every negative List value remains out of range.
    pc = START + 96
    put(0x490db4, _branch(0x490db4, pc))
    put(pc, 0xb9404008,  # ldr w8,[x0,#64]
        0x531b6d09,      # ubfx w9,w8,#27,#1
        0x53063108,      # ubfx w8,w8,#6,#7
        0x2a091d08,      # orr w8,w8,w9,lsl #7
        0x3102003f,      # cmn w1,#128
        0x12001c29,      # and w9,w1,#255
        0x1a812121,      # csel w1,w9,w1,hs
        0x6b08003f,      # cmp w1,w8
        0x54000043,      # b.lo +8
        _branch(pc+36, 0x490dfc),  # return nil
        _branch(pc+40, 0x490dc4))  # native label and texture lookup
