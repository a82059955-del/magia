# SPDX-License-Identifier: GPL-3.0-only
"""Test texture capacity with [CN92 Android.apk [cn_base_03.zip]]."""
import ctypes as c
from hashlib import sha256
from pathlib import Path
import struct
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import cn_texture68 as tex
from cn_battle_v67 import stage
from test_cn_particle621 import assemble, build, chunks, integer, one
from test_cn_quest_effects521 import chunk, word

WIDE = {'230100_d': 183, '390100_m': 157, '406100_d': 137, '406200_m': 140}
EXTRA = r"""
int encode(int16_t i, int model, unsigned count) {
    uint8_t out;
    return mg68index(i, model, count, &out) ? out : -1;
}
int count68(const uint8_t *p, size_t n) {
    unsigned count;
    return mg68textureCount((MG251Span){p,n}, &count) ? (int)count : -1;
}
"""


def boundaries(lib):
    lib.count68.argtypes = [c.c_char_p, c.c_size_t]
    lib.encode.argtypes = [c.c_int16, c.c_int, c.c_uint]
    for value in range(-129, 257):
        assert lib.encode(value, 0, 0xffffffff) == (value % 256 if -128 <= value < 128 else -1)
    for n in (0, 1, 127, 128, 129, 183, 253, 254, 255, 256, 512):
        count = chunk(b'CxeT', word(n))
        data = count + chunk(b'xeT\0', b'')*n
        assert lib.count68(data, len(data)) == (n if n <= 253 else -1)
        assert lib.count68(count+data, len(count+data)) == -1
        if n:
            assert lib.count68(data, len(data)-8) == -1
        assert lib.count68(data, len(data)-1) == -1
        if n > 253:
            continue
        for value in range(-129, 257):
            allowed = (0 <= value < n or -128 <= value < 0 and 256+value >= n)
            assert lib.encode(value, 0, n) == (value % 256 if allowed else -1)
            assert lib.encode(value, 1, n) == (value % 256 if -128 <= value < 128 else -1)


def readback(image, start, finish, registers, package=0):
    # Execute the emitted count and lookup blocks. Only the original label
    # lookup itself is treated as a boundary, before its first indexed read.
    regs = [0]*32
    for i, value in registers.items():
        regs[i] = value & 0xffffffff
    pc, carry = start, None
    for _ in range(25):
        if pc in finish:
            return pc, regs
        w, = struct.unpack_from('<I', image, pc)
        d, n, m = w & 31, w >> 5 & 31, w >> 16 & 31
        r, s = w >> 16 & 31, w >> 10 & 31
        if w >> 26 == 5:  # B
            pc += ((w & 0x3ffffff) ^ 0x2000000)*4 - 0x8000000
            continue
        if w == 0xb9404008:
            regs[8] = package
        elif w >> 22 in (0x53000000 >> 22, 0x33000000 >> 22):
            shift = 0 if s >= r else 32-r
            width = s-r+1 if s >= r else s+1
            mask = ((1 << width)-1) << shift
            value = (regs[n] << shift if shift else regs[n] >> r) & mask
            regs[d] = value if w >> 24 == 0x53 else value | (regs[d] & ~mask)
        elif w >> 22 == 0x2a000000 >> 22:
            regs[d] = regs[n] | regs[m] << s
        elif w >> 22 == 0x12000000 >> 22 and not r:
            regs[d] = regs[n] & ((1 << (s+1))-1)
        elif w == 0x3102003f:
            carry = regs[1]+128 > 0xffffffff
        elif w == 0x1a812121:
            regs[1] = regs[9] if carry else regs[1]
        elif w == 0x6b08003f:
            carry = regs[1] >= regs[8]
        elif w == 0x54000043:
            pc += 4 if not carry else 0
        else:
            raise AssertionError((hex(pc), hex(w)))
        pc += 4
    raise AssertionError('SPFX adapter failed to return')


