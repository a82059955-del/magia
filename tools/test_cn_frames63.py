# SPDX-License-Identifier: GPL-3.0-only
"""Run with CN92 [resource audit .tsv.gz [movie_frames54 device log]]. No game payload retained."""
import gzip
import os
from pathlib import Path
import re
from struct import unpack_from
import subprocess
import sys
from tempfile import TemporaryDirectory

from cn_battle_v63 import CODE, END, SLOT, check_layout, previous, stage
from test_cn_movie_data54 import frame_words

# Expected CN92 source, target and continuation, independent of the emitter.
SITES = (
    (0x11288c, 0x3f40, 0, 0x52800500),
    (0xf5e24,  0x3f68, 1, 0xf9402a60),
    (0x1338c8, 0x3f88, 2, 0xf9402a60),
    (0xf6a34,  0x3fa8, 3, 0xf9401660),
    (0x134a90, 0x3fc8, 3, 0xf9401660),
)


def word(image, pc):
    return unpack_from('<I', image, pc)[0]


def dest(image, pc):
    w = word(image, pc)
    assert w >> 26 == 5
    return pc+(((w & 0x3ffffff) ^ 0x2000000) - 0x2000000)*4


def check_dispatch(original, image):
    assert frame_words(image, 0x1164be0, 0x100000000, 35)[21:23] == ['playUnit', 'playField']
    assert image[0x1164be0:0x1164f30] == original[0x1164be0:0x1164f30]
    restored = bytearray(image)
    for pc, start, tag, op in SITES:
        assert dest(image, pc) == start
        p, load, gate, arg, cmd, call = unpack_from('<6I', image, start)
        assert p & 0x9f00001f == 0x90000010 and load & 0xffc003ff == 0xf9400210
        pages = ((p >> 29) & 3) | (((p >> 5) & 0x7ffff) << 2)
        slot = (start & ~4095) + pages*4096 + (load >> 10 & 4095)*8
        assert SLOT == slot == 0x1203050
        assert gate & 0xff00001f == 0xb4000010
        displaced = start+8+4*((gate >> 5) & 0x7ffff)
        assert arg == (0xaa1303e0 if tag else 0xaa1403e0)
        assert cmd == (0x52800001 | tag << 5) and call == 0xd63f0200
        if tag == 0:
            assert word(image, start+24) == 0x36000040  # unhandled token
            assert dest(image, start+28) == 0x1126bc     # next token
        assert displaced == start+(24 if tag else 32)
        assert word(image, displaced) == word(original, pc) == op
        assert dest(image, displaced+4) == pc+4
        restored[pc:pc+4] = original[pc:pc+4]
        restored[start:displaced+8] = original[start:displaced+8]
    assert restored == original
    for offset in [CODE, END-1, 0x1164e50, 0x112780, 0x8fc7c, 0x22d8d4, 0x10eba0,
                   0x68+60, 0x470+60, *(s[0] for s in SITES)]:
        restored[offset] ^= 1
        try:
            check_layout(restored)
        except ValueError:
            pass
        else:
            raise AssertionError(f'accepted changed layout at {offset:#x}')
        restored[offset] ^= 1


def movie_paths(audit, log):
    root = 'resource/image_native/mini/movie/movie_'
    with gzip.open(audit,'rt',encoding='utf8') as f:
        paths = {row.split('\t')[2] for row in f if row.startswith('actual\tsupport\t'+root)
                 and row.split('\t')[2].endswith('.usm') and int(row.split('\t')[4]) > 32}
    assert len(paths) == 44 and sum(p.endswith('_1.usm') for p in paths) == 9
    if log:
        matches = {}
        for row in Path(log).read_text(encoding='utf8').splitlines():
            if 'event=movie_frames54 ok=1 ' not in row:
                continue
            d = dict(re.findall(r'(\w+)=([^ ]+)',row))
            if d['crid'] == d['parsed'] == '1':
                matches[d['form']] = (int(d['movie']),int(d['first']))
        assert matches['130200_m_r'] == (1,201)
        expected = {root+k+('_'+str(i) if i else '')+'.usm'
                    for k, (count, _) in matches.items() for i in range(count)}
        assert expected == paths, (expected-paths, paths-expected)
        print(f'{len(matches)} action/side records match the movie segments, including 130200_m_r at fi=201')
    return sorted(paths)


def main(game, audit=None, log=None):
    raw = Path(game).read_bytes()
    image = stage(raw)
    check_dispatch(previous(raw),image)
    print('CN92 V63: all five adapters, null and fallthrough branches and V62.1 restoration passed')
    with TemporaryDirectory() as tmp:
        binary = Path(tmp)/'frames'
        staged = Path(tmp)/'CN63'
        staged.write_bytes(image)
        args = [binary,staged]
        if audit:
            listing = Path(tmp)/'names'
            listing.write_text('\n'.join(movie_paths(audit,log)),encoding='utf8')
            args.append(listing)
        subprocess.run([os.environ.get('CXX','c++'),'-std=c++17','-Wall','-Wextra','-Werror',
                        Path(__file__).with_suffix('.cpp'),'-o',binary],check=True)
        subprocess.run(args,check=True)


if __name__ == '__main__':
    main(*sys.argv[1:])
