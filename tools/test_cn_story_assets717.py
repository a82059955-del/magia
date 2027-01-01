# SPDX-License-Identifier: GPL-3.0-only
"""Check the original event archives and run the production C importer in a temp directory."""
import argparse
import base64
from collections import defaultdict
import gzip
import json
import os
from pathlib import Path, PurePosixPath
import plistlib
import re
import subprocess
import tempfile
from zipfile import ZipFile
import zlib

from test_cn_alias52 import HARNESS, LIBS, SRC

STORY = 'resource/image_native/effect/story/'
ROOT = 'madomagi/' + STORY
PNG = b'\x89PNG\r\n\x1a\n'


def references(scenario):
    actions = defaultdict(set)
    scripts = 0
    for name in scenario.namelist():
        if '/adv/scenario_5/' not in name or not name.endswith('.json'):
            continue
        scripts += 1
        for group in json.loads(scenario.read(name))['story'].values():
            for frame in group:
                for row in frame.get('armatureList', []):
                    if row.get('filePath'):
                        key = row['filePath']
                        assert key.startswith(STORY) and '..' not in key
                        sequence = row.get('animation', [])
                        actions[key].update([sequence] if isinstance(sequence, str) else sequence)
    print(scripts, 'event scenarios,', len(actions), 'distinct exports')
    return actions


INTRO = STORY + 'adv_eve_1164.ExportJson'
FOG = STORY + 'general/3008_captured0.plist'


def atlas_inputs(base, tmp):
    for key in [FOG, FOG[:-6] + '.png'] + [
            INTRO.split('.')[0] + suffix for suffix in ('0.plist', '0.png', '1.plist', '1.png')]:
        (tmp / 'data' / key).write_bytes(base.read('madomagi/' + key))


