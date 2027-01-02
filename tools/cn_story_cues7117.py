# SPDX-License-Identifier: GPL-3.0-only
"""Translate newer ADV members and schedule their native CN92 commands."""
from struct import pack, pack_into, unpack_from

from cn_draws60 import _branch
from cn_layout66 import check_area
from cn_story_items7116 import _adr

# StoryDataParseJson::parseTurn, its chara member loop, and parseChara.
# Each site is the mov x0,key just before strlen. All three functions have
# saved LR and keep the member and key in nonvolatile registers.
TURN, FILTER, ACTOR, NEXT = 0x19beac, 0x1a5e4c, 0x1aab38, 0x1a6098
GROUP, SIMPLE, PARSE = 0x199358, 0x19a774, 0x19be60
CODE, STOPS, END, STOP_SLOT = 0x2f00, 0x3400, 0x3440, 0x1203068
REGIONS = (
    (0x1990c0, 0x19b838, '90869f76fbc8c93d882bc5a5ec18b68916482aab2a978ec275767e9d438122ce'),
    (0x19be60, 0x1a623c, 'd9d0a8e2dfe3b567a19816d69d8b34df89fced87500912dadebeb29abd8a92e9'),
    (0x1aaadc, 0x1ad39c, 'd6f361e956da444fc28ac1f16eed2f59cf13870fbe7808c48d3fc0b8dfdfe795'),
    (0xabea0, 0xacf84, 'b596be4fe2f84472e128b63bebe4f17b75497be7ae7e7164c08878f7f256c4ab'),
    (0xb0940, 0xb0be4, '814da241d66387dba7826bcb266393e01e50ce1f9f019beebfc1c99e4fc41f34'),
    (0x2f5ea4, 0x2f5ff8, 'b2b2ec4cefaaa0b028e6b8f1c7012444fdde692896e9e14fdb431c42f4bf7b2d'),
    (0x2f5ff8, 0x2f60f4, 'd288de39ab0e4545f04bd29ad839732c8e66403ac6508525481d100afc70f97d'),
    (0x2739b0, 0x273a64, '9e392ace4997e0783d1cd7a6574c3f7c0af641a144b96baa4e98633d68455c98'),
    (0xb4b60, 0xb5100, '7df145e2faae283d83073a19d9626e6f5f2e737d89ff2e3c549070bd321b5e58'),
    (0x26de94, 0x26dfa0, '3ce590e75307529e50a61640d8b20373d68452ee7ccdac4c111a45891d1a84ad'),
)

# RapidJSON value flag bit positions, as tested by the original handlers.
STRING, INTEGER, NUMBER = 10, 5, 4
TURN_KEYS = {
    'voiceFullAuto': ('voiceFull', STRING),
    **{base + 'Av' + side: (base + side, STRING)
       for base in ('name', 'text') for side in ('Left', 'Right', 'Center')},
    'textAvClear': ('textClear', INTEGER),
    'Fnarration': ('narration', STRING),
    'nameFnarration': ('nameNarration', STRING),
    'progressFnarration': ('progressNarration', STRING),
    'FnarrationEffect': ('narrationEffect', STRING),
    **{'Fnarration' + suffix: ('narration' + suffix, NUMBER)
       for suffix in ('FontSize', 'LineSpace', 'LineMargin', 'CoverOpacity')},
}
ACTOR_KEYS = {'voiceFullAuto': ('voiceFull', STRING), 'slideOut': ('effect', 0)}
# Unlike unrecognised top-level properties, unsupported chara members are
# ALWAYS emitted as blocking unit-9 commands (1ad300). There is no registered
# chara callback for these keys. Keep the sibling pos, motion, lipSynch etc.
# This never filters item.action, armature zOrder, or embedded text commands.
ACTOR_HINTS = ('zOrder', 'slideIn', 'dollLipSynch', 'action', 'freeze')


def _inline(text):
    # Read-only short string in CN92's 24-byte RapidJSON value format.
    return text.ljust(21, b'\0') + bytes([21 - len(text)]) + pack('<H', 0x1c05)


