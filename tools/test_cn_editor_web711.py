# SPDX-License-Identifier: GPL-3.0-only
"""Optional end-to-end test. Use Playwright + Chromium on a staged www/magica tree."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse
import os
import threading
from playwright.sync_api import sync_playwright


def run(web, template):
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, fmt, *args):
            pass

        def do_GET(self):
            if self.path == '/magica/index.html':
                self.send_response(200)
                self.send_header('Content-Type', 'text/html')
                self.end_headers()
                self.wfile.write(b'<!doctype html><meta charset=utf-8><body></body>')
                return
            if not (self.path in ('/magica/engine.js', '/magica/master.bin') or self.path.startswith('/magica/editor711/')):
                self.send_error(404)
                return
            super().do_GET()

        def translate_path(self, path):
            item = (web / path.split('?', 1)[0][len('/magica/'):]).resolve()
            item.relative_to(web)
            return str(item)

    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"), headless=True)
        page = browser.new_page(viewport={'width': 852, 'height': 393})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: errors.append(r.url) if not r.url.startswith('http://127.0.0.1:') else None)
        page.on('response', lambda r: errors.append(str(r.status) + ' ' + r.url) if r.status >= 400 else None)
        page.goto('http://127.0.0.1:%s/magica/index.html' % server.server_port)
        page.evaluate("""async template=>{
          const js=await (await fetch('engine.js')).text()
          window.__MAGIACN_REQUIRE_TIMEOUT_WATCH__=true
          window.mg97={response(){},saved(){},failed(){}}
          const {P,decode,slots33,showEditor711}=Function('return '+js.split('async function run(){')[0]+
              'return {P:require("./profiles"),decode,slots33,showEditor711}})()')()
          const c=decode(await (await fetch('master.bin')).arrayBuffer())
          const db=new Map();let rev=''
          window.visibility=[]
          async function send(op,b){
            if(op==='rev')return rev
            if(op==='get')return db.get(b.slot)||''
            if(op==='legacy')return {}
            if(op==='editorView711'){visibility.push(b.open);return true}
            if(op!=='commit'||b.rev!==rev)throw Error('unexpected '+op)
            for(const [k,v] of Object.entries(b.values))db.set(k,v)
            return rev=String(+rev+1)
          }
          const h=window.h=await slots33(P,c,send,async()=>({}))
          await h.manage('new',{name:'test '+template,template})
          window.old=(await h.profile()).state.gameUser.riche
          window.save=false
          const ask=async()=>({index:+window.save})
          window.edit=showEditor711(h,ask,send)
        }""", template)
        frame = page.frame_locator('iframe')
        try:
            frame.locator('#tabs button').first.wait_for(timeout=65000)
            print('Loaded tabs:', frame.locator('#tabs').inner_text(), flush=True)
            child = page.frames[-1]
            child.evaluate("""async ()=>{
              const api=window.slotEditor.request
              const change=()=>api('/api/edit',{ops:[{op:'money.set',kind:'riche',value:654321},
                {op:'player.set',field:'comment',value:'iOS 711'}]})
              await change();await api('/api/undo');await change();await api('/api/discard');await change()
              await api('/game/commit')
            }""")
            assert page.evaluate('async()=> (await h.profile()).state.gameUser.riche===old')
            page.evaluate('window.save=true')
            child.evaluate("()=>{slotEditor.request('/game/commit').catch(e=>parent.err711=e.message)}")
            page.wait_for_function("!document.querySelector('iframe') || window.err711", timeout=30000)
            assert not page.evaluate("window.err711"), page.evaluate("window.err711")
            assert page.evaluate("""async()=>{
              if(!await edit || JSON.stringify(visibility)!=='[true,false]')return false
              const q=await h.profile()
              if(q.state.gameUser.riche!==654321||q.state.gameUser.comment!=='iOS 711')return false
              await h.manage('restoreEdit69')
              return (await h.profile()).state.gameUser.riche===old
            }""")
            assert not errors, errors[:4]
            print('Full offline editor, undo, discard, cancel, save and restore passed:', template)
        except Exception:
            print(errors[:5], frame.locator('body').inner_text(timeout=1000)[:260] if len(page.frames)>1 else 'editor closed')
            raise
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('web', type=Path)
    parser.add_argument('template', nargs='?', default='progress', choices=['progress', 'full', 'new'])
    args = parser.parse_args()
    run(args.web.resolve(), args.template)
