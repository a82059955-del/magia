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
    _stage(images, existing, install, gacha719(), 'V71.9 gacha PNGs')


def stage_selectable7111(images, existing, install):
    _stage(images, existing, install, SELECTABLE7111, 'V71.11 selection PNGs')
    _stage(images, existing, install, BUTTON7112, 'V71.12 disabled gacha button')


def _stage(images, existing, install, files, label):
    from cn_assets715 import UPDATE_PREFIX, _read, _update
    pending = {k: h for k, h in files.items()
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
    print(label, 'staged', need - len(pending), 'unresolved', len(pending))
    if pending:
        print('For original gacha images set MG_CN_UPDATE715 to the path of cn_offline_update.zip')


# The old index inventories GachaTop and History. These also include the
# piece picker, plus the anniversary compositions without the rate text.
SELECTABLE7111 = {
    'gacha/gacha_1569_card.png': '92db0f5fa7d4c1c4618985fae9d55426581685e3066a276e35d8cf56e3e7d15f',
    'gacha/gacha_1570_card.png': 'fbc4329dbed46e2250973369fe841605b7c52625d66a2fe0bf9bc67747e97ab1',
    'gacha/gacha_1571_card.png': '0f5e3cc69d92e5b4228007335832fb21aaf3754f35415147d92ec6ae0cccda5c',
    'gacha/gacha_1572_card.png': '54bd3c1aa7a38d033e6c28418f46ceb5bb4b8d8f77fa3e8be3d059cee64d88fc',
    'page/gacha/selectable/bg_memoria_name.png': 'ee7e08d9358c88d9529deda7c20b79ae9ab082efdc4050f1c31eba033f2ee931',
    'page/gacha/selectable/memoria_icon_skill.png': '6fe03574f445c552a56698156347268f57fc75ea49ccc5e2a6a708084688929c',
    'page/gacha/selectable/memoria_pop_title.png': 'da8f1214a96b9b2b3cbff71e5095c1e712767cf7e5250568eea6cdb36b6d3698',
}


# Only referenced by CSS on the unavailable state of a draw button.
BUTTON7112 = {
    'page/gacha/btn/gacha_btn_gray.png': '24817e8aef887beda1d7185ecbd219adf9569add89a082ed92291b139288bfb5',
}
