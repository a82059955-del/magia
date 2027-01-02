# SPDX-License-Identifier: GPL-3.0-only
"""Verify pack 17 images, V51 split compatibility and actual loopback reads."""
import argparse
import ctypes as c
import os
from pathlib import Path
import socket
import subprocess
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

import cn_assets715 as art
from cn_gacha719 import BUTTON7112, SELECTABLE7111, gacha719
from cn_editor711 import stage_editor711
from cn_split51 import WEB, UP, sha, stage51, verify51

# Unique image_missing paths on the two V71.4 event screens.
MISSING = {
    'item/event/event_singleraid_1061_exchange_1.png', 'page/quest/questBattle/bg_serif_2.png',
    *('event/accomplish/common/' + s + '.png' for s in (
        'event_item_bg_w', 'bg_progress_gauge_a', 'deck/bg_deck_formation_accomplish',
        'deck/bg_formation_accomplish_s_02', 'enemyDetail/wave_num_diagonal')),
    *('event/singleraid/common/quest/' + s + '.png' for s in (
        'area_mission_gauge_c', 'area_mission_gauge_l', 'area_mission_gauge_r',
        'bg_area_mission', 'bg_area_mission_gauge', 'bg_icon_area_mission',
        'bg_quest_battle', 'bg_title_a', 'bg_title_header', 'point_frame_pink',
        'icon_area_mission_clear_a', 'icon_area_mission_clear_text_a', 'icon_area_mission_notclear_a')),
}
# Missing in the V71.6 log and in a historical 1191 web session.
GACHA = {'banner/gacha/gachabanner_%04d_m.png' % i for i in
         (*range(883, 890), 892, 899, 1418, 1426, 1427, 1530, 1531, 1540, 1541,
          *range(1554, 1560), 1569, 1570)}
NEWS = {'banner/announce/banner_%04d_m.png' % i for i in (661, 667, 669)}
IMAGE = 'resource/image_web/'


