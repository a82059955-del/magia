# SPDX-License-Identifier: GPL-3.0-only
"""Compare mini effects from android.apk, update.zip or character upload folders."""
import argparse
from collections import Counter
import ctypes as c
import gzip
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

INCLUDE = Path(__file__).resolve().parents[1] / 'original/cn-offline'
MITAMA = 'mini_121700_m_r'
HISTORIA = 'mini_150200_m_r'
SHII = 'mini_390200_m_r'
TYPES = {1: 10, 2: 5, 3: 3, 4: 9, 5: 8, 6: 7, 7: 6, 8: 12, 11: 2, 12: 4, 13: 13}
DRIVER = r"""
#include "MagiaQuestEffects521.h"
int assemble(int modern, const uint8_t *file, size_t n, const uint8_t *side, size_t m,
             uint8_t **out, size_t *len) {
    MG251Span data = {file, n}, tex = {side, m};
    return modern ? mg621assemble(data, tex, out, len) : mg251assemble(data, tex, out, len);
}
void release(uint8_t *p) { free(p); }
"""


def build(tmp, extra=''):
    path = Path(tmp) / 'particle.so'
    link = ['-dynamiclib', '-lcompression'] if sys.platform == 'darwin' else ['-shared', '-l:liblz4.so.1']
    subprocess.run([os.getenv('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-fPIC', '-I', INCLUDE,
                    '-x', 'c', '-', '-o', path, *link, '-lz'], input=DRIVER+extra, text=True, check=True)
    lib = c.CDLL(str(path))
    lib.assemble.argtypes = [c.c_int, c.c_char_p, c.c_size_t, c.c_char_p, c.c_size_t,
                             c.POINTER(c.c_void_p), c.POINTER(c.c_size_t)]
    lib.release.argtypes = [c.c_void_p]
    lib.release.restype = None
    return lib


def assemble(lib, raw, side, modern):
    ptr, n = c.c_void_p(), c.c_size_t()
    status = lib.assemble(modern, raw, len(raw), side, len(side), c.byref(ptr), c.byref(n))
    try:
        if not modern and status == 1:
            assert not ptr.value and not n.value
            return raw
        assert status == 2 and ptr.value and n.value, (modern, status, n.value)
        return c.string_at(ptr, n.value)
    finally:
        lib.release(ptr)


def chunks(data):
    # Preserve duplicate fields and their order, especially repeated Ptcl in a Unit.
    pos = 0
    while pos < len(data):
        code, length = struct.unpack_from('<4sI', data, pos)
        start = pos + 8
        pos = start + ((length + 3) & ~3)
        assert pos <= len(data), (code, pos, len(data))
        yield code[::-1].lstrip(b'\0').decode('ascii'), data[start:start+length]


def one(fields, tag):
    value, = (v for key, v in fields if key == tag)
    return value


def integer(data):
    return struct.unpack('<i', data)[0]


def check_vertices(before, after):
    assert len(before) == len(after) > 0 and len(before) % 48 == 0
    for off in range(0, len(before), 48):
        assert before[off:off+24] == after[off:off+24]
        uv = struct.unpack_from('<12h', before, off+24)
        # Halfway UVs round away from zero, including negative coordinates.
        expected = tuple((1 if v >= 0 else -1) * int(abs(v) * 1000 / 8192 + .5) for v in uv)
        assert struct.unpack_from('<12h', after, off+24) == expected, off


def compare(before, after, stats, parent='file', kind=None):
    old, new = list(chunks(before)), list(chunks(after))
    if parent == 'GeTI' and new and new[0][0] == '76CM':
        assert new[0][1] == one(old, 'GCnt')
        assert new[1:] == [(k, v) for k, v in old if k != 'GCnt']
        stats['dynamic'] += 1
        return
    if parent == 'Ptcl':
        kind = next((integer(v) for k, v in old if k == 'PrV2'), None)
        if kind == 4:
            bill = one(old, 'Bill')
            assert one(chunks(one(new, 'DatP')), 'Bill') == bill
            assert not any(k == 'Bill' for k, _ in new)
            old = [(k, v) for k, v in old if k != 'Bill']
            stats['Quad'] += 1
    if parent == 'DatP' and kind == 4:
        new = [(k, v) for k, v in new if k != 'Bill']
    for (key, src), (target, dst) in zip(old, new, strict=True):
        if parent == 'Ptcl' and key == 'PrV2':
            assert target == 'PrV1' and integer(dst) == TYPES[integer(src)]
            stats['PrV2'] += 1
        elif (parent == 'texture' and key == 'Tbl') or (parent == 'DatP' and kind == 2 and key == 'List'):
            values = struct.unpack(f'<{len(src)//2}h', src)
            assert all(-128 <= x <= (127 if key == 'List' else 252) for x in values)
            assert target == 'List' and dst == bytes(x & 255 for x in values)
            stats[key] += 1
        elif parent == 'GeTI' and key == 'GCnt':
            fields = list(chunks(src))
            assert integer(one(fields, 'PrVT')) == 0
            constant = list(chunks(one(fields, 'Cons')))
            assert all(integer(one(constant, k)) == 0 for k in ('CoRS', 'CoRG', 'CoRT'))
            assert target == 'GnCn' and integer(dst) == struct.unpack('<f', one(constant, 'CoVl'))[0]
            stats['GCnt'] += 1
        elif parent in ('DatP', 'Mdl') and key in ('V2R', 'V2L'):
            assert target == ('Vx' if parent == 'Mdl' else 'Vtx') + key[-1]
            check_vertices(src, dst)
            stats[parent + 'Vertices'] += len(src) // 48
        else:
            assert key == target, (parent, key, target)
            if parent == 'Ptcl' and key in ('TCo1', 'TCo2', 'TCo3', 'TDs1', 'TDs2', 'TPlt', 'TNrm', 'TRef'):
                compare(src, dst, stats, 'texture')
            elif (parent, key) in (('file', 'Pack'), ('Pack', 'Unit'), ('Pack', 'Mdl'),
                                   ('Unit', 'Ptcl'), ('Ptcl', 'DatP'), ('Unit', 'Emit'), ('Emit', 'GeTI')):
                stats[key] += 1
                compare(src, dst, stats, key, kind)
            else:
                # Includes timelines, mesh indices, VxER, texture selectors and every DDS byte.
                assert src == dst, (parent, key, len(src), len(dst))
                if parent == 'Pack' and key == 'Tex':
                    assert one(chunks(dst), 'Data').startswith(b'DDS ')
                    stats['DDS'] += 1


def check_pair(lib, name, raw, side):
    before = assemble(lib, raw, side, False)
    after = assemble(lib, raw, side, True)
    stats = Counter()
    compare(before, after, stats)
    pack = list(chunks(one(chunks(after), 'Pack')))
    assert stats['Ptcl'] and stats['DDS'] == integer(one(pack, 'TexC')) > 0
    assert stats['Unit'] == integer(one(pack, 'UniC'))
    assert stats['Mdl'] == integer(one(pack, 'MdlC'))
    print(name, f'{len(before)} -> {len(after)} bytes', dict(stats))
    return pack, stats


def read_upload(folder, prefix):
    # The upload may carry a duplicate number before either part of a compound suffix.
    files = {}
    for p in sorted(folder.glob(prefix + '*')):
        if not p.is_file():
            continue
        name = re.sub(r' \d+(?=\.)', '', p.name)
        data = p.read_bytes()
        assert files.setdefault(name, data) == data, f'Conflicting copies of {name}'
    return files


def check_uploads(lib, folder):
    shii = read_upload(folder, SHII)
    if shii:
        stem = SHII + '_ef00'
        pack, stats = check_pair(lib, stem, shii[stem + '.vfxb'], shii[stem + '.mobile.vfxt'])
        assert stats['GeTI'] == stats['dynamic'] == 2
        items = [list(chunks(item)) for tag, unit in pack if tag == 'Unit'
                 for k, emit in chunks(unit) if k == 'Emit'
                 for field, item in chunks(emit) if field == 'GeTI']
        assert [integer(one(item, 'TgtI')) for item in items] == [0, 1]
        for item in items:
            assert [integer(one(item, k)) for k in ('StFr', 'EdFr', 'GnIv', 'GnDI')] == [0, 15, 3, 0]
            value = list(chunks(one(item, '76CM')))
            assert integer(one(value, 'PrVT')) == 1
            curve = list(chunks(one(value, 'Easi')))
            assert [integer(one(curve, k)) for k in ('EasC', 'EaPr', 'EaPo')] == [0, 0, 0]
            assert [struct.unpack('<f', one(curve, k))[0] for k in
                    ('EaTO', 'EaTL', 'EaVS', 'EaVE', 'EaRS', 'EaRE')] == [0, 40, .5, 10, 0, 0]
    historia = read_upload(folder, HISTORIA)
    if historia:
        stem = HISTORIA + '_ef00'
        _, stats = check_pair(lib, stem, historia[stem + '.vfxb'], historia[stem + '.mobile.vfxt'])
        assert (stats['Ptcl'], stats['PrV2'], stats['Tbl'], stats['List'], stats['Mdl']) == (93, 93, 205, 7, 7)
        assert (stats['MdlVertices'], stats['DatPVertices'], stats['Quad'], stats['DDS']) == (1892, 5959, 10, 47)
        assert stats['GCnt'] == 21
    files = read_upload(folder, MITAMA)
    if not files:
        # The suite also accepts a separate movement-only folder for test_cn_attack63.
        assert historia or shii or any(p.is_file() for p in folder.glob('mini_113300_r*.ExportJson.gz')), \
            f'No supported character pair or Rabi movement in {folder}'
        return
    stem = MITAMA + '_ef00'
    pack, stats = check_pair(lib, stem, files[stem + '.vfxb'], files[stem + '.mobile.vfxt'])
    assert (stats['Ptcl'], stats['PrV2'], stats['Tbl'], stats['List'], stats['Mdl']) == (88, 88, 218, 5, 4)
    assert (stats['MdlVertices'], stats['DatPVertices'], stats['Quad'], stats['DDS']) == (5064, 3161, 47, 87)
    export = json.loads(gzip.decompress(files[MITAMA + '.ExportJson.gz']).rstrip(b'\0'))
    groups = json.loads(files[MITAMA + '.vfxj'].rstrip(b'\0'))['spark_gear_data']
    bones = {b['name'] for a in export['armature_data'] for b in a['bone_data']}
    moves = {m['name']: m for a in export['animation_data'] for m in a['mov_data']}
    events = Counter((move, frame['fi'], event) for move, animation in moves.items()
                     for track in animation['mov_bone_data'] for frame in track['frame_data']
                     for event in frame.get('evt', '').split(',') if event.startswith('vfx_m'))
    starts = {
        ('action_in', 1): [1, 2, 24], ('action_in', 61): [3, 4, 5, 6],
        ('bg', 1): [7], ('OUT00', 1): [8, 10, 11, 12, 13], ('OUT00', 151): [9],
        ('OUT00', 330): [14, 15, 16], ('OUT00', 570): [22, 23],
        ('smoke', 1): [17], ('soul', 1): [18], ('drain', 1): [19],
        ('explosion', 1): [20], ('hit', 1): [21], ('front', 1): [25],
    }
    expected = Counter((move, frame, f'vfx_m{i:02}') for (move, frame), ids in starts.items() for i in ids)
    expected.update(('OUT00', 670, f'vfx_m{i:02}_stop') for i in (8, 10, 11))
    assert events == expected, (events - expected, expected - events)
    assert sorted(g['keyframe'] for g in groups) == [f'm{i:02}' for i in range(1, 26)]
    for group in groups:
        item, = group['ef_list']
        key = group['keyframe']
        assert key == f"m{item['trigger']:02}"
        assert item['bone'] == key + '_0' and item['parent_bone'] in bones
        assert item['name'] == stem + '.vfxb'
    units = [list(chunks(v)) for k, v in pack if k == 'Unit']
    names = [one(u, 'Name').rstrip(b'\0').decode('cp932') for u in units]
    schedules = [integer(one(chunks(v), 'TlNo')) for k, v in pack if k == 'SchT']
    timelines = [list(chunks(v)) for k, v in pack if k == 'Tmln']
    for trigger, label in ((1, 'BlackBG'), (2, '2_Fire'), (7, '7_OUTBG'),
                           (8, '8_Fire'), (9, '9_Fire_Throw'), (18, '18_Enemy_Moya')):
        number = schedules[trigger-1]
        assert 0 <= number < len(timelines)
        targets = [integer(one(chunks(v), 'TgtI')) for k, v in timelines[number] if k == 'TmlI']
        assert names.index(label) in targets, (trigger, label)
    for name, kind in [('BlackBG', 9), ('BlackShadow', 9), ('shockwave_fire', 9),
                       ('charge_core', 13), ('Drain_particle', 4)]:
        unit = units[names.index(name)]
        assert integer(one(chunks(one(unit, 'Ptcl')), 'PrV1')) == kind, name
    print('Mitama: 25 animation triggers and bone bindings, background, fire and drain passed')


def check_archive(lib, source):
    with ZipFile(source) as z:
        models = sorted(n for n in z.namelist() if re.search(r'/mini/anime_v2/mini_[^/]+\.vfxb$', n))
        assert models, source
        for model in models:
            stem = model[:-5]
            check_pair(lib, Path(stem).name, z.read(model), z.read(stem + '.mobile.vfxt'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('inputs', type=Path, nargs='*')
    args = parser.parse_args()
    if not args.inputs:
        parser.exit(message='Real particle tests skipped. Supply an APK, update ZIP or character folder.\n')
    with TemporaryDirectory() as tmp:
        lib = build(tmp)
        for source in args.inputs:
            if source.is_dir():
                check_uploads(lib, source)
            else:
                check_archive(lib, source)
