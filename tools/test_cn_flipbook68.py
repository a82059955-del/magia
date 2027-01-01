# SPDX-License-Identifier: GPL-3.0-only
"""Validate Stretch records and optional real trigger paths with cn_base_03.zip."""
import ctypes as c
import gzip
import json
from pathlib import Path
from struct import pack, unpack_from
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from test_cn_particle621 import assemble, build, chunks, integer, one
from test_cn_quest_effects521 import chunk, word

DRIVER = r"""
#include "MagiaFlipbook68.h"
int audit_file(const uint8_t *p, size_t size, const uint8_t *t, size_t tex_size,
               unsigned *summary){
    MG66ParticleAudit audit={0};
    uint8_t *out=NULL;
    size_t len=0;
    int status=mg66assemble((MG251Span){p,size},(MG251Span){t,tex_size},&out,&len,&audit);
    free(out);
    summary[0]=audit.flipbook;
    summary[1]=audit.stretch68;
    summary[2]=audit.invalid68;summary[3]=audit.rendered68;
    return status;
}
int classify(const uint8_t *p, size_t size, unsigned textures) {
    return mg68flipbook((MG251Span){p,size},textures);
}
"""


def synthetic(classify):
    fields = {
        'GmT': 3, 'GmTT': 3, 'TcDU': 1, 'TcDV': 1, 'bCL8': 1, 'MxCt': 20,
        'CrCt': 2, 'CrIv': 1, 'Lif': 10, 'LCRT': 2, 'CTNo': 0, 'PRNo': 1,
        'MVNo': -1, 'NMNo': -1, 'GmSX': .1, 'SxCt': .98, 'SxTv': .98,
    }

    def record(data):
        return chunk(b'tDPG', b''.join(
            chunk(k.encode()[::-1].ljust(4, b'\0'),
                  pack('<f', v) if isinstance(v, float) else word(v & 0xffffffff))
            for k, v in data))

    good = record(fields.items())
    assert classify(good, 3) == classify(record(reversed(list(fields.items()))), 3) == 1
    assert classify(good, 2) == -1
    assert classify(good + good, 3) == -1
    assert classify(record([*fields.items(), ('GmT', 3)]), 3) == -1
    for end in range(len(good)):
        assert classify(good[:end], 3) == -1
    assert classify(chunk(b'xxxx', good), 3) == 0
    for k, v in [('GmT', 1), ('TcDV', 2), ('PRNo', -1), ('MVNo', 0)]:
        assert classify(record({**fields, k: v}.items()), 3) == 0
    for k, v in [('SxTv', float('nan')), ('GmSX', float('inf')), ('LCRT', -2),
                 ('CTNo', 3), ('Lif', -1), ('TcDU', 0), ('CrIv', 0), ('CrCt', 21)]:
        assert classify(record({**fields, k: v}.items()), 3) == -1


def particles(pack_data):
    return {i: body for i, unit in enumerate(v for k, v in pack_data if k == 'Unit')
            for tag, body in chunks(unit) if tag == 'Ptcl'
            if any(a == 'PrV2' and integer(b) == 9 for a, b in chunks(body))}