def apply_story_cues(image):
    check_area(image, CODE, END, REGIONS, 'ADV cue dispatch')
    # Leaf function. x0 = original C string, x9 = exact-match table,
    # w15 = value flags. A mismatch returns x0 unchanged. Read through
    # the first differing byte or trailing NUL, never past either string.
    finder = (
        0x3840152c, 0x3400020c,          # next: ldrb w12,[x9],1 / cbz w12,done
        0x39400130, 0x9100052a,          # w16 = type bit / x10 = key in table
        0xaa0003eb,                      # x11 = input
        0x3840154d, 0x3840156e,          # compare: read bytes and advance
        0x6b0e01bf, 0x540000e1,          # cmp w13,w14 / b.ne advance
        0x35ffff8d,                      # cbnz w13,compare
        0x34000070, 0x1ad025f0,          # cbz w16,found / lsr w16,w15,w16
        0x360000b0,                      # tbz w16,0,done
        0xaa0a03e0, 0xd65f03c0,          # found: return pointer following key
        0x8b0c0129, 0x17fffff0,          # advance: add x9,x9,x12 / b next
        0xd65f03c0,                      # done: ret
    )
    pack_into('<18I', image, CODE, *finder)
    pos = CODE + 0x100
    for site, pc, entries in (
        (TURN, CODE + 0x50, TURN_KEYS),
        (FILTER, CODE + 0x70, {name: ('', 0) for name in ACTOR_HINTS}),
        (ACTOR, CODE + 0x90, ACTOR_KEYS),
    ):
        table = pos
        for key, (name, bit) in entries.items():
            prefix = bytes([bit]) + key.encode('ascii') + b'\0'
            if key == 'slideOut':
                exit_name = pos + 1 + len(prefix)
            row = prefix + name.encode('ascii') + b'\0'
            pack_into('<B%ds' % len(row), image, pos, len(row), row)
            pos += len(row) + 1
        image[pos] = 0
        pos += 1
        words = [unpack_from('<I', image, site)[0], _adr(9, pc + 4, table),
                 0x79405ecf if site == ACTOR else 0x79405f6f,  # [member,46]
                 _branch(pc + 12, CODE, True)]
        if site == TURN:
            words.append(0xaa0003f5)    # mov x21,x0
        elif site == FILTER:
            # The temporary std::string hasn't been constructed yet. On
            # metadata go directly to ++member, not through its destructor.
            words += [0xeb16001f, 0x54000040, _branch(pc + 24, NEXT)]
        else:
            # No slideOut handler exists. Use CN's own exit effect only
            # for this exact object key. Its id, speaker and other commands
            # are still chosen by the original actor loop. Leave the input
            # object immutable and keep ordinary effect values untouched.
            pos = (pos + 7) & ~7
            pack_into('<48s', image, pos, _inline(b'effect') + _inline(b'fadeout'))
            words += [_adr(8, pc + 16, exit_name), 0xeb08001f, 0x540000c1,
                      0x71000dff, 0x54000060, 0xaa1303e0, 0x14000002,
                      _adr(22, pc + 44, pos),
                      0xaa0003f3]       # mov x19,x0
            pos += 48
        words.append(_branch(pc + 4 * len(words), site + 4))
        pack_into('<%dI' % len(words), image, pc, *words)
        pack_into('<I', image, site, _branch(site, pc))
    if pos > STOPS:
        raise ValueError('CN92 ADV cue table overflow')

    # Android arm64 parseGroupData (c744e0) and parseSimpleData (c75634)
    # carry the preceding turn's auto cues to parseTurn (c868d8). It emits
    # named voiceFullStop commands after parsing the first member. CN92
    # has the same immutable array but no pending list. Pass the previous
    # object as x3 only on that first call, preserving x0..x2 and the
    # caller's LR. All other calls still go straight to CN92 parseTurn.
    pages = (STOP_SLOT >> 12) - (STOPS >> 12)
    pack_into('<16I', image, STOPS,
              0xaa1603e3, 0x14000002,   # group: x3 = group member (x22)
              0xf85703a3,               # simple: x3 = [fp-0x90]
              0xb4000197,               # cbz x23 (turn index), original
              0x90000010 | (pages & 3) << 29 | (pages >> 2) << 5,
              0xf9400210 | ((STOP_SLOT & 4095) // 8) << 10,
              0xb4000130,               # cbz x16 (callback), original
              0xf9401063, 0x52800304,   # x3 = array.data; w4 = sizeof(Value)
              0x9b040ee3, 0xf9400464,   # x3 = &array[index]; x4 = first member
              0xeb01009f, 0x54000061,   # cmp x4,x1; b.ne original
              0xd1006063, 0xd61f0200,   # x3 -= sizeof(Value); br x16
              _branch(STOPS+60, PARSE))
    for site, target in ((GROUP, STOPS), (SIMPLE, STOPS+8)):
        pack_into('<I', image, site, _branch(site, target, True))
