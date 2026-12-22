from check import root, locate, packs
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
import io, json, mimetypes, os, subprocess, tempfile, threading, urllib.parse, zipfile
src=zipfile.ZipFile(locate('MAGIA-*current-source*.zip'))
apk=zipfile.ZipFile(locate('*.apk'))
base='assets/magia/offline/frontend/'
temp=tempfile.TemporaryDirectory()
work=Path(temp.name)
for k in src.namelist():
 if k.startswith(('offline/src/','offline/tests/fixtures.js','offline/tools/read-compact-catalog.js')) and k.endswith(('.js','.json','.cjs')):
  src.extract(k,work)
(work/'original.bin').write_bytes(apk.read('assets/magia/offline/catalog.json'))
node=subprocess.Popen(['node',root/'session.cjs'],cwd=work,stdin=subprocess.PIPE,stdout=subprocess.PIPE)
lock=threading.Lock()
routes={}
def overlay(z,prefix):
 for k in z.namelist():
  if k.startswith(prefix) and not k.endswith('/'):
   routes['/magica/'+k[len(prefix):]]=(z,k)
overlay(src,'offline/recovered-resources/files/magica/')
overlay(apk,base)
for i,path in enumerate(packs(),1):
 z=zipfile.ZipFile(path)
 if i in (16,18):
  inner,=[k for k in z.namelist() if k.endswith('.zip')]
  z=zipfile.ZipFile(io.BytesIO(z.read(inner)))
 if i in (17,18):
  overlay(z,f'magica/.cn_offline_pack{i}/frontend/')
 else:
  overlay(z,'magica/')
  overlay(z,'madomagi/')
routes['/magica/index.html']=(apk,base+'index.html')
missing=set()
errors=[]
results={}
markers={'MyPage':'使用条款确认','MainQuest':'浅梦的黎明','GachaTop':'单抽扭蛋','CharaListTop':'筛选'}
loaded=[]
class Handler(BaseHTTPRequestHandler):
 def log_message(*a): pass
 def do_GET(self):
  p=urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
  if p.startswith('/magica/api/') or (self.command=='POST' and p=='/search/friend_search/_search'):
   body=self.rfile.read(int(self.headers.get('Content-Length',0))).decode() or '{}'
   with lock:
    node.stdin.write((json.dumps([self.command,self.path,body])+'\n').encode())
    node.stdin.flush()
    line=node.stdout.readline()
   if not line:return self.send_error(502)
   status,data=line[1:-2].split(b',',1)
   print('API',self.command,p,status)
   if status!=b'200': errors.append(p)
   m='application/json'
  elif p in routes:
   z,k=routes[p];data=z.read(k);m=mimetypes.guess_type(k)[0] or 'application/octet-stream'
   status=200
  else:
   missing.add(p);return self.send_error(404)
  loaded.append(p)
  self.send_response(int(status))
  self.send_header('Content-Length',str(len(data)))
  self.send_header('Content-Type',m)
  self.end_headers()
  self.wfile.write(data)
 do_POST=do_GET
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start()
origin='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1024,'height':576},service_workers='block')
 page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
 page.on('pageerror',lambda e:errors.append(str(e)[:160]))
 page.on('console',lambda e:print(e.type,e.text[:130]) if e.type!='log' else None)
 page.on('dialog',lambda d:d.dismiss())
 page.add_init_script((root/'bridge.js').read_text())
 for name in ['MyPage','MainQuest','GachaTop','CharaListTop']:
  start=len(loaded)
  page.goto('about:blank')
  page.goto(origin+'/magica/index.html#/'+name,wait_until='domcontentloaded')
  page.wait_for_function('(t)=>document.body.innerText.includes(t)',arg=markers[name],timeout=30000)
  page.wait_for_timeout(2500)
  results[name]={'requests':len(loaded)-start,'marker':markers[name],
                 'nativeImages':page.locator('img[data-nativeimgkey]').evaluate_all('(imgs)=>imgs.filter(i=>i.naturalWidth>0).length')}
  if '意外错误' in page.inner_text('body') or '/magica/api/page/'+name not in loaded[start:]:errors.append(name)
  print(name,len(loaded),list(missing)[:5],page.evaluate('()=>[document.body.innerText.slice(0,100),window.calls?.slice(-4)]'))
  page.screenshot(path=name+'.png')
 b.close()
server.shutdown()
node.terminate()
node.wait()

if missing or errors or '/search/friend_search/_search' not in loaded:
 raise RuntimeError((missing,errors))
(root/'probe-report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
