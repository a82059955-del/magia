# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_stats66.py <CN build 92> <Android 1.8.5 APK>"""
from hashlib import sha256
from pathlib import Path
from struct import unpack_from
import sys
from zipfile import ZipFile

import cn_stats66 as stats
from cn_battle_v66 import stage
from cn_draws60 import _branch


def check(original, android):
    cn = stage(original)
    # Chinese Wiki, 伤害公式 / 2020-11-02. Puella stays at 1.2.
    for image, ordinary in ((original, 0.8), (cn, 1.0)):
        table = unpack_from('<8f', image, 0xcef700)
        assert tuple(round(x, 4) for x in table) == (ordinary, ordinary, 1.2, 1.2)*2
    # Android's GOT-backed QbDef tables in native logical order. Android
    # adds two Blast directions before Accele and Charge, so its MP table
    # contains two more initial zeros than CN.
    for ios, apk, size in (
        (0xcef6c0, 0x16a5b3c, 32), (0xcef6e0, 0x16a5b5c, 32),
        (0xcef700, 0x16a5b7c, 32), (0xcef720, 0x16a5b9c, 12),
        (0xcef72c, 0x16a5bb0, 24), (0xcef744, 0x16a5bc8, 12),
        (0xcef820, 0x16a5ca4, 32), (0xcef900, 0x16a5e08, 240),
        (0xcef840, 0x16a5cc4, 64), (0xcef880, 0x16a5d30, 64),
        (0xcef8c0, 0x16a5d9c, 64), (0xcef5f0, 0x16a5a6c, 4),
    ):
        assert cn[ios:ios+size] == android[apk:apk+size], hex(ios)
    assert unpack_from('<6I', android, 0x16a5020) == (0,21,24,25,23,22)
    assert unpack_from('<5i', android, 0x16a5cc4+21*4) == (2147483647,)*5
    for image, lo, hi, digest in (
        (android, 0xaea7cc, 0xaea960, 'ca47392ee376b97f3408a798b2dd104692d51df4305cb81e6dd8cb14e3a2a6f8'),
        (android, 0xaea9b8, 0xaeaaf0, 'a49872a086b86100ca1bda40732f3d4ad84abf279d72d76d98306195e07fb34d'),
        (android, 0xae9b70, 0xae9bf8, 'dd5ad8e4bcbec40075d05773a5d32624cd6ace512848868a043c5fe25c588083'),
        (cn, 0x23a18c, 0x23a254, '311b51bcb65ee38fda5a133f5530f56e2cf21ad1963402a285f68e8d88c59c94'),
    ):
        assert sha256(image[lo:hi]).hexdigest() == digest, hex(lo)
    for pc in stats.CALLS:
        assert unpack_from('<I', original, pc)[0] == _branch(pc, stats.CALC, True)
        assert unpack_from('<I', cn, pc)[0] == _branch(pc, 0x376c, True)
    # Both the unbound and declined paths tail-call stock calcParameter.
    # The handled path returns after restoring x28/x30, x0/x1 and sp.
    assert unpack_from('<12I', cn, 0x3774) == (
        0xb4000150, 0xa9be07e0, 0xa9017bfc, 0x910003e0, 0x52800841,
        0xd63f0200, 0x2a0003e9, 0xa9417bfc, 0xa8c207e0, 0x35000049,
        _branch(0x379c, stats.CALC), 0xd65f03c0)
    assert cn[0x23ad80:0x23af20] == original[0x23ad80:0x23af20]
    damaged = bytearray(original)
    for pc in [stats.CODE]+[lo for lo, _, _ in stats.REGIONS]:
        damaged[pc] ^= 1
        try:
            stats.apply(damaged)
        except ValueError:
            pass
        else:
            raise AssertionError(f'Accepted changed stat dependency at {pc:#x}')
        damaged[pc] ^= 1
        assert damaged == original


if __name__ == '__main__':
    with ZipFile(sys.argv[2]) as apk:
        check(Path(sys.argv[1]).read_bytes(), apk.read('lib/arm64-v8a/libmadomagi_native.so'))
    print('CN92/1.8.5 stat groups, disc power, Charge, MP and callback paths verified')
