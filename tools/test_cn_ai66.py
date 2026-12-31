# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_ai66.py <CN build 92> <Android 1.8.5 APK>

Check arm64 AI dispatch, target policy, order tickets and turn phases in both
images. Static call order includes alternate branches, not an execution trace.
"""
from pathlib import Path
import struct
import sys
from zipfile import ZipFile

from cn_battle_v66 import stage
from cn_draws60 import CODE, INTEGER, ORIGINAL


def word(image, pc):
    return struct.unpack_from('<I', image, pc)[0]


def signed(value, bits):
    sign = 1 << (bits-1)
    return (value & (sign-1)) - (value & sign)


def branch(image, pc, link=True):
    op = word(image, pc)
    assert op >> 26 == (0x25 if link else 5), hex(pc)
    return pc + 4*signed(op, 26)


def checked(image, ops):
    for pc, expected in ops.items():
        assert word(image, pc) == expected, (hex(pc), hex(word(image, pc)))


def compare_calls(cn, android, pcs, dests):
    # CN calls the implementation directly. Android calls via the APK's PLT.
    # Check each actual BL separately, even for the unrolled three tickets.
    for i, image in enumerate((cn, android)):
        assert len(pcs[i]) == len(dests) and tuple(sorted(pcs[i])) == pcs[i]
        for pc, dest in zip(pcs[i], dests):
            target = branch(image, pc)
            if not i and pc in INTEGER:
                assert target == CODE and branch(image, CODE+24, False) == ORIGINAL[0]
                target = ORIGINAL[0]
            assert target == dest[i], (hex(pc), hex(target), hex(dest[i]))


def enemy(cn, a):
    # QbCamp::createAi uses type 1 for Enemy and the other path for PvP.
    for image, pc in ((cn, 0xa6f78), (a, 0xa352bc)):
        checked(image, {pc: 0x7100051f, pc+4: 0x540000e1})  # cmp w8,1 / b.ne
    compare_calls(cn, a, ((0xa6f90, 0xa6fa8), (0xa352d4, 0xa352ec)),
                  [(0x2b3410, 0x855aa0), (0xf74e0, 0x85cfd0)])
    # Enemy::setOrder: clear, action eligibility, roll, boss, cast, queue
    # special, account for it in the unit's limit, then normal attacks.
    compare_calls(cn, a, (
        (0x2b3458, 0x2b34d8, 0x2b352c, 0x2b3560, 0x2b3678, 0x2b3688, 0x2b3700, 0x2b3724),
        (0xa2edec, 0xa2ee54, 0xa2ee8c, 0xa2eea8, 0xa2ef3c, 0xa2ef4c, 0xa2efa0, 0xa2efc8)),
        [(0x1749a0, 0x8310a0), (0x239ed8, 0x82e3f0), (0xc00b8, 0x857590), (0x23a68c, 0x845ff0),
         (0x184fc4, 0x846160), (0x185120, 0x8579b0), (0x175174, 0x83d200), (0x2b3808, 0x828ea0)])
    # getRand(256), then subtract a boolean. Android existsInAction(type=1)
    # routes to the same ticket-type 2 check as CN isAlreadySetting(true).
    checked(cn, {0x2b3528: 0x52802000, 0x2b36fc: 0x52800022, 0x2b3704: 0x4b0002e8,
                 0x1751e8: 0x7100081f})
    checked(a, {0xa2ee88: 0x321803e0, 0xa2ef98: 0x320003e3, 0xa2efa4: 0x12000008,
                0xa2efa8: 0x4b0802a8, 0xabf988: 0x7100081f})
    assert 0x16aba64 + signed(word(a, 0x16aba68), 32) == 0xabf910
    assert branch(a, 0xabf920, False) == 0xabf988
    # The shared cast check inspects Doppel and Magia. Attack and special
    # tickets both obtain the target through QbLogicTarget::getTargetByAi.
    compare_calls(cn, a, ((0x184fe4, 0x184ff4, 0x185014), (0xa2e9f4, 0xa2ea04, 0xa2ea20)),
                  [(0x23c04c, 0x8612b0), (0x23beec, 0x854b00), (0x23bd60, 0x853030)])
    target = (0x1db1ac, 0x822100)
    compare_calls(cn, a, ((0x2b3874, 0x2b3928, 0x2b3948), (0xa2f100, 0xa2f1cc, 0xa2f1ec)),
                  [(0xc00b8, 0x857590), target, (0x174bd0, 0x84fd90)])
    compare_calls(cn, a, ((0x185170, 0x1851c4), (0xa2ebf4, 0xa2ec50)),
                  [target, (0x174c88, 0x84d420)])


def targets(cn, a):
    # Decode both ten-way dispatch tables in AiTarget numeric order.
    assert branch(cn, 0x1db1e4, False) == 0x1db1e8
    assert branch(a, 0xa40c20, False) == 0x824960
    compare_calls(cn, a, ((0x1db23c, 0x1db858, 0x1dbdc8), (0xa40c80, 0xa4107c, 0xa41384)),
                  [(0xc00b8, 0x857590)]*3)
    cn_cases = [0x1db26c + 4*i for i in struct.unpack_from('<10H', cn, 0xd07a98)]
    an_cases = [0x16a2e98 + i for i in struct.unpack_from('<10i', a, 0x16a2e98)]
    for image, roll, limit, cases, fallback in (
            (cn, 0x1db238, 0x1db24c, cn_cases, 0x1db844),
            (a, 0xa40c7c, 0xa40c88, an_cases, 0xa41068)):
        checked(image, {roll: 0x52800c80, limit: 0x7100251f})  # getRand(100), 0..9
        assert len(set(cases)) == 7
        for kind, pc in enumerate(cases, 1):
            if kind not in range(4, 10):
                assert pc == fallback
                continue
            # Rules 4..9 enter the special branch only on rolls 0..69.
            op = word(image, pc+4)
            assert word(image, pc) == 0x7101141f and op & 0xff00001f == 0x5400000c
            assert pc+4+4*signed(op >> 5, 19) == fallback-4
    assert cn_cases[3:9] == [0x1db26c, 0x1db3bc, 0x1db644, 0x1db4f4, 0x1db820, 0x1db3dc]
    assert an_cases[3:9] == [0xa40cac, 0xa40db8, 0xa40e38, 0xa40ecc, 0xa40f6c, 0xa40fe4]

    # Resolve getIsLeader, getAiType, getHp and getMp from QbUnitPlayer.
    # CN uses absolute addresses. Android has ELF64 ABS64 relocations
    # against .dynsym. The method indices differ by four slots.
    for offset, impl, relocation, native in (
        (88, 0xbc9c8, 0x6f77e8, 0xaf3850), (96, 0xbca0c, 0x6f7830, 0xaf3858),
        (104, 0xbca14, 0x6f7878, 0xaf3860), (128, 0xbcae0, 0x6f7950, 0xaf3878)):
        assert struct.unpack_from('<Q', cn, 0xf67750+16+offset)[0] == 0x100000000+impl
        slot, info, addend = struct.unpack_from('<QQq', a, relocation)
        assert slot == 0x1c51110+16+offset+32 and info & 0xffffffff == 257 and not addend
        assert struct.unpack_from('<Q', a, 0x59e28+24*(info >> 32)+8)[0] == native

    # Rules 4/7 keep minimum HP / maximum MP. Rules 5/9 use opposite
    # leader predicates. Both implementations skip unavailable units.
    checked(cn, {0x1db2b8: 0xf9403509, 0x1db2e4: 0x540000ed,
                 0x1db540: 0xf9404109, 0x1db56c: 0x540000ea,
                 0x1dbb28: 0xf9402d09, 0x1dbb4c: 0x54fffdc0,
                 0x1db438: 0xf9402d09, 0x1db45c: 0x54fffd00})
    checked(a, {0xa40ce0: 0xf9404508, 0xa40cec: 0x540000ad,
                0xa40f00: 0xf9405108, 0xa40f0c: 0x540000aa,
                0xa40de8: 0xf9403d08, 0xa40df0: 0x360001a0,
                0xa41014: 0xf9403d08, 0xa4101c: 0x370001a0})
    for image, dead, pcs in (
        (cn, 0x239e48, (0x1db2a8, 0x1dbb18, 0x1db684, 0x1db530, 0x1dba48, 0x1db428)),
        (a, 0x8232f0, (0xa40cd0, 0xa40dd8, 0xa40e5c, 0xa40ef0, 0xa40f8c, 0xa41004))):
        assert all(branch(image, at) == dead for at in pcs)

    # Rule 6 checks alignment and rule 8 checks bad conditions.
    cn_bad_loop = branch(cn, cn_cases[7]+28, False)
    compare_calls(cn, a, ((cn_cases[5]+96, cn_bad_loop+16), (an_cases[5]+68, an_cases[7]+44)),
                  [(0x23b8b0, 0x856670), (0x23a814, 0x842750)])


def pvp(cn, a):
    # Single-target priorities and order of three alternative tickets.
    assert struct.unpack_from('<15i', cn, 0xcfaeb8) == struct.unpack_from(
        '<15i', a, 0x16a2a40) == (0, 2, 1, 2, 1, 0, 1, 0, 2, 2, 1, 0, 1, 0, 2)
    compare_calls(cn, a, ((0xf75b0, 0xf76b8, 0xf76e4, 0xf76fc, 0xf790c, 0xf7960),
                          (0xa302e8, 0xa30398, 0xa303c4, 0xa303dc, 0xa30504, 0xa30554)),
                  [(0x239f44, 0x84eb00), (0x239ed8, 0x82e3f0), (0x12152c, 0x855fd0),
                   (0x184fc4, 0x846160), (0xaac3c, 0x851ab0), (0x185120, 0x8579b0)])
    compare_calls(cn, a, ((0xf805c, 0xf8094, 0xf80d0), (0xa307b8, 0xa307f0, 0xa3082c)),
                  [(0xf8bc8, 0x824080)]*3)
    compare_calls(cn, a, ((0xf8e54, 0xf8e70, 0xf8e88), (0xa317e0, 0xa317fc, 0xa31814)),
                  [(0x121dc0, 0x8607b0), (0x1215f0, 0x825bf0), (0x23c348, 0x844190)])
    for n in range(3):
        pcs = tuple(tuple(base+n*0x50+i for i in (0, 0x20, 0x30)) for base in (0xf843c, 0xa3104c))
        compare_calls(cn, a, pcs, [(0xf91b0, 0x85b310), (0x174bd0, 0x84fd90), (0x185120, 0x8579b0)])
    compare_calls(cn, a, ((0xf92ac, 0xf9320, 0xf93d8), (0xa31ae0, 0xa31b30, 0xa31be4)),
                  [(0x23b6cc, 0x84a2e0), (0x23b8b0, 0x856670), (0x23a0a0, 0x862eb0)])
    # getTarget frame + setOrder locals + saved fp offset. The three
    # owners are loaded from fp-192, fp-152 and fp-112 into x5.
    checked(cn, {0xf91b0: 0xd104c3ff, 0xf91d0: 0xa9127bfd,
                 0xf7528: 0xd10683ff, 0xf7524: 0x910143fd,
                 0x3500: 0xaa0103f6, 0x3554: 0x937e7ee8, 0x3560: 0xb94007e9,
                 0x3524: 0x36400188, 0x3564: 0x36400169, 0x3584: 0xf94007f4})
    for slot in range(3):
        checked(cn, {0xf844c+slot*80: 0xf85403a5+(slot*40 << 12)})
    for pc, dest in ((0xf9228, 0x3500), (0xf9354, 0x3520), (0xf9428, 0x3560),
                     (0x351c, 0xf922c), (0x3558, 0xf9358), (0x3590, 0xf942c),
                     (0x3548, 0xf9374), (0x3588, 0xf94e8), (0x358c, 0xf94dc)):
        assert branch(cn, pc, False) == dest
    # The two disc enums differ. CN compares (disc & ~1) == 2 directly,
    # Android checks group 2 and includes two diagonal Blast directions.
    checked(cn, {0xf942c: 0x121f7928, 0xf9430: 0x7100091f, 0xf947c: 0x9a89c108})
    assert branch(a, 0xa31c50) == 0x860210
    checked(a, {0xa31c54: 0x7100081f, 0xa31c94: 0x710015df, 0xa31cb4: 0x1a8bc10b})
    assert struct.unpack_from('<4i', cn, 0xcf1570) == (2, 2, 1, 3)
    assert struct.unpack_from('<6i', a, 0x16a87a0) == (2, 2, 2, 2, 1, 3)
    starts4, sizes, starts5 = (struct.unpack_from('<5i', a, pc)
                               for pc in (0x16a2a7c, 0x16a2a90, 0x16a2aa4))
    assert starts4 == (0, 1, 2, 5, 8) and starts5 == (2, 1, 0, 3, 6)
    assert sizes == (1, 2, 3, 2, 1)
    for starts, step in ((starts4, 2), (starts5, 4)):
        cells = [start+step*i for start, size in zip(starts, sizes) for i in range(size)]
        assert sorted(cells) == list(range(9))
    assert all(branch(cn, pc) == 0xf9580 for pc in (0xf949c, 0xf94b8, 0xf94e4))
    assert all(branch(a, pc) == 0x8207a0 for pc in (0xa31ce8, 0xa31d6c))


def turns(cn, a):
    # Command prep -> order -> skill scan -> AI action -> turn-end queue.
    compare_calls(cn, a, ((0x2800d0, 0x280170, 0x28017c, 0x2801c4),
                          (0xab1aa0, 0xab1b08, 0xab1b14, 0xab1b5c)),
                  [(0x22e4c8, 0x835ca0), (0x122370, 0x82dad0), (0xa99ec, 0x837c00),
                   (0x22da8c, 0x85cff0)])
    compare_calls(cn, a, (
        (0x280c84, 0x280d18, 0x280d44, 0x280d50, 0x280d88, 0x280d94, 0x280da4, 0x280dd4, 0x280df0),
        (0xab228c, 0xab22f4, 0xab2318, 0xab2324, 0xab235c, 0xab2368, 0xab2384, 0xab23a8, 0xab23c4)),
        [(0x18437c, 0x846bc0), (0x184970, 0x827ba0), (0xaa08c, 0x83b7b0),
         (0xa99ec, 0x837c00), (0x121dc0, 0x8607b0), (0x121584, 0x860500),
         (0xaa6b4, 0x853cc0), (0x10bc1c, 0x82a180), (0x22d7e0, 0x84c4a0)])
    # Both dispatch Ai::setOrder virtually at +24 after resetDiscPool.
    for image, pc in ((cn, 0x280d68), (a, 0xab233c)):
        checked(image, {pc: 0xf9400d08, pc+4: 0xd63f0100})
    # Wait -> skill, or directly action. Android has two extra phase IDs.
    checked(cn, {0x280e14: 0xd0005488, 0x280e18: 0xfd43c500,
                 0x280e1c: 0xfd003a60, 0x280e2c: 0x52800308})
    assert struct.unpack_from('<II', cn, 0xd12788) == (5, 23)
    checked(a, {0xab23e8: 0xd28000a8, 0xab23ec: 0xf2c00328,
                0xab23f0: 0xf9003a68, 0xab2370: 0x52800348})
    compare_calls(cn, a, ((0x280f10, 0x280fb8, 0x280fd4), (0xab254c, 0xab25f0, 0xab260c)),
                  [(0xaa6b4, 0x853cc0), (0x10bc1c, 0x82a180), (0x22d7e0, 0x84c4a0)])
    compare_calls(cn, a, ((0x281094, 0x2810c0), (0xab01a8, 0xab01d4)),
                  [(0xaa08c, 0x83b7b0), (0x22d8d4, 0x856020)])
    compare_calls(cn, a, ((0x280890, 0x2808e4), (0xaafe54, 0xaafeac)),
                  [(0x1759f8, 0x84cd50), (0x22d7e0, 0x84c4a0)])


def mysteries(a):
    # QbSceneMysteriesTest explicitly replaces the camp AI and requests
    # special attacks. It is not a third default branch of createAi().
    assert branch(a, 0xaada14) == 0x82d8b0  # setMysteriesAi
    assert branch(a, 0xa35350) == 0x841a60  # QbAiMysteries(camp)
    assert branch(a, 0xaae144) == 0x844980  # requestMysteries
    checked(a, {0xa35384: 0x39060408, 0xa3538c: 0x39060808,
                0xa3004c: 0x360003e0, 0xa300d8: 0x360003c0})
    # clear -> check Magia -> enqueue -> check Doppel -> get art -> enqueue
    calls = (0xa30030, 0xa30058, 0xa300c4, 0xa300e4, 0xa300fc, 0xa3014c)
    assert tuple(branch(a, pc) for pc in calls) == (
        0x8310a0, 0x854b00, 0x8579b0, 0x8612b0, 0x853030, 0x8579b0)


def check(original, android):
    assert android[:4] == b'\x7fELF' and struct.unpack_from('<H', android, 18)[0] == 183
    cn = stage(original)
    enemy(cn, android)
    targets(cn, android)
    pvp(cn, android)
    turns(cn, android)
    mysteries(android)


if __name__ == '__main__':
    with ZipFile(sys.argv[2]) as apk:
        check(Path(sys.argv[1]).read_bytes(), apk.read('lib/arm64-v8a/libmadomagi_native.so'))
    print('CN92 V66 / Android 1.8.5 AI factory, ten targeting rules, ticket and turn calls passed')
    print('Verified diagonal PvP line tables and adapters, isolated Android QbSceneMysteriesTest')
