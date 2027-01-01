# SPDX-License-Identifier: GPL-3.0-only
"""Check CN92 story sprite integration without an iPhone. Pass MagiaCN.patched9."""
import json
from pathlib import Path
from struct import unpack_from
import sys

import cn_story719 as story
from cn_draws60 import BASE


def check(path):
    before = story.previous(path.read_bytes())
    after = bytearray(before)
    story.apply(after)
    site, code, end = story.SITE, story.CODE, story.END
    # The branch for a native model and the existing actor/voice code are
    # byte-identical. The provider is optional even in the new executable.
    assert after[:code] == before[:code] and after[end:site] == before[end:site]
    assert after[site+4:] == before[site+4:]
    assert unpack_from('<I', after, site)[0] == 0x97f7760a
    page, load, empty, owner, jump, original = unpack_from('<6I', after, code)
    assert page & 0x9f00001f == 0x90000010 and load & 0xffc003ff == 0xf9400210
    pages = ((page >> 29) & 3) | (((page >> 5) & 0x7ffff) << 2)
    assert (code & ~4095) + pages * 4096 + ((load >> 10) & 4095)*8 == story.SLOT
    assert (empty, owner, jump) == (0xb4000070, 0xaa1303e1, 0xd61f0200)
    assert original & 0xfc000000 == 0x14000000
    assert code + 20 + (original & 0x03ffffff)*4 == story.SPRITE
    methods = unpack_from('<34Q', after, 0xf9a0b8)
    for index, offset in {14:0x22530c, 15:0x225374, 16:0x225644, 17:0x225728,
                          18:0x225790, 19:0x2257f4, 20:0x225850,
                          25:0x2259dc, 31:0x225900}.items():
        assert methods[index] == BASE+offset
    for offset in (code, site, 0xf9a0b8, story.SPRITE, 0x93f59c):
        before[offset] ^= 1
        try:
            story.apply(before)
        except ValueError:
            pass
        else:
            raise AssertionError('Unrecognized layout accepted')
        before[offset] ^= 1
    root = Path(story.__file__).resolve().parents[1]
    for line, source in zip(story.header(), ['original/cn-offline/MagiaStoryModel719.js', 'Vendor/core.js']):
        literal = line.split(' = ', 1)[1].rstrip(';\n').replace(r'\?', '?')
        assert json.loads(literal) == (root / source).read_text('utf8')
    print('CN92 model provider, fallback, native method layout and JS sources passed')


if __name__ == '__main__':
    check(Path(sys.argv[1]))
