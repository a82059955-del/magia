# SPDX-License-Identifier: GPL-3.0-only
"""Keep CN92's ADV body and its compact voice captions independent."""
from hashlib import sha256
from struct import pack_into


MESSAGE_AREA = (0x12a2a4, 0x12a89c)  # StoryMessageUnit::createMessageArea
ORIGINAL_SHA = '205cd5a32ad13ce9dae5e3c8e3aef389834bedebf81af3e02d9d2f0c69daf35e'
STAGED_SHA = '4ae293f61df5622fd2fc7ec530776d559cca9176317c620c37633a9515f18783'
TEXT_HOME = (0xb2784, 0xb305c)  # StoryCharaUnit::onTextHome
HOME_SHA = 'da0a2922cbbdfbaee838051826f3224742035a87c262b2fd3d8f7f099b7bf66b'
STAGED_HOME_SHA = '1f6596efe8d56bd586211226b2ebefd8d188f832b9f8ce996f388cc467a5bcf9'


def apply_story_text(image):
    start, end = MESSAGE_AREA
    if sha256(image[start:end]).hexdigest() != ORIGINAL_SHA:
        raise ValueError('Unexpected CN92 StoryMessageUnit::createMessageArea')
    if sha256(image[slice(*TEXT_HOME)]).hexdigest() != HOME_SHA:
        raise ValueError('Unexpected CN92 StoryCharaUnit::onTextHome')

    # Only the first Label is the body. Use the JP upper-left anchor and
    # TOP alignment, keeping the CN textStart positions (including type 6).
    # Build Vec2(0,1) locally to avoid modifying the shared (0,.9) constant.
    pack_into('<II', image, 0x12a490, 0xd2e7f008, 0x9e670100)  # mov x8,1.0f<<32 / fmov d0,x8
    pack_into('<I', image, 0x12a4b8, 0x52800002)              # mov w2,0

    # At that anchor the CN frames have 99+ units below the first origin.
    # TTDaYuanGB3 at size 26 needs 26+6. Three rows fit at 32, with row 3
    # within one unit of its CN position. Retain the 114 box. Allow 4 extra
    # units for the closing punctuation in 310212-2 without changing its @.
    pack_into('<I', image, 0x12a4c0, 0x52a84008)              # mov w8,0x42000000 (32.0f)
    pack_into('<I', image, 0x12a4e4, 0x52a87c68)              # mov w8,0x43e30000 (454.0f)

    # Only onTextHome's call to initLabelCenterWidthOutline. Color4B is
    # four bytes. Pass the same colors in w27 (later x7) and [sp+8]. Use
    # the spare instructions for 2 + (font != 16). The caller reloads s0
    # from s8 before the call. No global change to Label::enableOutline.
    pack_into('<6I', image, 0xb2c08,
              0x2a0803fb, 0xb9000be9,  # mov w27,w8 / str w9,[sp,#8]
              0x1e261000, 0x1e202100,  # fmov s0,16.0 / fcmp s8,s0
              0x1a9f07e8, 0x11000908)  # cset w8,ne / add w8,w8,2
