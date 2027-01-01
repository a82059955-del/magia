# SPDX-License-Identifier: GPL-3.0-only
"""Exercise the real MyPage auto-popup, including a resizable host and a touch."""
import os
from pathlib import Path
import sys
import threading
from http.server import SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from test_cn_accomplish715 import BRIDGE, ROOT, Server


def run(web):
    class Handler(SimpleHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def handle(self):
            try:
                super().handle()
            except (BrokenPipeError, ConnectionResetError):
                pass  # The browser cancels outstanding asset fetches on close.

        def translate_path(self, path):
            if not path.startswith('/magica/'):
                return str(web / 'absent')
            full = (web / path.split('?', 1)[0][len('/magica/'):]).resolve()
            full.relative_to(web)
            return str(full)

    with Server(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = 'http://127.0.0.1:%s' % server.server_port
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        page = browser.new_page(viewport={'width': 727, 'height': 409}, has_touch=True, is_mobile=True,
                                user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
        boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text()
        page.add_init_script(BRIDGE.replace('DAY715', '2021-01-12') + boot.replace('http://127.0.0.1:8982', origin))
        # Keep the one-time Puella Historia prologue from opening after close.
        page.add_init_script("localStorage.setItem('watchPuellaHistoriaPrologue','1')")
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(origin + '/magica/index.html', wait_until='domcontentloaded', timeout=60000)
        page.wait_for_selector('.announcementPopup .announceClose', timeout=60000)
        page.wait_for_function("qa715.api.some(([p,s])=>p.endsWith('/read/announcement')&&s===200)")
        for w, h in ((1024, 576), (615, 345), (1280, 576), (726, 409)):
            page.evaluate("""([w,h])=>{
              const host=document.querySelector('#popupArea')
              host.style.width=w+'px'
              host.style.height=h+'px'
            }""", [w, h])
            page.wait_for_function("""([w,h])=>{
              const r=s=>document.querySelector(s).getBoundingClientRect()
              const box=r('.announcementPopup'),left=r('.announceScroll1'),right=r('.announceScroll2')
              const close=r('.announceClose')
              return Math.abs(box.width-Math.min(w,1024))<2 && Math.abs(box.height-h)<2 &&
                close.right<=box.right+1 && close.top>=box.top-1 && close.width>=35 &&
                left.width>250 && left.right<right.left && right.right<=box.right+1 &&
                right.bottom<=box.bottom+1 && r('#announceTab').width>250
            }""", arg=[w, h], timeout=5000)
        page.locator('.announceClose').tap(timeout=6000)
        page.wait_for_selector('.announcementPopup', state='detached', timeout=5000)
        assert page.evaluate('location.hash') == '#/MyPage'
        assert not errors and not page.evaluate('qa715.errors'), (errors, page.evaluate('qa715.errors'))
        browser.close()
        server.shutdown()
        print('V71.12 MyPage announcement, 4 sizes and touch close passed')


if __name__ == '__main__':
    run(Path(sys.argv[1]).resolve())
