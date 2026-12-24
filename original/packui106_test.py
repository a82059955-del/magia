"""Exercise the packaged resource dialog with real archive reads and mock download state."""
import base64,os,sys,threading,shutil
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
web=Path(sys.argv[1]).resolve()
packs=Path(sys.argv[2])
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(web)))
threading.Thread(target=server.serve_forever,daemon=True).start()
def part(k,offset,size):
 assert k in ('6','9') and 0<size<=1048576 and offset>=0
 with (packs/('cn_base_03.zip' if k=='6' else 'cn_base_06.zip')).open('rb') as f:
  f.seek(offset)
  return base64.b64encode(f.read(size)).decode()
with sync_playwright() as playwright:
 browser=playwright.chromium.launch(executable_path=os.getenv("CHROME") or shutil.which("chromium"),headless=True)
 page=browser.new_page(viewport={'width':844,'height':390},has_touch=True)
 page.set_default_timeout(12000)
 errors=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.expose_function('packPart',part)
 page.add_init_script("""window.ops=[];window.testPacks={'6':{ready:true},'9':{ready:true}}
 window.webkit={messageHandlers:{magiaSaves:{async postMessage(){return ''}},magiaPacks:{async postMessage(a){
  const {op,key:k}=a
  if(op==='read')return window.packPart(k,a.offset,a.size)
  if(op==='status')return {file:catalog[k][1],size:catalog[k][2],free:10000000000,...window.testPacks[k]}
  window.ops.push([k,op])
  if(op==='remove')window.testPacks[k]={}
  if(op==='download')window.testPacks[k]={active:true,bytes:1000}
  if(op==='pause')window.testPacks[k]={paused:true}
  return true
 }}}}""")
 page.goto('http://127.0.0.1:%s/collection.html#battlePacks'%server.server_port)
 page.wait_for_selector('#panel[open]')
 def tap(name):page.get_by_role('button',name=name,exact=True).tap()
 for width,height,k,title,res in [(844,390,6,'检查首关样本','26419'),(667,375,9,'检查特效配对','126 组')]:
  page.set_viewport_size(dict(width=width,height=height))
  page.locator('#tab'+str(k)).tap()
  tap(title)
  page.wait_for_function("s=>document.getElementById('msg').textContent.includes(s)",arg=res)
  print(page.locator('#msg').inner_text())
  assert page.locator('#panel').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 tap('重新校验');tap('移除')
 assert page.evaluate('ops')==[['9','verify']]
 tap('移除');tap('下载');tap('暂停');tap('继续下载')
 assert page.evaluate('ops')==[['9',x] for x in ['verify','remove','download','pause','download']]
 assert not errors,errors
 browser.close()
server.shutdown()
print('PASS landscape checks, verification, two-step removal, download, pause and resume')
