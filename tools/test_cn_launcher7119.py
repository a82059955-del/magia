# SPDX-License-Identifier: GPL-3.0-only
"""Real CN engine and Android picker. Mock only the device messages, not the slots."""
import os
from pathlib import Path
import sys
from urllib.parse import urlparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright


def check(browser, web):
    page = browser.new_page(viewport={'width': 1024, 'height': 576})
    page.set_default_timeout(35000)
    errors = []
    requests = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    def serve(route):
        url = urlparse(route.request.url)
        if url.netloc != '127.0.0.1:8982' or not url.path.startswith('/magica/'):
            requests.append(url.netloc + url.path)
            return route.abort()
        if url.path == '/magica/index.html':
            return route.fulfill(body='<!doctype html><body>Loading</body>', content_type='text/html')
        path = web / url.path.removeprefix('/magica/')
        if not path.is_file():
            requests.append(url.path)
            return route.abort()
        route.continue_()
    page.on("console", lambda m: print(m.type, m.text[:140]) if m.type=="error" else None)
    page.route('**/*', serve)
    page.goto('http://127.0.0.1:8982/magica/index.html')
    page.evaluate("""()=>{
      window.commands=[];window.menus=[];window.db={};window.rev='';window.mg97={response(){},saved(){},failed(){}}
      window.__MAGIACN_REQUIRE_TIMEOUT_WATCH__=true;
      window.webkit={messageHandlers:{
        gameCommand:{postMessage(m){commands.push(m)}},
        magiaPacks:{async postMessage(b){
          if(b.op==='titleView7119'){commands.push(b.open?'show':'hide');return true}
          if(b.op==='legacy')return {}
          if(b.op==='get')return db[b.slot]||''
          if(b.op==='rev')return rev
          if(b.op==='commit'){
            if(b.rev!==rev)throw Error('revision')
            Object.assign(db,b.values)
            return rev=String(+rev+1)
          }
          if(b.op==='menu'){
            menus.push(b.title)
            if(b.title==='新建独立存档')return {index:0,text:b.input}
            throw Error(b.message||b.title)
          }
          throw Error(b.op)
        }}
      }}
    }""")
    page.add_script_tag(path=Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaWebBoot.js')
    prefix = (web/'engine.js').read_text(encoding='utf8').split('async function run(){')[0]
    page.add_script_tag(content=prefix+"""
      window.begin=async function(){
        const c=decode(await (await fetch('/magica/master.bin')).arrayBuffer())
        const P=require('./profiles')
        window.handle7119=()=>slots33(P,c,(op,b)=>webkit.messageHandlers.magiaPacks.postMessage({op,...b}),async()=>({}))
        window.play=async()=>{
          sessionStorage.removeItem('mgStarted33')
          window.complete=false
          await launchSlots33(P,c)
          window.complete=true
        }
      }
    })();""")
    print('Loading catalog')
    page.evaluate('begin()')
    print('Loaded catalog')
    def start():
        page.evaluate("()=>{play().catch(e=>window.testError=e.stack)}")
        page.wait_for_function("()=>commands.at(-1)==='game:301'||window.testError")
        assert not page.evaluate('window.testError'), page.evaluate('window.testError')
        assert not page.evaluate("__mgDisplay20('game:301,{}')")
        assert not page.locator('#touchScreen').is_visible()
        page.evaluate('nativeCallback()')
        page.locator('#manage7119').wait_for()
    def finish():
        page.wait_for_function('()=>window.complete||window.testError')
        assert not page.evaluate('window.testError'), page.evaluate('window.testError')
        assert page.evaluate('commands.slice(-2)')==['game:302','hide']
        assert not page.evaluate("__mgDisplay20('game:301')")
        assert not page.locator('iframe,#launchTitle7119').count()
    try:
        start()
        page.locator('#touchScreen').click()
        finish()
        assert page.evaluate('menus') == []
        start()
        page.locator('#manage7119').click()
        child=page.frame_locator('iframe')
        child.locator('#enter').wait_for()
        assert child.locator('#calendarLibrary').locator(':scope > *').count()>0
        assert child.locator('#ordinaryEntry option').count()>1
        assert child.locator('#specialEntry option').count()>1
        assert child.locator('#mirrorEntry option').count()>1
        assert child.locator('#shopEntry option').count()>1
        assert '下载' not in child.locator('body').inner_text()
        child.locator('#profileDetails summary').click()
        child.locator('#fullChoice').click()
        page.wait_for_function("()=>JSON.parse(db.index).items.length===2")
        child.locator('#questSupportSource').click()
        page.wait_for_function("()=>JSON.parse(db.index).items[1].support69.mode==='own'")
        child.locator('#back').click()
        page.locator('#manage7119').click()
        child.locator('#enter').click()
        finish()
        assert page.evaluate('menus') == ['新建独立存档']
        assert page.evaluate('async()=> (await (await handle7119()).profile()).kind')=='full-unlock'
        assert not errors and not requests, (errors,requests)
    except Exception:
        print(page.evaluate("""()=>Array.from(document.querySelectorAll('iframe'),f=>[f.src,typeof f.contentWindow.MagiaOfflineOverlay,f.contentDocument.body?.innerText.slice(0,120),f.contentDocument.querySelector('#dialog')?.hidden])"""))
        print(errors,requests,page.evaluate('[commands,menus,window.testError]'))
        raise
    finally:
        page.close()
    print('CN title, local-only cold entry, Android calendar, save selection, support and scene teardown passed')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        web = Path(sys.argv[1]).resolve()
        class Files(SimpleHTTPRequestHandler):
            def translate_path(self, path):
                return super().translate_path(path.removeprefix('/magica'))
            def log_message(self, *args):
                pass
        with ThreadingHTTPServer(('127.0.0.1',8982),partial(Files,directory=str(web))) as server:
            Thread(target=server.serve_forever,daemon=True).start()
            try:
                check(browser, web)
            finally:
                server.shutdown()
        browser.close()
