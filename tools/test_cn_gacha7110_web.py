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
CASES = {210: ('2019-02-16', '0194', 40434), 216: ('2019-03-01', '0200', 40464),
         1063: ('2022-08-01', None, None), 1072: ('2022-08-11', None, None),
         1569: ('2023-08-24', None, None), 1570: ('2023-08-24', None, None)}


def visit(browser, origin, ident, check_base, check_native=False):
    day, announcement, card = CASES[ident]
    page = browser.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True, is_mobile=True,
                            user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text('utf8')
    bridge = BRIDGE.replace('DAY715 20:00:00', day + ' 12:00:00')
    # Exercise preparation and the actual CN relay. Only the native scene
    # itself is stubbed. Keep the exact final wire rows for comparison.
    bridge += """
    (()=>{
      const h=window.webkit.messageHandlers, pack=h.magiaPacks.postMessage, send=h.gameCommand.postMessage
      qa715.draws=[];qa715.ends=0
      h.magiaPacks.postMessage=async b=>{
        if(b.key==='22'&&b.op==='gacha'){qa715.prep=b;return 1}
        if(b.key==='22'&&b.op==='gachaState551')return 1
        return pack(b)
      }
      h.gameCommand.postMessage=cmd=>{
        if(cmd.startsWith('game:231,')){
          qa715.draws.push(JSON.parse(cmd.slice(9)).gachaAnimation.gachaResultList)
          setTimeout(()=>$('#commandDiv').trigger('nativeCallback',['GachaResult']),0)
        }
        if(cmd.startsWith('game:233'))qa715.ends++
        return send(cmd)
      }
    })();
    """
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
        slots = (':is(#gachaTitleWrap,#gachaLargeTitleWrap,#gachaPickUpWrap) > img'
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
        if check_native:
            page.wait_for_function('''async id=>{
              const e=document.querySelector('#GachaTop #card0')
              if(!e || !e.src.endsWith('/card_'+id+'_l.png'))return false
              await e.decode()
              const style=getComputedStyle(e)
              return e.naturalWidth>0&&e.clientWidth>0&&style.visibility==='visible'&&style.opacity==='1'
            }''', arg=card)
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
        if not announcement:
            page.wait_for_timeout(1100)
            def decoded(kind):
                node = page.locator(f'#GachaTop img[src$="/gacha_{ident}_{kind}.png"]')
                node.wait_for(state='visible')
                return node.evaluate('async e=>{await e.decode();return [e.naturalWidth,e.naturalHeight]}')
            if ident in (1063, 1072):
                assert decoded('banner') == [774, 180]
                assert decoded('card') == [910, 768]
                assert page.locator('#gachaWrap.RARE .displayCard').count() == 1
                assert page.locator('.paidSteps7111,#gachaWrap.STEPUP').count() == 0
                assert page.evaluate('qa715.mini')[-1] == ('114300' if ident == 1063 else '210600')
                btn = page.locator('#GachaTop .gachaBtn')
                assert btn.count() == 1 and '1/5' in btn.inner_text()
                assert '有偿十连' in btn.inner_text()
                btn.tap(trial=True)
                page.locator('#rightArrow').tap(trial=True)
            else:
                assert decoded('card') == [1424, 768]
                assert page.locator('#gachaLargeTitleWrap .name7111').inner_text().strip()
                button('#selectableBtn')
                hit('#selectableBtn')
                page.wait_for_selector('#MemoriaEquip' if ident == 1570 else '#SelectableGachaCharaSelect')
                if ident == 1570:
                    chosen = (1067, 1068, 1121, 1188)
                    for piece in chosen:
                        hit(f'#scrollInner .userMemoriaIcon:has(img[src$="/memoria_{piece}_s.png"])')
                        hit('#memoriaEquipBtn')
                    assert page.locator('#selectCurrentNum').inner_text() == '4'
                    hit('#mainBtn')
                    page.wait_for_selector('#GachaTop .displayPiece')
                    assert ['/magica/api/gacha/select/memoria', 200] in page.evaluate('qa715.api')
                    assert page.locator('.displayPiece img').count() == 4
                    for piece in chosen:
                        item=page.locator(f'.displayPiece img[src$="/memoria_{piece}_c.png"]')
                        assert item.count() == 1
                        if check_native:
                            assert item.evaluate('async e=>{await e.decode();return e.naturalWidth>0}')
                    button('#selectableLinkBtn')
            assert not errors and not page.evaluate('qa715.errors'), errors
            print('Gacha', ident, 'poster, native view controls and layout passed', flush=True)
            return
        if ident == 216:
            if check_native:
                assert page.locator('.lineup7111 img').evaluate_all(
                    'async nodes=>{await Promise.all(nodes.map(x=>x.decode()));return nodes.length}') == 5
            banner('#GachaTop')
            button('#selectableBtn')
            hit('#selectablePopBtn')
            assert page.locator('#scrollOuter .charaWrap').count() == 27
            hit('.popupCloseBtn')
            hit('#selectableBtn')
            hit('#charaListElms li:has(img[data-nativeimgkey="card_40464_f"])')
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
        assert len(trace['draws']) == 1 and trace['ends'] == 0, trace
        rows = trace['draws'][0]
        assert len(rows) == 1
        assert type(rows[0]['isNew']) is bool and rows[0]['rarity'] in ('RANK_2','RANK_3','RANK_4')
        assert trace['prep']['invalid'] == 0 and trace['prep']['newRows'] == int(rows[0]['isNew'])
        for endpoint in ('gacha/draw', 'page/GachaResult', 'page/GachaHistory', 'gacha/result/_'):
            assert trace['api'].count(['/magica/api/' + endpoint, 200]) == 1, trace['api']
        if ident == 216:
            assert ['/magica/api/gacha/select', 200] in trace['api']
        print('Gacha', ident, 'native requests, single draw, return, history and result passed')
    finally:
        page.close()


def run(web, cases, base=None, engine='chromium', native=None):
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
            if native and key.startswith(('/magica/resource/image_native/card/image/',
                                          '/magica/resource/image_native/memoria/')) and key.endswith('.png'):
                full = (native / key[len('/magica/'):]).resolve()
                full.relative_to(native)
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
            visit(browser, 'http://127.0.0.1:%s' % server.server_port, ident, bool(archive), bool(native))
        browser.close()


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('web', type=Path, help='staged www/magica with original update 17 images')
    cli.add_argument('--base', type=Path, help='cn_magica_resource.zip for the original selection buttons')
    cli.add_argument('--engine', choices=('chromium', 'webkit'), default='chromium')
    cli.add_argument('--native', type=Path, help='optional madomagi directory with unmodified L/M card art')
    cli.add_argument('--pool', type=int, action='append', choices=CASES)
    args = cli.parse_args()
    run(args.web.resolve(), args.pool or CASES, args.base, args.engine, args.native.resolve() if args.native else None)
