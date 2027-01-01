# SPDX-License-Identifier: GPL-3.0-only
"""Stage the original GachaTop and GachaHistory PNGs from update 17."""
from hashlib import sha256
import json
from zipfile import ZipFile

INDEX_SHA = '280e5069ed0d2048600ef3d04ece05815c396fefb0210a0cabe572ae94062383'


def gacha719():
    # GachaTop reads image_web/gacha, not the home carousel's banner/gacha.
    # Only exact names referenced by the schedules and templates in Web46,
    # Web48 and Android 1.8.9, excluding files already in the base volume.
    from cn_assets715 import ROOT
    raw = (ROOT / 'gacha719.json').read_bytes()
    if sha256(raw).hexdigest() != INDEX_SHA:
        raise ValueError('Unexpected gacha image index')
    return json.loads(raw)


def stage_gacha719(images, existing, install):
    from cn_assets715 import UPDATE_PREFIX, _read, _update
    pending = {k: h for k, h in gacha719().items()
               if k not in existing and not (images / k).exists()}
    need = len(pending)
    update = _update()
    # The event cache and the Android source supplement lack the pickup
    # artwork. Check the user's original ZIP even on a warm cache build.
    if pending and update and update.is_file():
        with ZipFile(update) as z:
            members = set(z.namelist())
            for key in list(pending):
                if UPDATE_PREFIX + key in members:
                    install(key, pending.pop(key), lambda name, h: _read(z, UPDATE_PREFIX + name, h))
    print('V71.9 gacha PNGs staged', need - len(pending), 'unresolved', len(pending))
    if pending:
        print('For original gacha images set MG_CN_UPDATE715 to the path of cn_offline_update.zip')
