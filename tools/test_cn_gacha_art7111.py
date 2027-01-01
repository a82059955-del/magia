# SPDX-License-Identifier: GPL-3.0-only
"""Read the actual animation and sprite references in 02, 03 and JS102. No extraction or network."""
from collections import Counter
import argparse
import os
import subprocess
from tempfile import TemporaryDirectory
import gzip
from io import BytesIO
import json
from pathlib import Path
import plistlib
from zipfile import ZipFile

from test_cn_particle621 import assemble, build, compare
from test_cn_spfx54 import build_driver

ROOT = 'madomagi/resource/image_native/'
DRAW = ROOT + 'scene/gacha_v2/'
MINI = ROOT + 'mini/anime_v2/'
PNG = b'\x89PNG\r\n\x1a\n'


def rig(read, prefix):
    model = json.loads(gzip.decompress(read(prefix + '.ExportJson.gz')).rstrip(b'\0'))
    atlas = set()
    for file in model['config_file_path']:
        conf = plistlib.loads(read(file))
        if 'frames' not in conf:
            # The two particle plists have embedded pixels, no loose PNG.
            assert conf['textureImageData'], file
            continue
        assert read(conf['metadata']['textureFileName']).startswith(PNG), file
        atlas.update(conf['frames'])
    textures = {t['name'] + '.png' for t in model['texture_data']}
    assert not textures - atlas, textures - atlas
    return model


def effects(read, original):
    # Reuse the real cold/warm iOS source selector, installer and rollback
    # driver. Its fixture calls the two directory handles anime[_v2].
    stats = Counter()
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        lib = build(root)
        driver = root / 'driver'
        build_driver(driver)
        dst, src, bundle = [root / path for path in ('anime', 'anime_v2', 'bundle')]
        for directory in (dst, src, bundle):
            directory.mkdir()
        for idx in [*range(8), 10]:
            name, side = 'Gacha_ef%02d.vfxb' % idx, 'Gacha_ef%02d.mobile.vfxt' % idx
            raw, tex = read(name), read(side)
            old = assemble(lib, raw, tex, False)
            new = assemble(lib, raw, tex, True)
            compare(old, new, stats)
            out = dst / name

            def stage(expected, operation='commit'):
                result = subprocess.check_output([driver, name, operation], cwd=root, text=True).strip()
                assert result == expected, (name, result, expected)

            (src / name).write_bytes(raw)
            (src / side).write_bytes(tex)
            (dst / side).write_bytes(tex)
            # targets43 uses independent atomic writes on fresh native installs.
            # Other installations have hard links or unmarked V71.10 outputs.
            for initial in (raw, None, old):
                if initial is None:
                    os.link(src / name, out)
                else:
                    out.write_bytes(initial)
                stage('written', 'rollback')
                assert out.read_bytes() == (raw if initial is None else initial)
                stage('written')
                assert out.read_bytes() == new and (src / name).read_bytes() == raw
                stage('cached')
                assert out.read_bytes() == new and (src / side).read_bytes() == tex
                out.unlink()
            # A private replacement must not be adopted just because sizes match.
            changed = old[:-1] + bytes([old[-1] ^ 1])
            out.write_bytes(changed)
            stage('skip')
            assert out.read_bytes() == changed
            out.unlink()
            # Legacy native-format inputs, even with a leftover texture file.
            native = original(name)
            (src / name).write_bytes(native)
            os.link(src / name, out)
            stage('skip')
            assert out.read_bytes() == native
        assert (stats['PrV2'], stats['Tbl'], stats['GCnt'], stats['DDS']) == (153, 239, 82, 113), stats
        print('Gacha SPFX: 9 files, 153 particles, 239 tables, 82 timeline counts, 113 textures, upgrade and rollback passed')


def check(base02, base03, update, staged):
    with ZipFile(update) as outer, ZipFile(BytesIO(outer.read('cn_js_delta_v2.zip'))) as js, ZipFile(base02) as base:
        files = {n[len(DRAW):] for n in js.namelist() if n.startswith(DRAW) and not n.endswith('/')}
        assert len(files) == 45
        read = lambda name: js.read(DRAW + name)
        if staged:
            for name in files:
                assert (staged / name).read_bytes() == read(name), name
        original = rig(lambda name: base.read(DRAW + name), 'Gacha')
        delta = rig(read, 'Gacha')
        assert original == delta
        moves = {m['name']: m for m in delta['animation_data'][0]['mov_data']}
        assert len(moves) == 16
        for name, event in [('GachaIN', 'whiteout'), ('Gacha', 'vfx_concentrated')]:
            assert any(f.get('evt') == event for bone in moves[name]['mov_bone_data'] for f in bone['frame_data'])
        for name in ('CardIN', 'CardMemoria', 'CardMemoriaRare', 'CardGem', 'CardGemRare',
                     'CardGift', 'CardGiftRare', 'CardOUT'):
            tracks = {b['name']: b['frame_data'] for b in moves[name]['mov_bone_data']}
            suffix = 'cardout' if name == 'CardOUT' else 'cardin'
            assert any(f['fi'] == 1 and f.get('evt') == 'vfx_' + suffix for f in tracks['event'])
            assert tracks['BGEnd00'][0]['dI'] == 0
            if suffix == 'cardin':
                assert next(f['fi'] for f in tracks['atri00'] if f['dI'] == 0) == (790 if name == 'CardIN' else 490)
        for idx in [*range(8), 10]:
            key = 'Gacha_ef%02d' % idx
            assert read(key + '.vfxj') == base.read(DRAW + key + '.vfxj')
            groups = json.loads(read(key + '.vfxj'))['spark_gear_data']
            expected = {'concentrated'} if idx == 10 else {'cardin', 'cardout'}
            if idx in (0, 1):
                expected.add('gem')
            assert {g['keyframe'] for g in groups} == expected
        effects(read, lambda name: base.read(DRAW + name))
        print('Gacha: 45 JS102 assets, 16 tracks, 9 effects, 6 atlases and two embedded textures passed')
    with ZipFile(base03) as base:
        read = lambda name: base.read(MINI + name)
        model = rig(read, 'mini_404600_r')
        assert model == json.loads(read('mini_404600_r.ExportJson').rstrip(b'\0'))
        assert len(model['texture_data']) == 139
        bones = {b['name']: b for b in model['armature_data'][0]['bone_data']}
        moves = {m['name']: m for m in model['animation_data'][0]['mov_data']}
        for name, duration in [('stance', 91), ('reaction', 121)]:
            assert moves[name]['dr'] == duration
            tracks = {b['name']: b for b in moves[name]['mov_bone_data']}
            for key in ('shadow', 'shadow2'):
                assert bones[key]['display_data'][0]['name'] == '404600r_parts_' + key + '.png'
                assert {f['dI'] for f in tracks[key]['frame_data']} == {0}
        print('404600: 139 textures, both shadow layers enabled in stance and reaction')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('base02', 'base03', 'js102'):
        parser.add_argument(key, type=Path)
    parser.add_argument('--staged', type=Path, help='optional updates43/resource/image_native/scene/gacha_v2')
    args = parser.parse_args()
    check(args.base02, args.base03, args.js102, args.staged)
