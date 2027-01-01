# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_particles67.py [CN92 Android.apk] [update.zip | character folder | effect.vfxb ...]"""
from collections import Counter
import ctypes
from hashlib import sha256
from pathlib import Path
import re
from struct import unpack_from
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from cn_battle_v66 import stage
from cn_draws60 import _branch
import cn_particles67 as fx
import test_cn_particle621 as particles
from test_cn_quest_effects521 import chunk, word


def compare(cn, android):
    # Android scheduler, distance emission, GetValueInt, item and RNG.
    for lo, hi, digest in (
        (0x1107840, 0x1107914, '2004e16fe50b41dbd05a8eae59260e18e2174d6dbc65dbe197ed4338b7223a3e'),
        (0xeea020, 0xeea068, '0fd37196c29225c87e34659d20bbf39c9dc9505fd54159ef41c4536a738320e2'),
        (0xf02440, 0xf02460, 'af8688e65494ee53dbf4b1d49ca837c36ccb7bfe23af978ce98532a7065e37ca'),
        (0xf20f38, 0xf20f90, '23866a0c6fd86737a405056a5b26c4910733f0d6848f1546c1769f3870406074'),
        (0xf005e4, 0xf00680, '7e5e664be1ab6105ee6aa4c642f5acd0abea07798b42656a218ac8acced6405d'),
        (0xf00d14, 0xf00db8, '9e3c8e0ae90255c2034a29787a8c08abbeb35c75c45a18ec6cffe137d6e4afd1'),
    ):
        assert sha256(android[lo:hi]).hexdigest() == digest, hex(lo)

    base = bytes(cn)
    for location in [fx.START, *(lo for lo, hi, digest in fx.REGIONS)]:
        cn[location] ^= 1
        try:
            fx.apply(cn)
        except ValueError:
            pass
        else:
            raise AssertionError(f'Accepted unexpected CN code at {location:#x}')
        cn[location] ^= 1
        assert cn == base
    fx.apply(cn)

    def ins(pc):
        return unpack_from('<I', cn, pc)[0]

    for addr, target in ((0x2050, fx.ALLOC), (0x205c, fx.SIZE), (0x20c8, fx.ALLOC),
                         (0x20d8, fx.CTOR), (0x20f8, fx.LOAD), (0x2184, fx.GET)):
        assert ins(addr) == _branch(addr, target, True)
    pairs = ((0x496578, 0x2000, 0x2064), (0x49704c, 0x2080, 0x2114),
             (0x46d044, 0x2140, 0x219c), (0x466eac, 0x21c0, 0x21cc))
    for site, addr, back in pairs:
        assert ins(site) == _branch(site, addr)
        assert ins(back) == _branch(back, site+4)

    # Same marker, object size and bounds in both passes.
    def immediate(pc):
        return sum(((ins(pc+i*4) >> 5) & 65535) << (i*16) for i in (0, 1))
    assert immediate(0x2004) == int.from_bytes(b'ITeG', 'little')
    assert immediate(0x2024) == immediate(0x2090) == int.from_bytes(b'MC67', 'little')
    assert ins(0x204c) == ins(0x20c4) == 0x52800400
    assert ins(0x2018) >> 10 == ins(0x2084) >> 10 == 0x7100711f >> 10
    assert ins(0x2044) >> 10 == ins(0x20b0) >> 10 == 0x7100513f >> 10
    assert ins(0x20f4) == ins(0x497218)
    assert ins(0x20e4) == 0x3201018c and ins(0x2178) == 0x12007842
    assert ins(0x21a0) == ins(0x21d0) == 0x13003c42
    assert ins(0x21a4) == _branch(0x21a4, 0x46d048)
    assert ins(0x21d4) == _branch(0x21d4, 0x466eb0)
    assert unpack_from('<II', cn, 0x49718c) == (0x78624944, 0xb90001c4)
    # Copy two adjusted clocks and the third unchanged, preserving overshoot.
    assert unpack_from('<8I', cn, 0x2158) == (
        0xfd400281, 0xb9400a89, 0xb9000be9, 0xbd400d02,
        0x1e223802, 0x0e040442, 0x0e21d441, 0xfd0003e1)
    assert ins(0x2188) == _branch(0x2188, 0x2200)
    assert ins(0x2254) == _branch(0x2254, 0x218c)
    assert cn[0x222c:0x2250] == android[0xf00658:0xf0067c]
    assert cn[0x61df8c:0x61df94] == android[0x1107ee0:0x1107ee8]  # Shii's linear curve
    assert ins(0x2250) == unpack_from('<I', android, 0xf02454)[0] | 2
    assert ins(0x21c8) == unpack_from('<I', android, 0xeea054)[0]
    for site, _, _ in pairs:
        cn[site:site+4] = base[site:site+4]
    cn[0x49718c:0x497194] = base[0x49718c:0x497194]
    cn[fx.START:fx.END] = base[fx.START:fx.END]
    assert cn == base


EXTRA = r"""
int convert(uint8_t *p,size_t *n){return mg621particles(p,n);}
int unpack_model(const uint8_t *src,size_t n,uint8_t *dst,size_t size){
#ifdef __APPLE__
    return compression_decode_buffer(dst,size,src,n,NULL,COMPRESSION_LZ4_RAW);
#else
    return LZ4_decompress_safe((const char *)src,(char *)dst,(int)n,(int)size);
#endif
}
"""


