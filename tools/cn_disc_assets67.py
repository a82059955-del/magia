# SPDX-License-Identifier: GPL-3.0-only
"""Supply missing quest frames through the native 15-pack/delta resolver."""
from hashlib import sha256
import json
from pathlib import Path
import plistlib

TEXTURE = 'quest_diagonal67.png'
ROOT = 'resource/image_native/bg/quest/'
FILES = (ROOT + TEXTURE, ROOT + 'quest_diagonal67.plist')
ART = Path(__file__).resolve().parents[1] / 'original/cn-offline/Quest67' / TEXTURE
DIGEST = '52a5c3cd3f32a923d3a477361144d18362babc8fd08863780a80604503604574'
# Four lossless, unrotated rectangles from the supplied 1.8.5 quest_image0.
# Positions here are their coordinates in the compact 256 x 256 atlas.
FRAMES = {
    'ui_command_tx_07.png': (2, 2, 128, 72),
    'ui_command_tx_08.png': (2, 76, 128, 72),
    'qus_command_blast_s.png': (2, 150, 56, 56),
    'qus_command_blast_b.png': (60, 150, 56, 56),
}


def catalogue(app):
    present = set()
    for i in (0, 1):
        path = app / f'package/quest/quest_image{i}.plist'
        if not path.is_file() or not path.with_suffix('.png').is_file():
            continue
        if path.is_symlink() or path.with_suffix('.png').is_symlink() or app.resolve() not in path.resolve().parents:
            raise ValueError('Linked quest atlas')
        try:
            frames = plistlib.loads(path.read_bytes())['frames']
        except (KeyError, ValueError, TypeError, plistlib.InvalidFileException):
            # An unrecognized catalogue cannot prove availability. The native
            # loader checks the live sprite cache before opening the supplement.
            continue
        if isinstance(frames, dict):
            present.update(k for k in FRAMES if isinstance(frames.get(k), dict))
    return present


def stage_icons67(app):
    app = Path(app)
    present = catalogue(app)
    frames = {}
    for key, (x, y, w, h) in FRAMES.items():
        if key in present:
            continue
        size = '{%d,%d}' % (w, h)
        frames[key] = dict(frame='{{%d,%d},%s}' % (x, y, size), rotated=False,
                           sourceSize=size, offset='{0,0}', sourceColorRect='{{0,0},%s}' % size)
    if not frames:
        return {}
    metadata = dict(format=2, textureFileName=TEXTURE, realTextureFileName=TEXTURE, size='{256,256}')
    png = ART.read_bytes()
    if sha256(png).hexdigest() != DIGEST:
        raise ValueError('Incorrect V67 diagonal atlas')
    files = {FILES[0]: png, FILES[1]: plistlib.dumps(dict(metadata=metadata, frames=frames))}
    folder = app
    for part in Path(ROOT).parts:
        folder = folder / part
        if folder.is_symlink():
            raise ValueError('Linked V67 resource folder')
        folder.mkdir(exist_ok=True)
    for key, data in files.items():
        path = app / key
        if path.is_symlink() or (path.exists() and path.read_bytes() != data):
            raise ValueError('Conflicting staged resource ' + key)
        if not path.exists():
            with path.open('xb') as out:
                out.write(data)
    print('V67 supplemental quest frames', sorted(frames))
    return files


def verify_icons67(ipa, prefix, files, slim):
    if not files:
        return
    if slim:
        native = json.loads(ipa.read(prefix + 'offline-web/resources51.json'))['native']
    for key, data in files.items():
        if slim:
            row = native.get(key, {})
            if (prefix + key in ipa.NameToInfo or row.get('sha') != sha256(data).hexdigest()
                    or row.get('bytes') != len(data) or row.get('source') not in ('base', 'delta')):
                raise ValueError('Missing V67 external resource ' + key)
        elif ipa.read(prefix + key) != data:
            raise ValueError('V67 comparison resource mismatch ' + key)
