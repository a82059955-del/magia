# SPDX-License-Identifier: GPL-3.0-only
"""Keep CN92 ADV item metadata and image identities consistent across story packs."""
from struct import pack_into, unpack_from

from cn_draws60 import _branch
from cn_layout66 import check_area

# parseTurn already excludes path, base64 and isBase64Encode from parseItem.
# Unrecognised properties otherwise become blocking unit-8 commands with no
# matching StoryItemUnit handler. They never signal finishCommand.
SITE, COMPARE, NEXT = 0x1a65a4, 0x1a65c4, 0x1a664c
CODE, PATH_CODE, END = 0x2320, 0x2370, 0x25f0
PATH_SITE = 0x1a6278
# Verified against the image volume and correct appear/hide keys in the
# *same* scenarios. No guessed extensions or changes to on-disk resources.
PATHS = {
    'blackpng': 'black.png',
    'part2_chapter1/102204_pocketwatch_four': 'part2_chapter1/102204_pocketwatch_four.png',
    'part2_chapter10/103105_only_30minute': 'part2_chapter10/103105_only_30minute.jpg',
    '31216_tokoyami_kanagi_story/memoria_1815': '31216_tokoyami_kanagi_story/memoria_1815.jpg',
}
PREFIX = 'resource/scenario/img/'

REGIONS = (
    (0x1a623c, 0x1a62b0, 'd3a68193c15c44acb37eab54e01c77767a4abeb8924e6ec63d494f58c876142d'),
    (0x1a650c, 0x1a6664, '34518f38282f6b69af58b58e9771c8ae340931f1d4c65d852b131a68748d30c7'),
    (0x1ae1f8, 0x1af0b8, '04d3d931c4b7272b466208f3d9edfe259cc86f07dbf51f2b52e84540d566eb75'),
    (0x1fc580, 0x1fc5e0, '633a0dbd2871824e58316592c28784c984c0dfd8a7829eda5ab35fcd19f8e7f2'),
    (0x26de94, 0x26dfa0, '3ce590e75307529e50a61640d8b20373d68452ee7ccdac4c111a45891d1a84ad'),
)


def _adr(reg, pc, target):
    delta = target - pc
    if not 0 <= delta < 1 << 20:
        raise ValueError('Invalid ADV string offset')
    return 0x10000000 | reg | ((delta & 3) << 29) | ((delta >> 2) << 5)


def _item_paths(image):
    # parseTurn has just loaded item.path into x1. Resolve it before the
    # original std::string assignment so the preload list and all commands
    # see the same path. Only use caller-saved temporaries before the call.
    # Strings are adjacent: on exact match x9 already points to the corrected
    # path. A shorter input stops at its own terminator, never beyond it.
    pc = PATH_CODE
    resume = pc + 36 * len(PATHS)
    pos = resume + 8
    for old, new in PATHS.items():
        pair = (PREFIX + old + '\0' + PREFIX + new + '\0').encode('ascii')
        if pos + len(pair) > END:
            raise ValueError('ADV image paths exceed reserved space')
        image[pos:pos + len(pair)] = pair
        pack_into('<9I', image, pc,
                  _adr(9, pc, pos),
                  0xaa0103ea,            # mov x10, x1
                  0x3840154b,            # ldrb w11, [x10], #1
                  0x3840152c,            # ldrb w12, [x9], #1
                  0x6b0c017f,            # cmp w11, w12
                  0x54000081,            # b.ne next pair
                  0x35ffff8b,            # cbnz w11, word 2
                  0xaa0903e1,            # mov x1, x9
                  _branch(pc + 32, resume))
        pc += 36
        pos += len(pair)
    pack_into('<2I', image, resume, unpack_from('<I', image, PATH_SITE)[0],
              _branch(resume + 4, PATH_SITE + 4))
    pack_into('<I', image, PATH_SITE, _branch(PATH_SITE, PATH_CODE))


def apply_story_items(image):
    check_area(image, CODE, END, REGIONS, 'ADV item metadata')
    _item_paths(image)
    # Only inside item[]. At SITE x8 is the byte length of the current
    # std::string. Reuse the original string comparison and destructor.
    # The 1.8.9 scripts use only iPhoneXScale=1 and anchor="skip".
    # Never discard a key on length alone (action and zOrder are six bytes).
    keys = (b'anchor', b'iPhoneXScale')
    literals = CODE + 14 * 4
    pack_into('<14I', image, CODE,
              0xf100011f | (len(keys[0]) << 10),  # cmp x8, #6
              0x540000a0,                          # b.eq word 6
              0xf100011f | (len(keys[1]) << 10),  # cmp x8, #12
              0x540000a0,                          # b.eq word 8
              unpack_from('<I', image, SITE)[0],   # original cmp x8, #14
              _branch(CODE + 5 * 4, SITE + 4),
              _adr(3, CODE + 6 * 4, literals),
              _branch(CODE + 7 * 4, CODE + 9 * 4),
              _adr(3, CODE + 8 * 4, literals + len(keys[0]) + 1),
              *unpack_from('<3I', image, SITE + 8),  # string, offset, npos
              0x2a0803e4,                          # mov w4, w8
              _branch(CODE + 13 * 4, COMPARE))
    raw = b'\0'.join(keys) + b'\0'
    if literals + len(raw) > PATH_CODE:
        raise ValueError('ADV item metadata exceeds reserved space')
    image[literals:literals + len(raw)] = raw
    pack_into('<I', image, SITE, _branch(SITE, CODE))
