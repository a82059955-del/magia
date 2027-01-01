# SPDX-License-Identifier: GPL-3.0-only
"""Check V71.9 GachaTop, GachaHistory and pack 17 staging. No network."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

import cn_assets715 as art
from cn_gacha719 import gacha719, stage_gacha719
from parse_master_bin import parse

# The four image_missing requests in the 20270101-121951 log.
LOG = {'gacha/gacha_%d_%s.png' % (i, suffix)
       for i in (1009, 1023) for suffix in ('banner', 'card')}


def referenced(master):
    # V71.9 baseline, before presentation aliases. Mirror both slots, the step detail, the unselected
    # title and the history row. A schedule id need not be its artwork id.
    data = parse(master)
    schedules = [data['gacha']['schedule']]
    for family in ('ordinaryGacha', 'selectableGacha', 'supportObservedGacha'):
        schedules.extend(p['schedule'] for p in data[family]['pools'].values())
    assert len(schedules) == 1248
    names = set()
    for row in schedules:
        kind, ident = row['gachaType'], int(row['id'])
        banner = row.get('imageBanner') or f'gacha_{ident}_banner'
        if kind == 'SELECTABLE_TUTORIAL':
            names.add('gacha_049_banner_s')
        elif row.get('imageBanner') and kind != 'STARTDASH':
            names.add(banner + '_s')
        if 'SELECTABLE' in kind and not row.get('offlineMissingOriginalBanner'):
            names.add(banner + '_l')
        detail = row.get('viewParameterMap', {}).get('IMAGE_DETAIL')
        if detail:
            names.add(detail)
        sim = row.get('offlineSimulation', {})
        if (sim.get('batchPolicy') == 'offline-local-reconstructed-gacha-batch-v1'
                and sim.get('guaranteePolicy') == 'independent-samples-no-additional-guarantees'):
            continue
        if not row.get('offlineMissingOriginalBanner'):
            names.add(banner)
        if not row.get('offlineMissingOriginalChara'):
            names.add(row.get('imageChara') or f'gacha_{ident}card')
    return {'gacha/' + name + '.png' for name in names}


def check(root, update, base, master):
    rows = gacha719()
    assert len(rows) == 565 and LOG <= rows.keys()
    assert all(key.startswith('gacha/gacha_') and key.endswith('.png') for key in rows)
    images = root / 'resource/image_web'
    staged = {}

    def install(key, expected, read):
        assert key not in staged
        staged[key] = read(key, expected)

    with patch.object(art, '_update', return_value=None):
        stage_gacha719(images, set(), install)
        assert not staged
    bad = root / 'bad.zip'
    with ZipFile(bad, 'w') as z:
        z.writestr(art.UPDATE_PREFIX + 'gacha/gacha_1023_card.png', art.PNG + b'bad')
    with patch.object(art, '_update', return_value=bad):
        try:
            stage_gacha719(images, set(), install)
        except ValueError as exc:
            assert 'gacha_1023_card.png' in str(exc)
        else:
            raise AssertionError('Accepted an altered image')
    if not update:
        return
    with patch.object(art, '_update', return_value=update):
        stage_gacha719(images, set(), install)
        assert staged.keys() == rows.keys() and sum(map(len, staged.values())) == 68879936
        # Existing user files and base-volume members must win on a repeat build.
        own = 'gacha/gacha_1023_card.png'
        (images / own).parent.mkdir(parents=True)
        (images / own).write_bytes(b'own')
        stage_gacha719(images, rows.keys() - {own}, install)
    if base and master:
        used = referenced(master)
        with ZipFile(base) as z:
            existing = {key.split('resource/image_web/')[1] for key in z.namelist()
                        if 'resource/image_web/gacha/' in key}
        with ZipFile(update) as z:
            available = {key[len(art.UPDATE_PREFIX):] for key in z.namelist()
                         if key.startswith(art.UPDATE_PREFIX + 'gacha/')}
        assert used & (available - existing) == rows.keys()
        unresolved = used - available - existing
        assert {k for k in unresolved if not k.endswith('_s.png')} == {
            'gacha/gacha_210_banner.png', 'gacha/gacha_210_card.png', 'gacha/gacha_001_banner_l.png'}
        assert len(unresolved) == 244  # exact filenames only. See test_cn_gacha7110.py for rendered paths.


def browser_check(web):
    import os
    import threading
    from http.server import SimpleHTTPRequestHandler
    from playwright.sync_api import sync_playwright
    from test_cn_accomplish715 import BRIDGE, ROOT, Server

    class Handler(SimpleHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def translate_path(self, path):
            full = (web / path.split('?', 1)[0].removeprefix('/magica/').lstrip('/')).resolve()
            full.relative_to(web)
            return str(full)

    with Server(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = 'http://127.0.0.1:%s' % server.server_port
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
        page = browser.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True, is_mobile=True,
                                user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
        boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text('utf8')
        page.add_init_script(BRIDGE.replace('DAY715', '2022-06-27') + boot.replace('http://127.0.0.1:8982', origin))
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(origin + '/magica/index.html', wait_until='domcontentloaded')
        page.wait_for_selector('#MyPage', state='attached', timeout=60000)
        page.wait_for_timeout(1000)
        page.evaluate("location.hash='#/GachaTop'")
        page.wait_for_selector('#rightArrow', state='attached')
        # The two pickup schedules have a step-up schedule between them.
        for ident in (1009, 1023):
            if ident == 1023:
                for _ in range(2):
                    page.wait_for_timeout(900)
                    page.locator('#rightArrow').evaluate("e=>$(e).trigger(require('backboneCommon').cgti)")
            for part, size in [('banner', [774, 226]), ('card', [910, 768])]:
                selector = f'#GachaTop img[src$="/gacha_{ident}_{part}.png"]'
                image = page.locator(selector)
                image.wait_for(state='visible')
                assert image.evaluate('async e=>{await e.decode();return [e.naturalWidth,e.naturalHeight]}') == size
        assert not errors and not page.evaluate('qa715.errors.length'), errors
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--update', type=Path, help='cn_offline_update.zip')
    parser.add_argument('--base', type=Path, help='cn_magica_resource.zip')
    parser.add_argument('--master', type=Path, help='Web46, Web48 or Android 1.8.9 binary catalog')
    parser.add_argument('--web', type=Path, help='staged www/magica for an optional Playwright test')
    args = parser.parse_args()
    with TemporaryDirectory() as tmp:
        check(Path(tmp), args.update, args.base, args.master)
    if args.web:
        browser_check(args.web.resolve())
    print('V71.9 gacha checks passed')
