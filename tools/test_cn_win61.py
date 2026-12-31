"""python3 tools/test_cn_win61.py <original CN92 executable>"""
from pathlib import Path
import struct
import sys

from cn_battle_v60 import stage as previous
from cn_battle_v61 import stage


BASE = 0x100000000
SCENE = 0x1166de8


def word(b, pc):
    return struct.unpack_from('<I', b, pc)[0]


def instructions(b, pc, *expected):
    assert struct.unpack_from(f'<{len(expected)}I', b, pc) == expected, hex(pc)


def branch(b, pc, dest, link=True):
    op = word(b, pc)
    assert op >> 26 == (0x25 if link else 5), hex(pc)
    assert pc + 4 * ((op & 0x1ffffff) - (op & 0x2000000)) == dest, hex(pc)


def address(b, pc, load=False):
    # Positive ADRP followed by ADD or LDR d0 in the CN92 win routines.
    page, op = struct.unpack_from('<II', b, pc)
    assert page & 0x9f000000 == 0x90000000 and not page & 0x800000
    assert page & 31 == (op >> 5 & 31)
    assert op & 0xffc00000 == (0xfd400000 if load else 0x91000000)
    pages = ((page >> 5 & 0x7ffff) << 2) | (page >> 29 & 3)
    return (pc & ~4095) + (pages << 12) + (op >> 10 & 4095) * (8 if load else 1)


def check_image(b):
    # Check the actual named methods and overloads independently of the
    # layout guard. Apple arm64 selectors here occupy two adjacent words.
    names = {
        SCENE: b'__ZN15QbScenePlayGame15fnSequenceTableE',
        0x27ec58: b'__ZN15QbScenePlayGame7onSleepEv',
        0x27ec60: b'__ZN15QbScenePlayGame6onWaitEv',
        0x28132c: b'__ZN15QbScenePlayGame10onWinCutinEv',
        0x282070: b'__ZN15QbScenePlayGame13onWinWaitStayEv',
        0x2820d0: b'__ZN15QbScenePlayGame7onCloseEv',
        0x253bb4: b'__ZNK10QbDirector8getIsTapEv',
        0x5f78c: b'__ZN6QbView15setEnabledTouchEb',
        0x62f94: b'__ZN6QbView14onPlayWinVoiceEf',
        0x93eb88: b'__ZN7cocos2d9Scheduler10unscheduleEMNS_3RefEFvfEPS1_',
        0x15d028: b'__ZN9QbUtility9stopVoiceEv',
        0x9a82d4: (b'__ZN10cocostudio17ArmatureAnimation13movementEventEPNS_8ArmatureE'
                   b'NS_17MovementEventTypeERKNSt3__112basic_stringIcNS4_11char_traitsIcEENS4_9allocatorIcEEEE'),
        0xfc81d8: b'__ZTVN10cocostudio8ArmatureE',
        0xfd5130: b'__ZTVN10cocostudio17ArmatureAnimationE',
    }
    p = 32
    writable = False
    for _ in range(word(b, 16)):
        command, length = struct.unpack_from('<II', b, p)
        if command == 25 and b[p+8:p+15] == b'__DATA\0':
            va, size, offset, n, _, prot = struct.unpack_from('<4Q2I', b, p+24)
            writable = (va == BASE + offset and prot == 3 and
                        offset <= SCENE and SCENE + 31*16 <= offset + min(size, n))
        if command == 2:  # LC_SYMTAB
            symbols, count, strings, _ = struct.unpack_from('<4I', b, p+8)
            for i in range(symbols, symbols + 16*count, 16):
                index, value = struct.unpack_from('<I4xQ', b, i)
                pc = value - BASE
                if pc in names and b.startswith(names[pc] + b'\0', strings + index):
                    del names[pc]
        p += length
    assert writable and not names, names


def check_flow(b):
    for seq, pc in {1: 0x27ec58, 2: 0x27ec60, 27: 0x2812cc, 28: 0x28132c,
                    29: 0x282070, 30: 0x2820d0}.items():
        assert struct.unpack_from('<QQ', b, SCENE + 16*seq) == (BASE + pc, 0)
    # 27 schedules a one-second wait for 28 without tap. 28 then parks
    # in sleep (1) until the movement callback switches to wait (2) -> 29.
    assert struct.unpack_from('<II', b, address(b, 0x281300, True)) == (2, 28)
    instructions(b, 0x281308, 0xfd003a60, 0x3901f27f, 0xb9007a7f, 0x52a7f008, 0xb9008268)
    instructions(b, 0x281d78, 0x52800028, 0xb9007268)
    instructions(b, 0x27ec58, 0x52800000, 0xd65f03c0)
    instructions(b, 0x282f30, 0xb9400048, 0x7100051f)  # COMPLETE == 1
    instructions(b, 0x282f40, 0xa940d015)  # closure: scene+8, animation+16
    assert struct.unpack_from('<II', b, address(b, 0x282fac, True)) == (2, 29)
    instructions(b, 0x282fb4, 0xfd003aa0, 0x52800028, 0x3901f2a8, 0xb9007abf, 0x52a80808, 0xb90082a8)
    instructions(b, 0x282fd0, 0xf9000fff)  # detach the completed callback
    branch(b, 0x2814b8, 0x9a8398)
    branch(b, 0x282fdc, 0x9a8398)
    branch(b, 0x282084, 0x1211b8)  # prologue still has its own fade
    instructions(b, 0x2820b8, 0x528003c8, 0xb9007268)
    branch(b, 0x2820dc, 0x252da4)
    for pc, name in [(0x2813fc, b'battle_clear_in'), (0x281404, b'battle_a_win_in'),
                     (0x282f4c, b'battle_clear_stay'), (0x282f54, b'battle_a_win_stay')]:
        assert b.startswith(name + b'\0', address(b, pc)), hex(pc)


