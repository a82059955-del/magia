# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_icons67.py <CN build 92> <Android 1.8.5 APK>"""
from hashlib import sha256
from pathlib import Path
import plistlib
from struct import iter_unpack, unpack_from
import sys
from zipfile import ZipFile

from cn_battle_v66 import stage
from cn_draws60 import _branch
import cn_icons67 as icons


def word(image, pc):
    return unpack_from('<I', image, pc)[0]


def check_android(apk):
    image = apk.read('lib/arm64-v8a/libmadomagi_native.so')
    # QbUiDisc::setDiscInfo and openChainEffect share the same label utility.
    for pc in (0xacb2c4, 0xa25f68):
        assert word(image, pc) == _branch(pc, 0x846d30, True)
    assert unpack_from('<8i', image, 0x16a8740) == (0, 0, 1, 2, 1, 2, 3, 4)  # background
    assert unpack_from('<8i', image, 0x16a8760) == (0, 0, 1, 2, 8, 7, 3, 4)  # label
    # Android's ticket constructor converts Connect, entryAll reads that
    # type, while an existing hand disc passes its original type to setup.
    for start, stop, digest in (
        (0xabd5fc, 0xabd63c, '785e4d5fa13b7c8a570cf3d1e0c45d8815bd0cd26538e8e9ab853bf400328a7e'),
        (0xacee90, 0xacef04, 'ae4f5452ff820288637c05898d3a27ec8909fb2c3578726ba46b9b547211c530'),
        (0xacdb84, 0xacdc80, 'f427be92f0bd87dbaa6d827c83b0906271345987234e7eaeaff421877a2e4f7f'),
    ):
        assert sha256(image[start:stop]).hexdigest() == digest
    assert word(image, 0xabd634) == _branch(0xabd634, 0x823db0, True)
    # setInfoSpec addresses five entries through ELF RELATIVE relocations.
    assert sha256(image[0xae1200:0xae128c]).hexdigest() == (
        'c6f3fd8c71a4a54d2f0e8174aedbb0f35ecee09d5a1b91241f74ff7a4e3d3eed')
    table = 0x1c4f320
    names = {}
    for slot, kind, offset in iter_unpack('<QQq', image[0x528960:0x528960+0x28a9e8]):
        if table <= slot < table+40:
            assert kind == 1027
            names[slot] = image[offset:image.index(b'\0', offset)].decode()
    assert [names[table+8*i] for i in range(5)] == [
        f'qus_command_{name}.png' for name in ('blast_h', 'blast_v', 'blast_s', 'blast_b', 'accele')]
    frames = plistlib.loads(apk.read('assets/package/quest/quest_image0.plist'))['frames']
    for key in ('ui_command_tx_08.png', 'ui_command_tx_07.png'):
        assert frames[key]['sourceSize'] == '{128,72}'
    for key in ('qus_command_blast_s.png', 'qus_command_blast_b.png'):
        assert frames[key]['sourceSize'] == '{56,56}'


def check_cn(original):
    image = stage(original)
    for pc in (icons.CHAIN, icons.END-1, *(start for start, _, _ in icons.REGIONS)):
        image[pc] ^= 1
        try:
            icons.apply(image)
        except ValueError:
            pass
        else:
            raise AssertionError(f'Accepted modified icon dependency at {pc:#x}')
        image[pc] ^= 1
    before = bytes(image)
    icons.apply(image)
    assert word(image, 0x235f94) == _branch(0x235f94, 0x3600)  # V66 hand and selected slots
    for pc in (0x2aa090, 0x2aa12c):
        assert word(image, pc) == _branch(pc, 0x235edc, True)
    # x20 = setup's x2, [sp+48] and [sp+72] contain saved x20 and LR,
    # and V66 pushes another 32 bytes before invoking the listener.
    assert word(image, 0x2a9fd4) == 0xaa0203f4
    assert unpack_from('<II', image, 0x235ee4) == (0xa9034ff4, 0xa9047bfd)
    assert word(image, 0x3610) == 0xa9be57f4
    assert word(image, 0x1786e0) == _branch(0x1786e0, 0x2e00)
    assert word(image, 0x1f5168) == _branch(0x1f5168, 0x2e40)
    # Both listeners leave a valid CN name when the bridge is unavailable.
    assert unpack_from('<12I', image, 0x2e00) == (
        0xb0009010, 0xf9402a10, 0xb4000110, 0xf94002e9, 0x910103ea, 0xa9bf2be9,
        0x910003e0, 0x52800b41, 0xd63f0200, 0x910043ff, word(original, 0x1786e0),
        _branch(0x2e2c, 0x1786e4))
    assert unpack_from('<12I', image, 0x2e40) == (
        word(original, 0x1f5168), 0x7100051f, 0x54000128, 0xb0009010, 0xf9402a10,
        0xb40000d0, 0xa9bf07fc, 0x910003e0, 0x52800b61, 0xd63f0200, 0xa8c107e9,
        _branch(0x2e6c, 0x1f516c))
    for start, stop in ((0x2e00, 0x2e80), (0x1786e0, 0x1786e4), (0x1f5168, 0x1f516c)):
        image[start:stop] = before[start:stop]
    assert image == before


if __name__ == '__main__':
    with ZipFile(sys.argv[2]) as package:
        check_android(package)
    check_cn(Path(sys.argv[1]).read_bytes())
    print('V67 CN92 icon adapters and Android 1.8.5 command and status frames verified')