def unpack_model(lib, data):
    # Inspect timing independently of the mobile textures. The LZ4 body
    # already consists of the Pack children, starting with Rev.
    fields = list(particles.chunks(data))
    if any(k == 'Pack' for k, v in fields):
        return data
    body = particles.one(fields, 'CMPS')
    magic, version, size, length = unpack_from('<4sIII', body)
    assert magic == b'PCPS' and version == 1 and length == len(body)-16
    assert 24 <= size <= 16777216 and not size % 4
    dst = ctypes.create_string_buffer(size+1)
    assert lib.unpack_model(body[16:], length, dst, size+1) == size
    assert dst.raw.startswith(b'.veR')
    return chunk(b'kcaP', dst.raw[:size])


def convert(lib, raw):
    buf = ctypes.create_string_buffer(raw)
    n = ctypes.c_size_t(len(raw))
    assert lib.convert(buf, ctypes.byref(n)) in (1, 2)
    return buf.raw[:n.value]


def real_effects(lib, source):
    if source.is_dir():
        for path in source.glob('mini_*.vfxb'):
            yield from real_effects(lib, path)
    elif source.suffix == '.vfxb':
        raw = source.read_bytes()
        model = unpack_model(lib, raw)
        side = source.with_suffix('.mobile.vfxt')
        if side.exists():
            tex = side.read_bytes()
            assembled = particles.assemble(lib, raw, tex, False)
            assert timelines(model) == timelines(assembled)
            assert convert(lib, assembled) == particles.assemble(lib, raw, tex, True)
        yield source.name, model
    else:
        with ZipFile(source) as z:
            for name in z.namelist():
                if re.search(r'/mini/anime_v2/mini_[^/]+\.vfxb$', name):
                    yield Path(name).name, unpack_model(lib, z.read(name))


def timelines(raw):
    def descend(data, tags):
        if not tags:
            yield list(particles.chunks(data))
        else:
            for tag, body in particles.chunks(data):
                if tag == tags[0]:
                    yield from descend(body, tags[1:])
    return list(descend(raw, ('Pack', 'Unit', 'Emit', 'GeTI')))


def inspect(lib, name, raw):
    after = convert(lib, raw)
    before_items, after_items = timelines(raw), timelines(after)
    assert len(before_items) == len(after_items)
    stats = Counter()
    for i, (src, dst) in enumerate(zip(before_items, after_items)):
        if any(k == 'GnCn' for k, _ in src) or not any(k == 'GCnt' for k, _ in src):
            assert src == dst
            continue
        value = particles.one(src, 'GCnt')
        if dst[0][0] == '76CM':
            assert dst[0][1] == value
            assert dst[1:] == [(k, v) for k, v in src if k != 'GCnt']
            stats['MC67_type_'+str(unpack_from('<I', value, 8)[0])] += 1
        elif any(k == 'GnCn' for k, _ in dst):
            stats['GnCn'] += 1
        else:
            raise AssertionError((name, i, 'unhandled GCnt', value[:256].hex()))
    print(name, 'timelines', len(before_items), dict(stats))


def exercise_values(lib, raw):
    # Put genuine ValueParameters from other fields into synthetic timeline
    # slots. This does not imply that each character uses every variant.
    counts = Counter()
    for found in re.finditer(b'TVrP'+word(4), raw):
        start = found.start()
        kind = unpack_from('<I', raw, start+8)[0]
        tag = raw[start+12:start+16]
        if kind > 3 or tag != (b'snoC', b'isaE', b'VuCF', b'pooL')[kind]:
            continue
        end = start + 20 + unpack_from('<I', raw, start+16)[0]
        if kind == 2:
            if raw[end:end+4] != b'RuCF':
                continue
            end += 8 + unpack_from('<I', raw, end+4)[0]
        value = raw[start:end]
        if kind == 0 and (b'TRoC'+word(4)+word(1)) not in value:
            continue

        def build(tag):
            fields = chunk(tag, value)+chunk(b'IDnG', word(0x3f800000))
            emit = chunk(b'timE', chunk(b'ITeG', fields))
            return chunk(b'kcaP', chunk(b'tinU', emit))
        got = convert(lib, build(b'tnCG'))
        assert got == build(b'MC67'), (kind, start, value[:64].hex())
        assert convert(lib, got) == got
        counts[kind] += 1
    return counts


if __name__ == '__main__':
    sources = [Path(s) for s in sys.argv[1:]]
    if not sources:
        raise SystemExit(__doc__)
    if sources[0].suffix not in ('.vfxb', '.zip', '.apk') and not sources[0].is_dir():
        if len(sources) < 2:
            raise SystemExit(__doc__)
        game = sources.pop(0)
        with ZipFile(sources[0]) as apk:
            compare(stage(game.read_bytes()), apk.read('lib/arm64-v8a/libmadomagi_native.so'))
        print('V67 CN92 SPFX sizing, load, sample and distance verified')
    with TemporaryDirectory() as tmp:
        lib = particles.build(tmp, EXTRA)
        lib.convert.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_size_t)]
        lib.unpack_model.argtypes = [ctypes.c_char_p, ctypes.c_size_t, ctypes.c_void_p, ctypes.c_size_t]
        totals = Counter()
        for source in sources:
            for name, raw in real_effects(lib, source):
                inspect(lib, name, raw)
                totals.update(exercise_values(lib, raw))
        print('Synthetic timeline slots with real parameter payloads', dict(totals))
