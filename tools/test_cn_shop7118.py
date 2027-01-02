# SPDX-License-Identifier: GPL-3.0-only
"""Exercise real ShopTop and DailyTower pages with missing PNGs and a disposable save."""
from http.server import SimpleHTTPRequestHandler
import os
from pathlib import Path
import sys
import threading

from playwright.sync_api import sync_playwright
from test_cn_accomplish715 import BRIDGE, ROOT, Server


def visit(browser, origin, day, route):
    page = browser.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True, is_mobile=True,
                            user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text(encoding='utf8')
    page.add_init_script(BRIDGE.replace('DAY715', day) + boot.replace('http://127.0.0.1:8982', origin))
    page.add_init_script("localStorage.setItem('watchPuellaHistoriaPrologue','1')")
    page.goto(origin + '/magica/index.html', wait_until='domcontentloaded', timeout=60000)
    page.wait_for_selector('#MyPage', state='attached', timeout=60000)
    page.wait_for_timeout(800)
    page.evaluate('route=>location.hash=route', '#/' + route)
    return page


def shop(browser, origin):
    page = visit(browser, origin, '2023-08-22', 'ShopTop/1')

    def touch(selector):
        page.locator(selector).first.evaluate("e=>$(e).trigger(require('backboneCommon').cgti)")

    def tab(shop_id):
        return '#ShopTop .shopBtn[data-shoptype="%d"]' % shop_id

    buy = '#ShopTop .type1 .commonItemImg[src$="/set_anniversary_2023_ss.png"]'
    page.wait_for_selector(buy + ' + .cnRemainingItem', state='attached')
    assert page.locator(buy).first.evaluate('img=>img.dataset.cnMissingLabel===img.nextElementSibling.textContent')
    assert page.locator(buy).first.evaluate('img=>img.style.display==="none"')
    for code in (1700001521, 1700001541, 1700001559):
        node = page.wait_for_selector(tab(code) + '.titleOnly7118', state='attached')
        assert node.evaluate("""e=>e.innerText.trim().length>0 && e.querySelector('.tabItemIcon').style.display==='none'""")
    for code in (1700001559, 1700001531, 1700001559):
        touch(tab(code))
        page.wait_for_selector(tab(code) + '.current', state='attached')
        if code == 1700001531:
            page.wait_for_function("""()=>{
                const n=document.querySelector('#hasItems .costIcon')
                return n.src.endsWith('_blue_f.png') && n.naturalWidth && n.style.display!=='none'
            }""")
        else:
            page.wait_for_function("""()=>{
                const n=document.querySelector('#hasItems .costIcon')
                return n.src.endsWith('_17_f.png') && n.style.display==='none'
            }""")
    touch('#ShopTop .type1700001559 .shopItemWrap')
    page.wait_for_selector('.popupShop .cnRemainingFee', state='attached')
    assert page.locator('.popupShop .cnRemainingFee').first.inner_text() == page.locator('#listTitle').inner_text()
    assert page.locator('.popupShop .useCost .pointFrame').first.inner_text() == '1'
    assert not page.evaluate('qa715.errors')
    page.close()


def event_currency(browser, origin, day, event_id):
    # The Android archive has only the full-size currency for the first
    # shelf, not the miniature fee art. Never borrow it for shelf two.
    shop_id = 180000000 + event_id * 1000 + 1
    page = visit(browser, origin, day, 'ShopTop/%d' % shop_id)
    button = '#ShopTop .shopBtn[data-shoptype="%d"]' % shop_id
    icon = page.wait_for_selector(button + ' .tabItemIcon', state='attached')
    page.wait_for_function('(n)=>n.complete&&n.naturalWidth>0', arg=icon)
    assert icon.get_attribute('src').endswith('/item/event/event_dailytower_%d_exchange_1.png' % event_id)
    second = page.locator('#ShopTop .shopBtn[data-shoptype="%d"] .tabItemIcon' % (shop_id + 1))
    if second.count():
        assert '_exchange_1' not in second.get_attribute('src')
    assert not page.evaluate('qa715.errors')
    page.close()


def daily(browser, origin):
    page = visit(browser, origin, '2023-05-20', 'EventDailyTowerTop')
    wrap = '#EventDailyTower #eventShopWrap'
    fallback = page.wait_for_selector(wrap + ' span.shopItemImg', state='attached')
    assert fallback.inner_text() == '酥油茶'
    assert page.locator(wrap + ' .num').inner_text() == '0'
    assert page.locator(wrap + ' .shopLinkBtn').count() == 0
    assert not page.evaluate('qa715.errors')
    page.close()


def run(web):
    class Handler(SimpleHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def handle(self):
            try:
                super().handle()
            except (BrokenPipeError, ConnectionResetError):
                pass  # Closing a page cancels the remaining image requests.

        def translate_path(self, path):
            if not path.startswith('/magica/'):
                return str(web / 'absent')
            full = (web / path.split('?', 1)[0][len('/magica/'):]).resolve()
            full.relative_to(web)
            # Reproduce these log misses even if newer packs repair them.
            if full.name in ('set_anniversary_2023_ss.png', 'event_dailytower_1191_exchange_1.png',
                             'icon_selectable_memoria_ticket_green_f.png', 'icon_selectable_memoria_ticket_purple_f.png',
                             'icon_selectable_special_ticket_17_f.png'):
                return str(web / 'absent')
            if full.name in ('icon_event_dailytower_1120_exchange_1_f.png',
                             'icon_event_dailytower_1184_exchange_1_f.png'):
                return str(web / 'absent')
            # stage_assets715 installs these editor PNGs at final pack time.
            if not full.exists() and full.name in ('event_dailytower_1120_exchange_1.png',
                                                    'event_dailytower_1184_exchange_1.png'):
                return str(web / 'editor711/assets/items' / full.name)
            return str(full)

    with Server(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        origin = 'http://127.0.0.1:%s' % server.server_port
        shop(browser, origin)
        daily(browser, origin)
        event_currency(browser, origin, '2020-12-17', 1120)
        event_currency(browser, origin, '2023-02-11', 1184)
        browser.close()
    print('Shop set, tickets, balance, price popup, 1191 fallback and 1120/1184 currency art passed')


if __name__ == '__main__':
    run(Path(sys.argv[1]).resolve())