def publish(base, tmp):
    # Compile the same implementation and stamp checks as test_cn_alias52.
    source = (SRC / 'MagiaInventory.m').read_text()
    logic = source[source.index('enum { MGMovies52='):source.index('// Run the path publication pass')]
    runner = tmp / 'check'
    subprocess.run([os.environ.get('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', str(SRC),
                    '-x', 'c', '-', '-o', str(runner), *LIBS], check=True, text=True,
                   input='#include "MagiaNative22.h"\n' + logic + HARNESS)
    (tmp / 'state').mkdir()
    (tmp / 'bundle').mkdir()
    for name in ('installed.plist', 'verified51.plist'):
        (tmp / 'state' / name).touch()
    exports = {}
    for name in base.namelist():
        if not re.fullmatch(ROOT + r'(?:general/)?[a-zA-Z0-9_.-]+\.ExportJson(?:\.gz)?', name):
            continue
        key = name.removeprefix('madomagi/')
        path = tmp / 'data' / key
        path.parent.mkdir(parents=True, exist_ok=True)
        body = base.read(name)
        path.write_bytes(body)
        if key.endswith('.gz'):
            exports[key[:-3]] = gzip.decompress(body).removesuffix(b'\0')
    originals = {k for k in exports if (tmp / 'data' / k).exists()}
    atlas_inputs(base, tmp)
    for expected in (len(exports)-len(originals), 0):
        result = subprocess.check_output([runner, 'story'], cwd=tmp, text=True).strip()
        print('Import made, kept, failed:', result)
        assert result == f'{expected} {len(exports)-expected} 0'
    distinct = []
    for key, decoded in exports.items():
        final = (tmp / 'data' / key).read_bytes()
        if key in originals:
            assert final == base.read('madomagi/' + key)
            if json.loads(decoded) != json.loads(final):
                distinct.append(key)
        elif key == INTRO:
            # Only remove the two redundant entries. Compare every other field.
            old = json.loads(decoded)
            for ext in ('plist', 'png'):
                field = 'config_file_path' if ext == 'plist' else 'config_png_path'
                assert old[field].pop() == 'adv_eve_11642.' + ext
            assert json.loads(final) == old
        else:
            assert final == decoded
    print('Preserved differing original exports:', sorted(distinct))
    return originals


def atlas(base, directory, name, checked, tmp):
    key = str(directory / name)
    local = tmp / 'data' / key.removeprefix('madomagi/')
    data = plistlib.loads(local.read_bytes() if local.is_file() else base.read(key))
    encoded = data.get('textureImageData')
    if encoded:
        raw = base64.b64decode(encoded) if isinstance(encoded, str) else encoded
        if raw.startswith((b"\x1f\x8b", b"x")):
            raw = zlib.decompress(raw, 47)
        assert raw.startswith((PNG, b"MM\x00*")), key
        checked.add(key)
    else:
        meta = data.get('metadata', {})
        texture = data.get('textureFileName') or meta.get('realTextureFileName') or meta.get('textureFileName')
        png = str(directory / (texture or name[:-6] + '.png'))
        if png not in checked:
            assert base.read(png).startswith(PNG), png
            checked.add(png)
    return set(data.get('frames', {}))


def audit(base, scenario, tmp, pixels=False):
    actions = references(scenario)
    originals = publish(base, tmp)
    checked, plists = set(), set()
    print('Referenced plain originals:', len(originals & actions.keys()))
    warnings = []
    for key, required in sorted(actions.items()):
        obj = json.loads((tmp / 'data' / key).read_bytes())
        motions = {m['name']: m['dr'] for a in obj['animation_data'] for m in a['mov_data']}
        assert required <= motions.keys(), (key, required - motions.keys())
        directory = PurePosixPath('madomagi/' + key).parent
        frames, absent = set(), []
        for name in obj['config_file_path']:
            if str(directory / name) not in base.NameToInfo:
                absent.append(name)
                continue
            frames.update(atlas(base, directory, name, checked, tmp))
            plists.add(str(directory / name))
        # In three legacy exports an unused alternative is listed on a
        # bone. Only require displays addressed by a motion's dI keyframes.
        selected = defaultdict(set)
        for animation in obj['animation_data']:
            for motion in animation['mov_data']:
                for track in motion.get('mov_bone_data', []):
                    for frame in track.get('frame_data', []):
                        selected[animation['name'], track['name']].add(frame.get('dI', 0))
        wanted = set()
        for armature in obj['armature_data']:
            for bone in armature.get('bone_data', []):
                indices = selected.get((armature['name'], bone['name']), {0})
                for i, sprite in enumerate(bone.get('display_data', [])):
                    if i in indices and sprite.get('displayType') == 0 and sprite.get('name'):
                        wanted.add(sprite['name'])
        if absent or wanted - frames:
            warnings.append((key, absent, sorted(wanted - frames)))
        if re.search(r'adv_eve_(1159|1164|1191|1199)\.ExportJson$', key):
            print(key, motions, len(obj['config_file_path']), 'plists,', len(wanted), 'display names')
    print('Verified', len(plists), 'plists and', len(checked), 'image sources')
    print('Atlas exceptions:', len(warnings))
    for key, missing, frames in warnings:
        print(key, 'missing plists', missing, 'unmatched sprites', frames[:3])
    assert len(actions) == 202
    assert not warnings, warnings
    if pixels:
        verify_fog_pixels(base, tmp)
    check_upgrade(base, tmp)


def verify_fog_pixels(base, tmp):
    """Check the atlas coordinates independently against two named, related sets."""
    from io import BytesIO
    from PIL import Image, ImageChops, ImageStat

    def sheet(name):
        return Image.open(BytesIO(base.read(ROOT + name))).convert('RGBA').getchannel('A')

    def cut(image, row):
        x, y = row['x'], row['y']
        return image.crop((x, y, x + row['width'], y + row['height']))

    alpha = sheet('general/3008_captured0.png')
    frames = plistlib.loads((tmp / 'data' / FOG).read_bytes())['frames']
    assert alpha.size == (2048, 2048) and cut(alpha, frames['3008_captured_bk.png']).getextrema() == (255, 255)
    covered = sum(ImageStat.Stat(cut(alpha, r)).sum[0] for r in frames.values())
    assert covered == ImageStat.Stat(alpha).sum[0]
    parts = [cut(alpha, frames[f'3008_captured_texture0{i}.png']) for i in range(3)]
    for path, stem in [('general/4000_darkmist0', '4000_darkmist'), ('ef_adv_040', 'ef_adv_04')]:
        names = plistlib.loads(base.read(ROOT + path + '.plist'))['frames']
        ref = sheet(path + '.png')
        for i in range(3):
            original = cut(ref, names[f'{stem}_texture0{i}.png'])
            error = [ImageStat.Stat(ImageChops.difference(part, original)).mean[0] for part in parts]
            assert error[i] < 3 and all(v > 36 for j, v in enumerate(error) if j != i), error
    print('3008 alpha coverage and both independent texture orders passed')


def check_upgrade(base, tmp):
    root = tmp / 'data'
    intro, fog = root / INTRO, root / FOG
    old = gzip.decompress(base.read('madomagi/' + INTRO + '.gz')).removesuffix(b'\0')
    raw = base.read('madomagi/' + FOG)
    corrected = (intro.read_bytes(), fog.read_bytes())
    assert (intro.parent / '.mg718-1164.original').read_bytes() == old
    assert (fog.parent / '.mg718-3008.original').read_bytes() == raw
    table = plistlib.loads(corrected[1])
    assert table['metadata'] == plistlib.loads(raw)['metadata']
    frames = table['frames']
    assert len(frames) == 4
    for name, expected in [('bk', (0, 0, 32, 32)), ('texture00', (0, 794, 1014, 758)),
                           ('texture01', (1016, 0, 1014, 758)), ('texture02', (0, 34, 1014, 758))]:
        row = frames['3008_captured_' + name + '.png']
        assert tuple(row[k] for k in ('x', 'y', 'width', 'height')) == expected
        assert (row['originalWidth'], row['originalHeight']) == expected[2:]
        assert not row['offsetX'] and not row['offsetY']
    def run():
        out = subprocess.check_output([tmp / 'check', 'story'], cwd=tmp, text=True)
        assert out.strip() == '0 294 0', out
        return intro.read_bytes(), fog.read_bytes()
    def stamps():
        return [(p.stat().st_ino, p.stat().st_mtime_ns) for p in (intro, fog)]
    stable = stamps()
    assert run() == corrected and stable == stamps()
    # Future pack adds the third atlas or changes the fog sheet. Restore
    # exactly the two originals. Leave scenario/img's other animation alone.
    other = root / 'resource/scenario/img/3008_captured' / fog.name
    other.parent.mkdir(parents=True)
    other.write_bytes(raw)
    third = intro.parent / 'adv_eve_11642.plist'
    third.write_bytes(b'present')
    png = fog.with_suffix('.png')
    sheet = png.read_bytes()
    png.write_bytes(sheet[:-1] + bytes([sheet[-1] ^ 1]))
    assert run() == (old, raw)
    # V71.7 installations already have the untrimmed export.
    third.unlink()
    png.write_bytes(sheet)
    assert run() == corrected and other.read_bytes() == raw
    assert not list((root / STORY).rglob('.mg718-????????-????????'))
    # Same-size user replacements and links must survive subsequent passes.
    custom = (old[:-1] + b' ', raw[:-1] + b' ')
    intro.write_bytes(custom[0])
    fog.write_bytes(custom[1])
    assert run() == custom
    fog.unlink()
    fog.symlink_to(other)
    assert run() == (custom[0], raw) and fog.is_symlink()
    assert (intro.parent / '.mg718-1164.original').read_bytes() == old
    assert (fog.parent / '.mg718-3008.original').read_bytes() == raw
    print('V71.8 atlas upgrade, idempotence, restoration and custom inputs passed')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base06', type=Path)
    parser.add_argument('scenario', type=Path)
    parser.add_argument('--pixels', action='store_true', help='Also compare fog alpha planes with Pillow')
    args = parser.parse_args()
    with ZipFile(args.base06) as base, ZipFile(args.scenario) as scenario, tempfile.TemporaryDirectory() as tmp:
        audit(base, scenario, Path(tmp), args.pixels)


if __name__ == '__main__':
    main()