def http(root, web, expected):
    library = root / 'web.so'
    subprocess.run([os.getenv('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-shared', '-fPIC',
                    str(art.ROOT.parent / 'MagiaWebHTTP.c'), '-o', str(library)], check=True)
    serve = c.CDLL(str(library)).magiaWebServe
    serve.argtypes = [c.c_int, c.c_int, c.c_char_p, c.POINTER(c.c_char_p)]
    fd = os.open(web.parent, os.O_RDONLY)
    try:
        for key in sorted(MISSING | ((GACHA | NEWS) & set(expected))):
            client, server = socket.socketpair()
            with client, server:
                request = ('GET /magica/' + IMAGE + key + '?v=715 HTTP/1.1\r\n'
                           'Host: 127.0.0.1:8982\r\nCookie: mg14=test\r\n\r\n')
                client.sendall(request.encode('ascii'))
                kind = c.c_char_p()
                assert serve(server.fileno(), fd, b'test', c.byref(kind)) == 200, key
                server.shutdown(socket.SHUT_WR)
                with client.makefile('rb') as data:
                    head, raw = data.read().split(b'\r\n\r\n', 1)
                assert b'Content-Type: image/png' in head and sha(raw) == expected[key], key
    finally:
        os.close(fd)


def check(root, source, update):
    rows = art.index715()
    expected = {k: h for group in rows.values() for k, h in group.items()}
    assert len(expected) == 2239 and len(MISSING) == 20 and MISSING <= set(expected)
    assert len(rows['editor_event']) == 177
    assert all(k.startswith('item/event/event_') for k in rows['editor_event'])
    assert len(art._pack17(rows['pack17'])) == 817
    banners = art.banners717()
    assert len(banners) == 771 and len(GACHA) == 24 and (GACHA | NEWS) <= set(banners)
    if update:
        with ZipFile(update) as z:
            for key, h in expected.items():
                if key not in rows['editor_event']:
                    assert sha(z.read(art.UPDATE_PREFIX + key)) == h
    if not source:
        print('V71.5 index and 27 event volumes passed')
        return

    app = root / 'Game.app'
    web = app / WEB
    (app / 'resource').mkdir(parents=True)
    (app / UP).mkdir(parents=True)
    (app / UP / 'plan.json').write_text('{}')
    # Cold install uses the same archive for both caches. No network in tests.
    cache = root / 'editor.zip'
    with patch.dict(os.environ, {'MG_EDITOR711_CACHE': str(cache), 'MG_EDITOR711_SOURCE': '',
                                 'MG_ASSETS715_CACHE': str(root / 'frontend.zip'), 'MG_CN_UPDATE715': ''}):
        with patch.object(art, '_find', return_value=None), patch.object(art, '_download', return_value=source) as get:
            stage_editor711(web)
            assert get.call_count == 1
        assert art._cache(cache).is_file()
        with patch.object(art, '_download', side_effect=AssertionError('unexpected download')), \
                patch.object(art, '_find', return_value=None):
            if update:
                with patch.dict(os.environ, {'MG_CN_UPDATE715': str(update), 'MG_ASSETS715_CACHE': str(root / 'update.zip')}):
                    assert art.shared_source715(root, cache) is None
                    with ZipFile(art._frontend()) as z:
                        extras = set(z.namelist()) - set(rows['source'])
                        assert len(extras) == 515 and GACHA <= extras <= set(banners)
            # One newer base image and one embedded original both take priority.
            base_key, own_key = [k for k in rows['pack17'] if k not in MISSING][:2]
            existing = web / IMAGE / own_key
            existing.parent.mkdir(parents=True)
            existing.write_bytes(b'pre-existing')
            index = {'magica/' + IMAGE + base_key: (sha(b'base'), 4)}
            out = root / 'split'
            omitted = stage51(app, index, out)
            staged = art.stage_assets715(web)
            assert len(art.RERUN) == 19 and len(staged) == 2256 + 257
            for n in range(1, 4):
                for pattern in ('item/event/event_singleraid_1122_exchange_{}.png',
                                'common/icon/event/icon_event_singleraid_1122_exchange_{}_f.png'):
                    key = pattern.format(n)
                    assert staged[IMAGE + key] == expected[key.replace('_1122_', '_1075_')]
            assert {IMAGE + k for k in NEWS} <= set(staged)
            if update:
                # The old input cache must not mask a newly supplied update.
                with patch.dict(os.environ, {'MG_CN_UPDATE715': str(update)}):
                    more = art.stage_assets715(web)
                    # Selection art and the disabled last-step button also
                    # arrive with the update, independent of banner history.
                    files = {**gacha719(), **SELECTABLE7111, **BUTTON7112}
                    assert len(more) == 514 + len(files) and {IMAGE + k for k in GACHA} <= set(more)
                    for key, digest in files.items():
                        assert more[IMAGE + key] == digest, key
                    assert not art.stage_assets715(web)
                    staged.update(more)
            for key, h in banners.items():
                if IMAGE + key in staged:
                    assert staged[IMAGE + key] == h
                    expected[key] = h
            for key, donor in art.RERUN.items():
                assert staged[IMAGE + key] == expected[donor]
            assert not (web / IMAGE / base_key).exists() and existing.read_bytes() == b'pre-existing'
            assert not art.stage_assets715(web)
            http(root, web, expected)
            prefix = 'Payload/Game.app/'
            with ZipFile(root / 'slim.ipa', 'w') as z:
                for path in app.rglob('*'):
                    key = path.relative_to(app).as_posix()
                    if path.is_file() and key not in omitted:
                        z.write(path, prefix + key)
            with ZipFile(root / 'slim.ipa') as z:
                verify51(z, prefix + WEB, out, index)
                art.verify_assets715(z, prefix + WEB, staged)
    print('V71.7 source cache, V51 readback and loopback PNGs passed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, help='1.8.9 official current-source release ZIP')
    parser.add_argument('--update', type=Path, help='original cn_offline_update.zip')
    args = parser.parse_args()
    with TemporaryDirectory() as tmp:
        check(Path(tmp), args.source, args.update)
