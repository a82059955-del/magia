# SPDX-License-Identifier: GPL-3.0-only
"""Check rendered GachaTop/History with an independent 1.8.9 calendar and real packs."""
import argparse
from collections import defaultdict
from hashlib import sha256
from cn_gacha719 import BUTTON7112, SELECTABLE7111
import json
from pathlib import Path
import re
import struct
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from cn_assets715 import PNG, UPDATE_PREFIX

ROOT = 'magica/resource/image_web/'


def android(archive, source):
    with ZipFile(archive) as z:
        calendar = json.loads(z.read('assets/magia/offline/calendar.json'))['library']
    with ZipFile(source) as z:
        history = json.loads(z.read('offline/data/event-banner-history.json'))
    # Include ranges (the first step supplies the visual) and the selectable
    # 2052, which has an archived link but no ordinary calendar entry.
    promos = defaultdict(set)
    for row in history:
        route = re.fullmatch(r'#/GachaTop/(\d+)(?:-(\d+))?', row.get('bannerLink') or '')
        if route:
            for ident in range(int(route[1]), int(route[2] or route[1]) + 1):
                promos[ident].add(row['imagePath'].strip().split(ROOT)[1] + '_m.png')
    for item in calendar:
        if item.get('kind') != 'gacha' or not item.get('imagePath'):
            continue
        route = item['scheduleRoute'].split('-')
        key = item['imagePath'].strip().split(ROOT)[1] + '_m.png'
        for ident in range(int(route[0]), int(route[-1]) + 1):
            assert key in promos[ident], (ident, key)
            promos[ident] = {key}
    assert all(len(group) == 1 for group in promos.values())
    return {ident: next(iter(group)) for ident, group in promos.items()}


def check(args):
    expected = android(args.apk, args.source)
    with TemporaryDirectory() as temp:
        report = Path(temp) / 'rendered.json'
        subprocess.run(['node', Path(__file__).with_suffix('.cjs'), args.web, report], check=True)
        rows = json.loads(report.read_bytes())
    images = args.web / 'resource/image_web'
    with ZipFile(args.base) as base, ZipFile(args.update) as update:
        original = {n[len(ROOT):] for n in base.namelist() if n.startswith(ROOT)}
        original.update(n[len(UPDATE_PREFIX):] for n in update.namelist() if n.startswith(UPDATE_PREFIX))
        absent, selected, checked = set(), set(), set()
        for row in rows:
            name, kind, ident = row.get('imageBanner'), row['gachaType'], row['id']
            history = row['history']
            if name and kind not in ('SELECTABLE_TUTORIAL', 'STARTDASH'):
                direct = 'gacha/' + name + '_s.png'
                if direct not in original:
                    absent.add(direct)
                    selected.add(history)
                elif name != 'gacha_001_banner' or ident in (407, 1573):
                    assert history == direct, (ident, history, direct)
            if history.startswith('banner/') and not kind.startswith('STARTDASH'):
                assert expected[ident] == history, (ident, history)
            for key in [history, *row['art']]:
                if key in checked:
                    continue
                path = images / key
                data = path.read_bytes() if path.exists() else base.read(ROOT + key)
                assert data.startswith(PNG) and b'IEND' in data[-12:], (ident, key)
                if key.startswith('banner/'):
                    assert struct.unpack('>II', data[16:24]) == (680, 180), key
                checked.add(key)
        assert len(absent) == 241
        assert len({row['history'] for row in rows}) == 565
        assert len(checked) == 1136, len(checked)
        for key, expected_hash in {**SELECTABLE7111, **BUTTON7112}.items():
            data = (images / key).read_bytes()
            assert sha256(data).hexdigest() == expected_hash and data == update.read(UPDATE_PREFIX + key)
            if key.startswith('gacha/'):
                assert key in checked and struct.unpack('>II', data[16:24]) == (1424, 768)
            elif key in BUTTON7112:
                assert struct.unpack('>II', data[16:24]) == (234, 134)
                assert key in (args.web / 'css/gacha/GachaTop.css').read_text('utf8')
            else:
                assert key.startswith('page/gacha/selectable/') and data.startswith(PNG)
        print('Verified', len(absent), 'absent exact history names against', len(selected),
              'promotions and', len(checked), 'unique rendered web PNGs across both pages')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('web', type=Path, help='staged www/magica directory')
    for key in ('apk', 'source', 'base', 'update'):
        parser.add_argument('--' + key, type=Path, required=True)
    check(parser.parse_args())
