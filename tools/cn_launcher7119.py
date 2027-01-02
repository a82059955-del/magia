# SPDX-License-Identifier: GPL-3.0-only
"""Use the packaged CN title and the 1.8.9 local picker without an Android runtime.

Launcher7119.json.gz contains the LF-normalized offline/overlay files from
HiiragiNemu/ProgettoMagius-1 a90ec975 and the matching APK calendar.json.
No network access, APK or original graphics are required to build the picker.
"""
import gzip
import hashlib
import json
from pathlib import Path
import re
from cn_web_v17 import once

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / 'original/cn-offline/Launcher7119.json.gz'


def stage_launcher7119(web):
    raw = DATA.read_bytes()
    if hashlib.sha256(raw).hexdigest() != '9afad2b9a2e0b57c49950a0141fb17c90eb9b471472cfa50b348f10886ee1a15':
        raise ValueError('Unexpected 1.8.9 launcher data')
    data = json.loads(gzip.decompress(raw))
    root = web / 'launcher7119'
    root.mkdir(exist_ok=True)
    # Physical slots on iOS have a 128-bit ID. Never truncate it for display
    # keys, deletion or calendar view memory. Templates resolve via the host.
    js = data['app.js']
    if js.count('s[0-9a-f]{11}') != 3:
        raise ValueError('Unexpected Android slot format')
    js = js.replace('s[0-9a-f]{11}', 's[0-9a-f]{32}')
    js = once(js, 'function deletableSlot(row){return !row.builtin',
              'function deletableSlot(row){return row.id===current.selectedPreset&&current.slots.length>1&&!row.builtin')
    css = once(data['app.css'], '@font-face{font-family:Magia;src:url(font.ttf)}', '')
    html = once(data['index.html'], '<button id="importProfile"',
                '<button id="more7119" type="button">更多管理</button><button id="importProfile"')
    js = once(js, "['importProfile','import']", "['more7119','more'],['importProfile','import']")
    for name, text in [('app.js',js), ('app.css',css), ('index.html',html),
                       ('calendar.json',data['calendar.json'])]:
        (root / name).write_text(text, encoding='utf8')

    # Keep the stock TOUCH SCREEN, glow, copyright and button artwork.
    # The retail TopPage controller also requests login and downloads. Only
    # reuse its presentation and the two CN scene commands here.
    tpl = (web / 'template/top/TopPage.html').read_text(encoding='utf8')
    touch = re.search(r'<div id="touchScreen".*?</div>\s*</div>', tpl, re.S)
    if not touch or '<p id="copy"></p>' not in tpl:
        raise ValueError('CN title template changed')
    assets = web / 'resource/image_web/page/top'
    for name in ('btn_bg00','game_start00','game_start_bg','copyright'):
        if not (assets / (name+'.png')).is_file():
            raise ValueError('Missing CN title component '+name)
    title = touch[0] + '<p id="copy"></p><button id="manage7119" class="topBtn se_decide c_gold">本地管理</button>'
    script = once(Path(__file__).with_suffix('.js').read_text(encoding='utf8'),
                  '/* TITLE7119 */null', json.dumps(title, ensure_ascii=False))
    engine = web / 'engine.js'
    source = engine.read_text(encoding='utf8')
    source = once(source, '// MG33_SLOTS — use the engine',
                  script + '\n// MG33_SLOTS — use the engine')
    engine.write_text(source, encoding='utf8')
