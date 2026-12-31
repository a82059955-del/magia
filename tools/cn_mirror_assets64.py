# SPDX-License-Identifier: GPL-3.0-only
"""Stage the missing Mirrors images through the regular V51/V55 web split."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile
from cn_split51 import safe
from cn_web_v17 import once

# Original PNGs from cn_offline_update.zip under the pack17 frontend tree.
# The archive is a build input only. The slim IPA contains the signed paths,
# lengths and digests. Existing same-content providers are selected by reuse55.
SOURCE = Path(__file__).resolve().parents[1] / 'original/cn-offline/Mirrors64.zip'
DIGEST = 'bdf585c2ec4ee13153e18800de3ba816df457d0bc9619394e1e3fd1a655469d7'


def images64():
    if sha256(SOURCE.read_bytes()).hexdigest() != DIGEST:
        raise ValueError('Unexpected V64 Mirrors image archive')
    with ZipFile(SOURCE) as images:
        if len(images.namelist()) != 101 or len(set(images.namelist())) != 101:
            raise ValueError('Invalid V64 Mirrors image count')
        for key in images.namelist():
            if not safe(key) or not key.startswith('resource/image_web/') or not key.endswith('.png'):
                raise ValueError('Invalid Mirrors image name')
            raw = images.read(key)
            if not raw.startswith(b'\x89PNG\r\n\x1a\n'):
                raise ValueError('Invalid Mirrors PNG ' + key)
            yield key, raw


def map_styles64(web):
    # These four styles point to non-existent variants of the shared arena
    # graphics. Use the paths already provided by the base web image tree.
    path = web / 'css/arena/ArenaCommon.css'
    old = 'event/arenaranking/common/rankC/emblem_null.png'
    path.write_text(once(path.read_text(encoding='utf8'), old,
                         'event/arenaranking/common/emblem/emblem_null.png'), encoding='utf8')
    path = web / 'css/event/arenaMission/EventArenaMissionStage.css'
    css = path.read_text(encoding='utf8')
    for tail in ('infinite_pt_max.png', 'matching/ranking_pt_base.png', 'matching/ranking_vs.png'):
        css = once(css, 'event/arenaMission/1006/' + tail, 'page/arena/' + tail)
    path.write_text(css, encoding='utf8')


def stage_images64(web):
    for key, raw in images64():
        target = web / key
        if target.is_symlink() or web.resolve() not in target.resolve().parents:
            raise ValueError('Invalid Mirrors image target ' + key)
        if target.exists():
            if not target.is_file() or target.read_bytes() != raw:
                raise ValueError('Recheck the newer Mirrors web image ' + key)
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw)


def verify_images64(ipa, prefix, split):
    for key, raw in images64():
        if split is None:
            if ipa.read(prefix + key) != raw:
                raise ValueError('Incorrect full Mirrors image ' + key)
            continue
        row = split['web'].get(key)
        if (not row or prefix + key in ipa.NameToInfo or row['path'] != 'magica/' + key
                or row['sha'] != sha256(raw).hexdigest() or row['bytes'] != len(raw)):
            raise ValueError('Missing or incorrectly bundled Mirrors image ' + key)
