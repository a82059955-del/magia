# SPDX-License-Identifier: GPL-3.0-only
"""Run playback fixtures, optionally checking CN92 and Android APKs in place."""
from hashlib import sha256
import os
from pathlib import Path
import re
from struct import unpack_from
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from cn_movie63 import REGIONS
from test_cn_movie_data54 import native
from test_cn_timing531 import callee, word


def check_ios(image):
    for lo, hi, digest in REGIONS:
        assert sha256(image[lo:hi]).hexdigest() == digest, hex(lo)
    # Use the native setup and play calls on either side of the timer setup.
    assert callee(image, 0x8fbc8) == 0x8fc7c
    assert callee(image, 0x8fbd8) == callee(image, 0x8fb04) == 0x269d48
    assert callee(image, 0x8fc08) == callee(image, 0x8fb34) == 0x18f54
    assert callee(image, 0x269d94) == 0x3acedc  # Prepare
    assert callee(image, 0x8f674) == callee(image, 0x8f738) == 0x269b8c
    assert callee(image, 0x8f6cc) == callee(image, 0x8f8b8) == 0x3ada58
    assert callee(image, 0x8f6e0) == 0x269e94
    assert callee(image, 0x8f770) == 0x8f9ec
    assert callee(image, 0x8fabc) == 0x9e9f68
    assert callee(image, 0x269b48) == 0x3ac2a4


def check_android(cn, image):
    native(cn, image)  # event dispatch, path lookup, mirror fallback, segments
    assert callee(image, 0xa55cfc) == callee(image, 0xa55d70) == 0x827270  # two layers
    assert callee(image, 0xa5afb8) == callee(image, 0xa5c46c) == 0x857e20
    assert word(image, 0xa5afb4) == 0x2a1f03e1  # disable rapid toggle
    assert word(image, 0xa5c468) == 0x320003e1  # restore on last callback
    assert callee(image, 0xa5b018) == 0x85f7a0  # setCallback
    assert callee(image, 0x911764) == 0x844290
    assert callee(image, 0x911778) == 0x85e4c0
    assert callee(image, 0x911814) == 0x84cab0
    assert unpack_from('<6i', image, 0x16821c0) == (1, 1, 2, 30, 15, 15)


if __name__ == '__main__':
    header = Path(__file__).resolve().parents[1] / 'original/cn-offline/MagiaMovie63.hpp'
    calls = re.findall(r'template fn<[^\n]+?>\((0x[0-9a-f]+)\)', header.read_text())
    assert len(set(calls)) >= 20
    for address in calls:
        assert any(lo <= int(address, 16) < hi for lo, hi, _ in REGIONS), address
    if len(sys.argv) >= 2:
        cn = Path(sys.argv[1]).read_bytes()
        check_ios(cn)
        for apk in sys.argv[2:]:
            with ZipFile(apk) as archive:
                check_android(cn, archive.read('lib/arm64-v8a/libmadomagi_native.so'))
    with TemporaryDirectory() as tmp:
        output = Path(tmp) / 'movie'
        subprocess.run([os.getenv('CXX', 'c++'), '-std=c++17', '-Wall', '-Wextra', '-Werror',
                        Path(__file__).with_suffix('.cpp'), '-o', output], check=True)
        subprocess.run([output], check=True)
