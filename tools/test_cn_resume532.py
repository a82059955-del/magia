"""python3 tools/test_cn_resume532.py <CN build 92> <Android 1.8.5 APK>"""
from pathlib import Path
import struct
import sys
from zipfile import ZipFile
import cn_resume532
from cn_battle_v532 import stage


def check(original, android):
    cn = stage(original)
    # No save-side layout change. A successful write alone can bind a
    # snapshot to a battle. The read destructor has a different caller.
    for pc, forced in ((0xab938,0),(0x184d04,0),(0x282afc,0),(0x21c5b4,1),(0x1414e0,1)):
        arg, call=struct.unpack_from('<2I',cn,pc-4)
        assert arg==(0x52800004|(forced<<5))
        assert call==(0x94000000|((0x141664-pc)//4&0x3ffffff))
    assert struct.unpack_from('<I',cn,0x141684)[0]==0xaa048035
    assert struct.unpack_from('<14I',cn,0x1416bc)==(
        0xaa0003f6, 0x94010f73, 0x2a1503e1, 0xaa1403e2, 0xaa1303e3,
        0x52809884, 0x97fb8d2b, 0xcb558001, 0xf94002c8, 0xf9400508,
        0xaa1603e0, 0xd63f0100, 0x14000021, 0xaa1403e0)
    assert cn[0x1416c8:0x1416d4]==original[0x1416cc:0x1416d8]
    assert cn[0x1416dc:0x1417b0]==original[0x1416dc:0x1417b0]
    damaged = bytearray(original)
    for start, end, _ in cn_resume532.REGIONS:
        damaged[end-1] ^= 1
        try:
            cn_resume532.apply(damaged)
        except ValueError as error:
            assert hex(start) in str(error)
        else:
            raise AssertionError(f'Accepted changed save code {start:#x}')
        damaged[end-1] ^= 1
        assert damaged[0x1416c4:0x1416dc]==original[0x1416c4:0x1416dc]

    # 1.8.5 stores the remaining barrier in QbUnit and the consumed count
    # in each QbArtAct. Check both toJson and fromJson on the same build.
    for pc, word in {
        0xae74cc:0xb9409e81, 0xae816c:0xb9009e88, 0xaea358:0xb9009c0a,
        0xa0e314:0xb9402e61, 0xa0e9cc:0xb9002e68,
    }.items():
        assert struct.unpack_from('<I',android,pc)[0]==word,hex(pc)

    # CN save 122 uses ArtAct100, ArtUnit115 and ArtBase112. Check the
    # actual production table entries and their virtual calls. Other
    # formats must stay on the unmodified CN path.
    for slot, fn in {
        0xf82f18:0x185598,
        0xf83ac0:0x187fd0, 0xf83ac8:0x187fd8, 0xf83ad0:0x1881a0,
        0xf72ed0:0x10a830, 0xf72ed8:0x10a838, 0xf72ee0:0x10ab34,
        0xf74fd0:0x11c8d0, 0xf74fd8:0x11c8d8, 0xf74fe0:0x11cbcc,
    }.items():
        assert struct.unpack_from('<Q',cn,slot)[0]==0x100000000+fn,hex(slot)
    for pc, word in {
        # Constructor returns this. encode reports saveFile's success.
        0x185468:0xaa1303e0, 0x18548c:0x17ffffb0, 0x25168:0x9402785e,
        0x2516c:0xaa0003f3, 0x2517c:0x52800013, 0x25188:0xaa1303e0,
        0xc339c:0x1a9f07f3, 0xc33b8:0xaa1303e0, 0xc33d0:0x52800013,
        # Default filenames from UserIdConfig. decodeModel has its own
        # call to the deleting destructor with no success argument.
        0xab914:0x97ff1105, 0x184ce0:0x97fbac12, 0x282ad8:0x97f7b494,
        0x1419ec:0xd63f0100, 0x1419f0:0xf9400280,
        # A cast clones the ArtUnit, empties the inherited ArtBase list
        # and inserts this single act. loadParam restores its first entry.
        0x14527c:0x940003ba, 0x1452c0:0xf9406308, 0x1452c4:0xf9006708,
        0x145344:0xf9401269, 0x145348:0xf8008509, 0x14534c:0xf9006708,
        0x145894:0xf9406108, 0x145898:0xf9400108,
        # Active status rows are 12 bytes. +4 is the signed ArtBase index.
        0x187fd0:0x52800180, 0x1880c0:0x79000928, 0x188220:0x79c00909,
        0x188288:0x39c00103, 0x1882a0:0x97fef55d, 0x14589c:0xf9001268,
        # ArtBase row size 28, effect +16, param +20, key +24, registration.
        0x11c8d0:0x52800380, 0x11ca64:0xb9001128, 0x11cae4:0xb9001b20,
        0x11cc14:0x2942db98, 0x11cc18:0xb9401397, 0x11cc98:0x9401b360,
        0x11cca0:0x97ff5657, 0x195fc8:0x52800141, 0x195fcc:0xd63f0100,
        # Unit -> Act and ArtUnit -> ArtBase dispatch.
        0x244a78:0xf9400d08, 0x244aa0:0xd63f0100, 0x245604:0xf9401109,
        0x245620:0xd63f0120, 0x10a8c0:0xd63f0100, 0x10ac18:0xd63f0100,
    }.items():
        assert struct.unpack_from('<I',cn,pc)[0]==word,hex(pc)


if __name__ == '__main__':
    with ZipFile(sys.argv[2]) as apk:
        check(Path(sys.argv[1]).read_bytes(),apk.read('lib/arm64-v8a/libmadomagi_native.so'))
    print('CN92 per-act persistence and Android barrier/count save layouts verified')