def check_native(game, apk):
    with ZipFile(apk) as z:
        android = z.read('lib/arm64-v8a/libmadomagi_native.so')
    # Android GetTexture, GetTextureCount and static/animated Color::GetTextureNo.
    for a, b, digest in (
        (0xf16a8c, 0xf16b18, '456e7bf8f54665919fb920118cb6924ff454be915a7b2eda34decb57f285b450'),
        (0xf21358, 0xf21360, 'aaaf4dddc3ea969b253478d69e30804276430061fb118baef9c740b5550b8985'),
        (0xf02ee8, 0xf02f60, '013ff7d1a5fe676dad476ea2e338ba5ea329c154f84f8d69905d29e6882961fd'),
    ):
        assert sha256(android[a:b]).hexdigest() == digest
    image = stage(Path(game).read_bytes())
    base = bytes(image)
    for offset in [tex.START, *(r[0] for r in tex.REGIONS)]:
        image[offset] ^= 1
        try:
            tex.apply(image)
        except ValueError:
            pass
        else:
            raise AssertionError('Accepted modified CN92 layout')
        image[offset] ^= 1
        assert image == base
    tex.apply(image)
    assert image[0x490d7c:0x490db4] == base[0x490d7c:0x490db4]  # -2/-3 paths
    reads = ((0x48b864, 9), (0x48b89c, 10), (0x490e38, 22),
             (0x490eb4, 8), (0x49986c, 0))
    for count in range(254):
        for prior in (0, 0xffffffff, 0xaa5555aa):
            _, out = readback(image, 0x48da5c, {0x48da60}, {8:count, 9:prior})
            packed = out[9]
            assert out[8] == count
            assert (prior ^ packed) & ~(0x1fc0 | 1 << 27) == 0
            for pc, dst in reads:
                _, result = readback(image, pc, {pc+4}, {8:packed})
                assert result[dst] == count
                if pc < 0x490000:
                    assert result[8] == packed
        for pc, dst, length in ((0x48da64, 10, count*8), (0x48d250, 8, count)):
            _, out = readback(image, pc, {pc+4}, {8:count})
            assert out[dst] == length
        for index in (-257, -129, -128, -100, -4, -1, 0, 126, 127, 128, 182, 253, 255, 256, count-1, count):
            if index in (-2, -3):
                continue
            stop, out = readback(image, 0x490db4, {0x490dc4, 0x490dfc}, {1:index}, packed)
            expect = index % 256 if -128 <= index < 0 else index
            assert (stop == 0x490dc4) == (0 <= expect < count)
            if stop == 0x490dc4:
                assert out[1] == expect


def lists(pack, converted):
    for key, unit in pack:
        if key != 'Unit':
            continue
        for tag, particle in chunks(unit):
            if tag != 'Ptcl':
                continue
            for channel, fields in chunks(particle):
                if channel not in ('TCo1', 'TCo2', 'TCo3', 'TDs1', 'TDs2', 'TPlt', 'TNrm', 'TRef'):
                    continue
                for k, table in chunks(fields):
                    if k == ('List' if converted else 'Tbl'):
                        yield channel, tuple(table) if converted else struct.unpack(f'<{len(table)//2}h', table)


def check_real(lib, archive):
    with ZipFile(archive) as z:
        for ident, n in WIDE.items():
            stem = f'madomagi/resource/image_native/mini/anime_v2/mini_{ident}_r_ef00'
            raw, side = z.read(stem+'.vfxb'), z.read(stem+'.mobile.vfxt')
            before, after = [list(chunks(one(chunks(assemble(lib, raw, side, flag)), 'Pack')))
                             for flag in (False, True)]
            assert integer(one(after, 'TexC')) == n
            textures = [v for k, v in after if k == 'Tex']
            assert len(textures) == n and textures == [v for k, v in before if k == 'Tex']
            old, new = list(lists(before, False)), list(lists(after, True))
            assert old == new and max(i for _, seq in new for i in seq) == n-1
            print(ident, n, 'textures,', sum(len(seq) for _, seq in new), 'indices preserved')


if __name__ == '__main__':
    if len(sys.argv) not in (1, 3, 4):
        raise SystemExit(__doc__)
    if len(sys.argv) > 1:
        check_native(*sys.argv[1:3])
    with TemporaryDirectory() as tmp:
        lib = build(tmp, EXTRA)
        boundaries(lib)
        if len(sys.argv) == 4:
            check_real(lib, sys.argv[3])
    print('SPFX texture capacity OK')
