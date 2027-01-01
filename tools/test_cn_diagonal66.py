# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_diagonal66.py <CN build 92> <Android 1.8.5 APK>"""
from hashlib import sha256
from pathlib import Path
from struct import unpack_from
import sys
import plistlib
from zipfile import ZipFile

from cn_battle_v66 import stage
from cn_draws60 import _branch
import cn_diagonal66 as diagonal


def word(image, pc):
    return unpack_from('<I', image, pc)[0]


def check(original, android):
    # Connect: constructor, QbUtility::convertDiagonalDisc and H/V <-> S/B table.
    assert sha256(android[0xabd5fc:0xabd63c]).hexdigest() == (
        '785e4d5fa13b7c8a570cf3d1e0c45d8815bd0cd26538e8e9ab853bf400328a7e')
    assert sha256(android[0xa79a4c:0xa79b20]).hexdigest() == (
        'ece1a828b6b1f8ef6c4b028fb7634697a881c286682825474b990f747a2a66d6')
    assert unpack_from('<8i', android, 0x16a8780) == (0, 1, 4, 5, 2, 3, 6, 7)
    # Android resolveAttackNormal maps S/B (4,5) to attack types 3,4.
    # Both handlers add the primary first, filter the camp list via
    # isAttackedTarget, then compare x+y or x-y respectively.
    for start, stop, digest in (
        (0xa3a47c, 0xa3a4dc, 'fc9182583f0e7b5f778c79002e7dcd98452e9bad99d75ddd57d744233cffb855'),
        (0xa4151c, 0xa416ac, '3159ac0edf0c5766575758341d1ee55af86b62843716a0b3bdcb89506d998c77'),
        (0xa418a0, 0xa41b68, '52a9a609f5922fc7716af967c2603cbdf8dd29aad20a8ce1e77d39b6c47e977e'),
    ):
        assert sha256(android[start:stop]).hexdigest() == digest, hex(start)
    table = 0x16a2ec0
    assert [table+i for i in unpack_from('<4i', android, table)] == [
        0xa415dc, 0xa41600, 0xa41624, 0xa41634]
    for site, target in ((0xa4162c, 0x82fed0), (0xa4163c, 0x841ec0),
                         (0xa41944, 0x84eb00), (0xa41aa8, 0x84eb00)):
        assert word(android, site) == _branch(site, target, True)
    assert [word(android, pc) for pc in (0xa41938, 0xa41980, 0xa41a9c, 0xa41ae4)] == [
        0x0b15001a, 0x0b160008, 0x4b0002ba, 0x4b0002c8]

    assert unpack_from('<7i', android, 0x16a8764) == (0,1,2,8,7,3,4)
    cn = stage(original)
    assert word(cn, 0x235f90) == _branch(0x235f90, 0x15be10, True)
    assert word(cn, 0x235f94) == _branch(0x235f94, 0x3600)
    assert unpack_from('<12I',cn,0x3600)==(
        0x90009010,0xf9402a10,0xb4000110,0x910023e0,0xa9be57f4,0xf9000be0,
        0x910003e0,0x528008c1,0xd63f0200,0x910083ff,word(original,0x235f94),
        _branch(0x362c,0x235f98))
    # Both paths preserve the native lock, retarget, provoke and setCamp
    # calls. Only the shape selection at 0x1dc144 may be displaced.
    for site, target in ((0x2bc6a8, 0x23b548), (0x2bcf24, 0xa96c8), (0x2bc718, 0x1dc0b8),
                         (0x1dc0ec, 0x239f44), (0x1dc110, 0x1db1e8), (0x1dc140, 0x1dae8c),
                         (0x1dc170, 0x1dc480), (0x1dc194, 0x1dc274)):
        assert word(cn, site) == _branch(site, target, True)
    assert word(cn, 0x1dc144) == _branch(0x1dc144, 0x35c0)
    assert cn[0x1dc0b8:0x1dc144] == original[0x1dc0b8:0x1dc144]
    assert cn[0x1dc148:0x1dc274] == original[0x1dc148:0x1dc274]
    # cbz when unbound; ticket and return PC from saved x20 and LR;
    # dispatch(sp,67); restore stack; decline -> cmp or handled -> size.
    assert unpack_from('<15I', cn, 0x35c0) == (
        0x90009010, 0xf9402a10, 0xb4000170, 0xf9401be9, 0xf94027ea, 0xa9be53f3,
        0xa9012be9, 0x910003e0, 0x52800861, 0xd63f0200, 0x910083ff, 0x34000040,
        _branch(0x35f0, 0x1dc244), 0x710006df, _branch(0x35f8, 0x1dc148))
    damaged = bytearray(original)
    for pc in [diagonal.CODE, 0xf67750+16+304]+[lo for lo, _, _ in diagonal.REGIONS]:
        damaged[pc] ^= 1
        try:
            diagonal.check_layout(damaged)
        except ValueError:
            pass
        else:
            raise AssertionError(f'accepted altered diagonal layout at {pc:#x}')
        damaged[pc] ^= 1


if __name__ == '__main__':
    with ZipFile(sys.argv[2]) as apk:
        frames = plistlib.loads(apk.read('assets/package/quest/quest_image0.plist'))['frames']
        for key in ('ui_command_tx_07.png','ui_command_tx_08.png'):
            assert frames[key]['sourceSize']=='{128,72}'
        check(Path(sys.argv[1]).read_bytes(), apk.read('lib/arm64-v8a/libmadomagi_native.so'))
    print('CN92 V66 target adapter and Android 1.8.5 Slash/BackSlash selection verified')
