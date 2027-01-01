# SPDX-License-Identifier: GPL-3.0-only
"""Check integer Mass keys against Android's filtered LCRT [cn_base_03.zip]."""
import ctypes as c
import struct
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from test_cn_particle621 import assemble, build, chunks, integer, one

DRIVER = r"""
#include "MagiaRamp68.h"
int ramp(const uint8_t *p,size_t n,unsigned life,unsigned *frames,float *rgba){
    return mg68ramp((MG251Span){p,n},life,frames,(float (*)[4])rgba);
}
"""


def fixture():
    dds = bytearray(2940)
    struct.pack_into('<4s7I', dds, 0, b'DDS ', 124, 0x21007, 4, 128, 0, 0, 8)
    struct.pack_into('<9I', dds, 76, 32, 65, 0, 32, 0xff0000, 0xff00, 255, 0xff000000, 0x40100a)
    for x in range(128):
        a = int(255 * max(0, min(x / 16, (50 - x) / 34)) + 0.5)
        for row in range(4):
            struct.pack_into('4B', dds, 128 + 512 * row + 4 * x, 254, 255, 255, a)
    return bytes(dds)


def verify(lib, data, life):
    f, rgba = (c.c_uint * 4)(), (c.c_float * 16)()
    assert lib.ramp(data, len(data), life, f, rgba) == 1
    assert 0 == f[0] < f[1] < f[2] < f[3] < life
    if life in (25, 49):
        assert list(f) == ([0, 3, 4, 10] if life == 25 else [0, 6, 7, 19])
    for i in range(0, 16, 4):
        assert rgba[i] == rgba[i+1] == 1 and abs(rgba[i+2] - 254/255) < 1e-6
    a = rgba[3::4]
    assert a[0] == a[3] == 0
    texels = data[131:640:4]
    for frame in range(life):
        # Android's linear/clamp sample at normalized particle age.
        pos = min(127., max(0., frame / life * 128 - .5))
        x, w = int(pos), pos - int(pos)
        source = ((1-w)*texels[x] + w*texels[min(x+1, 127)]) / 255
        if frame in f[1:3]:
            assert abs(source - a[list(f).index(frame)]) < 1e-6
        # CN Mass::GetSourceColor uses linear segments and holds key four.
        value = a[3]
        for i in range(3):
            if f[i] <= frame < f[i+1]:
                value = a[i] + (a[i+1]-a[i])*(frame-f[i])/(f[i+1]-f[i])
        assert abs(source - value) < {25: .020, 49: .028}.get(life, .10)


def synthetic(lib):
    data = fixture()
    for life in range(12, 121):
        verify(lib, data, life)
    f, rgba = (c.c_uint * 4)(), (c.c_float * 16)()
    for life in [0, 11, 121, 0xffffffff]:
        assert lib.ramp(data, len(data), life, f, rgba) == 0
    for n in [0, 127, 128, 2176, len(data)-1]:
        assert lib.ramp(data[:n], n, 25, f, rgba) == 0
    for offset in [0, 4, 8, 12, 16, 20, 24, 28, 76, 80, 84, 88, 92, 96, 100, 104, 108, 112, 2175]:
        bad = bytearray(data)
        bad[offset] ^= 1
        assert lib.ramp(bytes(bad), len(bad), 25, f, rgba) == 0
    for offset in [128, 131, 131+4*16, 131+4*50, 131+4*127]:
        bad = bytearray(data)
        for row in range(4):
            bad[offset + row*512] ^= 64
        assert lib.ramp(bytes(bad), len(bad), 49, f, rgba) == 0
    assert not any(f) and not any(rgba)


def real(lib, archive):
    for stem, expected in [('105300_m', {6: 49, 15: 25, 16: 25}), ('301300_d', {35: 25})]:
        base = 'madomagi/resource/image_native/mini/anime_v2/mini_' + stem + '_r_ef00'
        raw, side = archive.read(base+'.vfxb'), archive.read(base+'.mobile.vfxt')
        pack = list(chunks(one(chunks(assemble(lib, raw, side, False)), 'Pack')))
        dds = [one(chunks(v), 'Data') for k, v in pack if k == 'Tex']
        units = [v for k, v in pack if k == 'Unit']
        for index, life in expected.items():
            pt = one(chunks(units[index]), 'Ptcl')
            gp = dict(chunks(one(chunks(one(chunks(pt), 'DatP')), 'GPDt')))
            assert integer(gp['Lif']) == life
            verify(lib, dds[integer(gp['LCRT'])], life)


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        lib = build(tmp, DRIVER)
        lib.ramp.argtypes = [c.c_char_p, c.c_size_t, c.c_uint, c.POINTER(c.c_uint), c.POINTER(c.c_float)]
        synthetic(lib)
        if len(sys.argv) > 1:
            with ZipFile(sys.argv[1]) as z:
                real(lib, z)
    print('LCRT integer-frame sampling and profile checks passed')