def verify(lib, classify, archive, stem, expected, textures, triggers):
    prefix = 'madomagi/resource/image_native/mini/anime_v2/' + stem
    raw = archive.read(prefix + '_ef00.vfxb')
    side = archive.read(prefix + '_ef00.mobile.vfxt')

    def merged(modern):
        return list(chunks(one(chunks(assemble(lib, raw, side, modern)), 'Pack')))

    summary = (c.c_uint * 4)()
    assert lib.audit_file(raw, len(raw), side, len(side), summary) == 2
    assert list(summary) == [0, len(expected), 0, len(expected)], list(summary)
    before, after = merged(False), merged(True)
    original = particles(before)
    assert original.keys() == expected.keys()
    assert not particles(after)
    unchanged = {'SchT', 'Tmln', 'Tex', 'TexC'}
    assert [(k,v) for k,v in before if k in unchanged] == [(k,v) for k,v in after if k in unchanged]
    units = [v for k, v in after if k == 'Unit']
    prior = [v for k, v in before if k == 'Unit']
    assert len(prior) == len(units)
    # Native Mass exported by the same toolchain, in a sibling unit.
    mass = next(dict(chunks(v)) for u in units for k, v in chunks(u) if k == 'Ptcl'
                and 'TPlt' in dict(chunks(v)) and dict(chunks(v)).get('PrV1') == word(4)
                and dict(chunks(one(chunks(dict(chunks(v))['DatP']), 'MPDt'))).get('DTyp') != word(3))
    template = list(chunks(one(chunks(mass['DatP']), 'MPDt')))
    dds = [one(chunks(v), 'Data') for k, v in after if k == 'Tex']
    assert len(dds) == integer(one(after, 'TexC'))
    for unit, particle in original.items():
        data = one(chunks(particle), 'DatP')
        assert classify(data, len(dds)) == 1
        assert classify(data, max(textures)) == -1
        fields = dict(chunks(one(chunks(data), 'GPDt')))
        assert tuple(integer(fields[k]) for k in ('MxCt', 'CrCt', 'Lif')) == expected[unit]
        assert tuple(integer(fields[k]) for k in ('LCRT', 'CTNo', 'PRNo')) == textures
        assert [unpack_from('<II', dds[t], 12) for t in textures] == [(4, 128), (256, 64), (4, 128)]
        assert fields['SxCt'] == fields['SxTv'] == pack('<f', .98)
        other = lambda u: [(k,v) for k,v in chunks(u) if k != 'Ptcl']
        assert other(prior[unit]) == other(units[unit])
        fresh = list(chunks(one(chunks(units[unit]), 'Ptcl')))
        assert [(k,v) for k,v in fresh if k not in ('PrV1', 'TCo1', 'TPlt', 'DatP')] == [
            (k,v) for k,v in chunks(particle) if k not in ('PrV2', 'DatP')]
        assert one(fresh, 'PrV1') == word(4)
        for key, idx in zip(('TCo1','TPlt'), textures[1:]):
            channel = list(chunks(one(fresh, key)))
            assert [k for k,v in channel] == [k for k,v in chunks(mass[key])]
            assert one(channel, 'List') == bytes([idx])
            assert one(channel, 'bEbl') == word(1)
            assert one(channel, 'bL8') == word(key == 'TCo1')
            assert dict(chunks(one(channel, 'TxNo')))['PrVT'] == word(0)
        records = list(chunks(one(chunks(one(fresh, 'DatP')), 'MPDt')))
        assert [k for k,v in records] == [k for k,v in template] and len(records) == 137
        mp = dict(records)
        assert all(len(v) == 4 for k,v in records)
        assert all(mp[k] == word(n) for k,n in {
            'DTyp':3, 'CrPT':0, 'CrDT':7, 'bORD':1, 'bIfL':0, 'BPCt':1, 'bLA':1, 'FTyp':0,
        }.items())
        for dst, src in [('CrCt','MxCt'), ('Life','Lif'), ('LMin','GmLn'), ('LMax','GmLx'),
                         ('CrA1','IjR1'), ('CrA2','IjR2'), ('MSP1','IjE1'), ('MSP2','IjE2')]:
            assert mp[dst] == fields[src]
        slots, rate, life = expected[unit]
        assert mp['CrI3'] == pack('<f', 1/rate)
        assert slots == rate*life and mp['SIX1'] == mp['SIX2']
        assert 0 < unpack_from('<f', mp['SIY1'])[0] < unpack_from('<f', mp['SIX1'])[0]
        assert [integer(mp[f'CoF{i}']) for i in range(1,5)] == (
            [0,3,4,10] if life==25 else [0,6,7,19])
        assert mp['CoA1'] == mp['CoA4'] == word(0)
        assert all(.85 < unpack_from('<f', mp[k])[0] <= 1 for k in ('CoA2','CoA3'))

    # An added force in an otherwise matching record must not be silently dropped.
    original_pack = assemble(lib, raw, side, False)
    src = next(iter(original.values()))
    assert original_pack.count(src) == 1
    gravity = chunk(b'2YrG', word(0))
    assert src.count(gravity) == 1
    changed = src.replace(gravity, chunk(b'2YrG', pack('<f', .04)))
    extended = original_pack.replace(src, changed)
    test = assemble(lib, extended, b'', True)
    assert test.count(changed) == 1
    assert list(particles(list(chunks(one(chunks(test), 'Pack')))).values()) == [changed]

    # Preserve unrecognized source data for native handling and diagnostics.
    def opaque(modified, count):
        assert modified != original_pack
        result = assemble(lib, modified, b'', True)
        pending = particles(list(chunks(one(chunks(result), 'Pack'))))
        assert len(pending) == count and all(pending[i] == original[i] for i in pending)
    focus = prior[next(iter(original))]
    for tag, value in [(b'efiL', 101), (b'tSpL', 1), (b'dEpL', 1)]:
        old = chunk(tag, one(chunks(focus), tag[::-1].decode()))
        assert focus.count(old) == 1 and original_pack.count(focus) == 1
        opaque(original_pack.replace(focus, focus.replace(old, chunk(tag, word(value)))), 1)
    for t in textures:
        data = dds[t]
        broken = data[:28] + word(1) + data[32:]  # inconsistent mip count
        opaque(original_pack.replace(data, broken), len(original))

    cfg = json.loads(archive.read(prefix + '.vfxj').rstrip(b'\0'))
    skeleton = json.loads(gzip.decompress(archive.read(prefix + '.ExportJson.gz')).rstrip(b'\0'))
    events = {event for animation in skeleton['animation_data'] for mov in animation['mov_data']
              for bone in mov['mov_bone_data'] for f in bone['frame_data']
              for event in f.get('evt', '').split(',')}
    schedules = [integer(one(chunks(v), 'TlNo')) for k, v in after if k == 'SchT']
    timelines = [v for k, v in after if k == 'Tmln']
    units = [v for k, v in after if k == 'Unit']
    for name, trigger in triggers:
        assert 'vfx_' + name in events
        group, = (g for g in cfg['spark_gear_data'] if g['keyframe'] == name)
        assert any(e['trigger'] == trigger and e['name'] == stem + '_ef00.vfxb'
                   for e in group['ef_list'])
        timeline = timelines[schedules[trigger - 1]]
        parents = [integer(one(chunks(v), 'TgtI')) for k, v in chunks(timeline)
                   if k == 'TmlI' and integer(one(chunks(v), 'bEna'))]
        children = {integer(one(chunks(g), 'TgUI')) for parent in parents
                    for k, v in chunks(units[parent]) if k == 'Emit'
                    for tag, g in chunks(v) if tag == 'GeUI' and integer(one(chunks(g), 'bEbl'))}
        assert expected.keys() <= children
    print(stem, 'native Mass/Laser layouts, textures, fallback and trigger paths verified', triggers)


def main():
    with TemporaryDirectory() as tmp:
        lib = build(tmp, DRIVER)
        lib.classify.argtypes = (c.c_char_p, c.c_size_t, c.c_uint)
        lib.audit_file.argtypes = (c.c_char_p, c.c_size_t, c.c_char_p, c.c_size_t,
                                   c.POINTER(c.c_uint))

        def classify(data, textures):
            return lib.classify(data, len(data), textures)

        synthetic(classify)
        print('Stretch record classification passed')
        for supplied in sys.argv[1:]:
            with ZipFile(Path(supplied)) as archive:
                verify(lib, classify, archive, 'mini_105300_m_r',
                       {6: (49, 1, 49), 15: (125, 5, 25), 16: (50, 2, 25)}, (10, 9, 8), [('m02', 2)])
                verify(lib, classify, archive, 'mini_301300_d_r',
                       {35: (125, 5, 25)}, (43, 42, 41), [('d19', 19), ('d22', 22)])


if __name__ == '__main__':
    main()