def check_animation(b):
    # Resolve the same child, animation and closure vtables the game uses.
    for vptr, slot, pc in [(0xf5fef8, 1656, 0x63010), (0xfc81e8, 1408, 0x94c15c),
                           (0xfd5140, 216, 0x9a7660), (0xfa3e70, 48, 0x282f0c)]:
        assert struct.unpack_from('<Q', b, vptr + slot)[0] == BASE + pc
    assert address(b, 0x94b0ec) == 0xfc81e8
    assert address(b, 0x9a713c) == 0xfd5140
    assert address(b, 0x2814a0) == 0xfa3e70
    instructions(b, 0x63010, 0xf9418400)   # view + 776 -> high UI layer
    instructions(b, 0x960a1c, 0xa957a009)  # layer + 376 / 384 -> children
    instructions(b, 0x94c15c, 0xf9419800)  # armature + 816 -> animation
    instructions(b, 0x9a8398, 0x9105e000)  # movement callback at +376
    instructions(b, 0x9a80a4, 0xf940ca68)  # callable instance at +400
    instructions(b, 0x9a81e8, 0xf9403a61, 0x9101e263, 0xaa1303e0, 0x52800022)
    branch(b, 0x9a81f8, 0x9a82d4)  # animation, armature, 1, &movementID
    branch(b, 0x9a835c, 0x9a998c)  # enqueue, no synchronous scene change
    branch(b, 0x9a80bc, 0x9a8144)  # update dispatches the queued event


def check_input_and_voice(b):
    branch(b, 0x635dc, 0x2528b0)
    branch(b, 0x282d10, 0x2529cc)
    branch(b, 0x282e00, 0x252a90)
    instructions(b, 0x252a6c, 0x39016008)  # tap is set and cleared per update
    instructions(b, 0x252a90, 0x3901601f)
    instructions(b, 0x253bb4, 0x39416000)
    instructions(b, 0x27ec8c, 0x3941f268)  # onWait checks scene + 124
    instructions(b, 0x27ec9c, 0xf9401908)  # director vtable +48 -> getIsTap
    assert struct.unpack_from('<Q', b, 0xf9e710 + 48)[0] == BASE + 0x253bb4
    instructions(b, 0x27eca8, 0xb900827f)  # tap zeroes remaining time
    instructions(b, 0x5f794, 0xf9419c00)
    instructions(b, 0x5f79c, 0x39101501, 0x3901e401)
    instructions(b, 0x63050, 0x39501400)
    branch(b, 0x281d74, 0x62f78)
    instructions(b, 0x62f78, 0x100000e1, 0xd503201f, 0x52866668, 0x72a80668)
    instructions(b, 0x62f8c, 0xd2800002)  # onPlayWinVoice, zero adjustment
    branch(b, 0x62f90, 0x962688, False)
    instructions(b, 0x96268c, 0xaa0003e3, 0xf940f000)  # view -> x3, scheduler at +480
    instructions(b, 0xe0c60, 0xd2800002, 0xaa1303e3)
    branch(b, 0xe0c68, 0x93eb88)
    branch(b, 0x15d034, 0x151d1c, False)


def check_guards(raw):
    # Exercise the build guard, including the sequence table inherited from
    # V60. A one-bit change at any of these call sites must prevent staging.
    altered = bytearray(raw)
    for pc in (SCENE+16, SCENE+2*16+8, SCENE+28*16, 0x27ec58, 0x27ec60, 0x28132c,
               0x282f34, 0x9a82d4, 0x93eb88, 0x15d028, 0x5f78c, 0x253bb4, 0xfa3e70+48):
        altered[pc] ^= 1
        try:
            stage(altered)
        except ValueError:
            pass
        else:
            raise AssertionError(f'accepted changed CN92 Battle Clear image at {pc:#x}')
        altered[pc] ^= 1


if __name__ == '__main__':
    raw = Path(sys.argv[1]).read_bytes()
    image = stage(raw)
    assert image == previous(raw), 'Win skip must leave the staged executable unchanged'
    check_image(image)
    check_flow(image)
    check_animation(image)
    check_input_and_voice(image)
    check_guards(raw)
    print('CN92 V61 win dispatch, animation completion, tap and voice cancellation passed')
