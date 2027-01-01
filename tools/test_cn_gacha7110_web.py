# SPDX-License-Identifier: GPL-3.0-only
"""Optional Chromium/WebKit regression on a staged www/magica. Uses only in-memory game saves."""
import argparse
from contextlib import nullcontext
from http.server import SimpleHTTPRequestHandler
from io import BytesIO
import os
from pathlib import Path
import threading
from urllib.parse import urlsplit
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

from test_cn_accomplish715 import BRIDGE, ROOT, Server

# IDs differ from the corresponding Android announcement image numbers.
CASES = {210: ('2019-02-16', '0194', 40434), 216: ('2019-03-01', '0200', 40444)}


def visit(browser, origin, ident, check_base):
    day, announcement, card = CASES[ident]
    page = browser.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True, is_mobile=True,
                            user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text('utf8')
    bridge = BRIDGE.replace('DAY715 20:00:00', day + ' 12:00:00')
    page.add_init_script(bridge + boot.replace('http://127.0.0.1:8982', origin))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def hit(selector):
        node = page.locator(selector).first
        node.wait_for(state='visible')
        node.tap()
        page.wait_for_timeout(750)

    def button(selector):
        node = page.locator(selector)
        node.tap(trial=True)
        if check_base:
            assert node.evaluate("""async e=>{
              const url=getComputedStyle(e).backgroundImage.match(/url\\("([^"]+)"\\)/)
              if(!url)return false
              const img=new Image()
              img.src=url[1]
              await img.decode()
              return img.naturalWidth>0
            }"""), selector

    def banner(parent):
        expected = '/magica/resource/image_web/banner/announce/banner_' + announcement + '_m.png'
        # Inspect even hidden artwork in the active view. A valid announcement
        # beside an inherited 001 card or small title is still the wrong pool.
        # Unrelated home carousel requests must not affect this check.
        slots = (':is(#gachaTitleWrap,#gachaLargeTitleWrap,#gachaPickUpWrap) img'
                 if parent == '#GachaTop' else 'img.gachaBanner')
        images = page.locator(f'{parent} {slots}')
        paths = images.evaluate_all('nodes=>nodes.map(e=>new URL(e.src,location.href).pathname)')
        assert paths == [expected], (ident, parent, paths)
        img = images.first
        img.wait_for(state='visible')
        assert img.evaluate('async e=>{await e.decode();return [e.naturalWidth,e.naturalHeight]}') == [680, 180]
        assert img.evaluate("""e=>{
          const r=e.getBoundingClientRect()
          return r.left>=-1 && r.top>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1
        }""")

    def ready():
        page.wait_for_selector('#GachaTop .gachaBtn:visible')
        # The base packs supply native pixels on a phone. Check the actual
        # native requests, without simulating either a card or a mini sprite.
        page.wait_for_selector(f'#GachaTop #card0[data-src$="/card_{card}_l.png"]')
        page.wait_for_function('id=>qa715.mini.includes(id)', arg=str(card // 10) + '00')
        banner('#GachaTop')
        page.locator('#GachaTop .gachaBtn').nth(1).tap(trial=True)
        page.locator('#probabilityBtn').tap(trial=True)

    try:
        page.goto(origin + '/magica/index.html', wait_until='domcontentloaded')
        page.wait_for_selector('#MyPage', state='attached', timeout=60000)
        page.wait_for_timeout(900)
        page.evaluate("""id=>{
          const cmd=require('command'), show=cmd.showMiniChara
          qa715.mini=[]
          cmd.showMiniChara=function(c){
            qa715.mini.push(String(c.id))
            return show.apply(this,arguments)
          }
          location.hash='#/GachaTop/'+id
        }""", ident)
        page.wait_for_selector('#GachaTop #gachaWrap')
        if ident == 216:
            banner('#GachaTop')
            button('#selectableBtn')
            hit('#selectablePopBtn')
            assert page.locator('#scrollOuter .charaWrap').count() == 27
            hit('.popupCloseBtn')
            hit('#selectableBtn')
            hit('#SelectableGachaCharaSelect #mainBtn')
            button('#selectableLinkBtn')
        ready()
        hit('#GachaTop .gachaBtn')
        hit('.decideBtn')
        page.wait_for_selector('#GachaResult #backLinkBtn')
        page.wait_for_timeout(800)
        hit('#backLinkBtn')
        ready()
        hit('#gachaHistoryBtn')
        page.wait_for_selector('#GachaHistory .gacha')
        assert page.locator('#gachaCnt').inner_text() == '1'
        assert page.evaluate("require('ajaxControl').getPageJson().gachaHistoryList[0].gachaSchedule.id") == ident
        banner('#GachaHistory .gacha')
        hit('#GachaHistory .gacha')
        page.wait_for_selector('.gachaResultWrap.single')
        trace = page.evaluate('qa715')
        assert not errors and not trace['errors'], (errors, trace['errors'])
        for endpoint in ('gacha/draw', 'page/GachaResult', 'page/GachaHistory', 'gacha/result/_'):
            assert trace['api'].count(['/magica/api/' + endpoint, 200]) == 1, trace['api']
        if ident == 216:
            assert ['/magica/api/gacha/select', 200] in trace['api']
        print('Gacha', ident, 'native requests, single draw, return, history and result passed')
    finally:
        page.close()


def run(web, cases, base=None, engine='chromium'):
    class Handler(SimpleHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def translate_path(self, path):
            key = urlsplit(path).path
            if not key.startswith('/magica/'):
                return str(web / 'not-found')
            full = (web / key[len('/magica/'):]).resolve()
            full.relative_to(web)
            return str(full)

        # Only supply missing base PNGs, never replace a staged page or
        # conceal a missing update image with files from the update ZIP.
        def send_head(self):
            key = urlsplit(self.path).path.lstrip('/')
            if (archive and key.startswith('magica/resource/image_web/') and key.endswith('.png')
                    and not Path(self.translate_path(self.path)).is_file() and key in members):
                raw = archive.read(key)
                self.send_response(200)
                self.send_header('Content-Type', 'image/png')
                self.send_header('Content-Length', str(len(raw)))
                self.end_headers()
                return BytesIO(raw)
            return super().send_head()

    with (ZipFile(base) if base else nullcontext()) as archive, \
            Server(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        members = set(archive.namelist()) if archive else set()
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = getattr(pw, engine).launch(executable_path=os.environ.get(engine.upper()))
        for ident in cases:
            visit(browser, 'http://127.0.0.1:%s' % server.server_port, ident, bool(archive))
        browser.close()


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('web', type=Path, help='staged www/magica with original update 17 images')
    cli.add_argument('--base', type=Path, help='cn_magica_resource.zip for the original selection buttons')
    cli.add_argument('--engine', choices=('chromium', 'webkit'), default='chromium')
    cli.add_argument('--pool', type=int, action='append', choices=CASES)
    args = cli.parse_args()
    run(args.web.resolve(), args.pool or CASES, args.base, args.engine)
