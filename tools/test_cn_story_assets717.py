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

from test_cn_alias52 import HARNESS, SRC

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


def publish(base, tmp):
    # Compile the same implementation and stamp checks as test_cn_alias52.
    source = (SRC / 'MagiaInventory.m').read_text()
    logic = source[source.index('enum { MGMovies52='):source.index('// Run the path publication pass')]
    runner = tmp / 'check'
    subprocess.run([os.environ.get('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', str(SRC),
                    '-x', 'c', '-', '-o', str(runner), '-lz'], check=True, text=True,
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
        else:
            assert final == decoded
    print('Preserved differing original exports:', sorted(distinct))
    return originals


def atlas(base, directory, name, checked):
    key = str(directory / name)
    data = plistlib.loads(base.read(key))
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


def audit(base, scenario, tmp):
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
            frames.update(atlas(base, directory, name, checked))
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
        if re.search(r'adv_eve_(1159|1191|1199)\.ExportJson$', key):
            print(key, motions, len(obj['config_file_path']), 'plists,', len(wanted), 'display names')
    print('Verified', len(plists), 'plists and', len(checked), 'image sources')
    print('Atlas exceptions:', len(warnings))
    for key, missing, frames in warnings:
        print(key, 'missing plists', missing, 'unmatched sprites', frames[:3])
    assert len(actions) == 202
    # Known declarations in base 06. Record them without masking new gaps.
    for key, missing, frames in warnings:
        if key == STORY + 'adv_eve_1164.ExportJson':
            assert not frames and missing == ['adv_eve_11642.plist']
        else:
            assert key == STORY + 'general/3008_captured.ExportJson' and not missing
            assert set(frames) <= {'3008_captured_bk.png', '3008_captured_texture00.png',
                                   '3008_captured_texture01.png', '3008_captured_texture02.png'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base06', type=Path)
    parser.add_argument('scenario', type=Path)
    args = parser.parse_args()
    with ZipFile(args.base06) as base, ZipFile(args.scenario) as scenario, tempfile.TemporaryDirectory() as tmp:
        audit(base, scenario, Path(tmp))


if __name__ == '__main__':
    main()
