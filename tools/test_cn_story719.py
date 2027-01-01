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
    for index, offset in {5:0x2251c8, 6:0x225274,
                          14:0x22530c, 15:0x225374, 16:0x225644, 17:0x225728,
                          18:0x225790, 19:0x2257f4, 20:0x225850, 21:0x2258a4,
                          25:0x2259dc, 27:0x225ad0, 28:0x225b2c, 31:0x225900}.items():
        assert methods[index] == BASE+offset
    # CN92 stores both Vec2 arguments before checking the sprite type.
    # The regular v4 sprite reads them as local and quest offsets.
    for address, field in ((0x2251e0, 88), (0x22528c, 96)):
        assert unpack_from('<II', after, address) == (0xf9400034, 0xf9000014 | (field//8 << 10))
    assert unpack_from('<II', after, 0x95347c) == (0x91066000, 0xd65f03c0)  # Director::getWinSize
    # Both nested voice variants dispatch through the actor's slot 27.
    for site_ in (0xb07e0, 0xb0a84):
        assert unpack_from('<I', after, site_-8)[0] == 0x91002001  # x1 = &cue
        assert unpack_from('<I', after, site_)[0] == 0xf9400108 | (27 << 10)
    # Verify the original LAppModel calls refer to the same SoundManager
    # singleton and entry points as the regular Sprite's voice callbacks.
    for offset, target, link in ((0x12f718,0x151bd0,True),(0x12f74c,0x151d50,False)):
        page, _, load = unpack_from('<III', after, offset)
        assert page & 0x9f00001f == 0x90000008 and load & 0xffc003ff == 0xf9400100
        pages = ((page >> 29) & 3) | (((page >> 5) & 0x7ffff) << 2)
        assert (offset & ~4095) + pages * 4096 + ((load >> 10) & 4095)*8 == 0x11f9570
        # Same small/long libc++ string conversion into x1 in both methods.
        assert unpack_from('<4I', after, offset+12) == (0x39c05c28,0xf9400029,0x7100011f,0x9a81b121)
        call = offset+28
        assert unpack_from('<I', after, call)[0] == story._branch(call, target, link)
    # StoryCharaUnit already dispatches voiceStop and voiceFullStop by cue.
    # Neither path should be replaced by a global stop on actor destruction.
    for call in (0xb0ca4, 0xb0e28):
        assert unpack_from('<I', after, call)[0] == story._branch(call, 0x151d50, True)
    assert unpack_from('<I', after, 0x151c90)[0] == 0x52800121  # play, command 9
    assert unpack_from('<I', after, 0x151e10)[0] == 0x52800161  # named stop, command 11
    for offset in (code, site, 0xf9a0b8, story.SPRITE, 0x93f59c, 0xb07e0, 0x12f718, 0x151bd0):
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
