from check import root, locate, packs
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
import io, json, mimetypes, os, subprocess, tempfile, threading, urllib.parse, zipfile
src=zipfile.ZipFile(locate('MAGIA-*current-source*.zip'))
apk=zipfile.ZipFile(locate('*.apk'))
base='assets/magia/offline/frontend/'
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
from ios.engine import bundle
folder=root/'ios/build/Payload/Magia.app/www'
dest=folder/'magica'
dest.mkdir(parents=True,exist_ok=True)
with tempfile.TemporaryDirectory() as temp:
 for k in src.namelist():
  if (k.startswith('offline/src/') or k=='offline/tools/read-compact-catalog.js') and k.endswith('.js'):
   src.extract(k,temp)
 bundle(dest/'engine.js',Path(temp))
for k in ('LICENSE','LICENSE.additional-terms','THIRD-PARTY-NOTICES.md'):
 (folder.parent/k).write_bytes(src.read(k))
(dest/'master.bin').write_bytes(apk.read('assets/magia/offline/catalog.json'))
html=apk.read(base+'index.html').decode()
home=(root/'ios/home.js').read_text()+'\n'+(root/'ios/picker.js').read_text()
bridge=(root/'bridge.js').read_text().replace('window.webkit={messageHandlers:{gameCommand:{postMessage:gameCommand}}}',"""if(!window.webkit)window.webkit={}
if(!window.webkit.messageHandlers)window.webkit.messageHandlers={}
if(!window.webkit.messageHandlers.magiaSaves)window.webkit.messageHandlers.gameCommand={postMessage:gameCommand}""")
(dest/'entry.js').write_text(bridge+'\n'+home+'\nwindow.clientHTML='+json.dumps(html,ensure_ascii=False))
(dest/'index.html').write_text('''<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width"><body style="background:#271934;color:white;text-align:center;padding:12vh 0;font:16px system-ui">正在加载离线数据…<script src="home/vendor/core.js"></script><script src="home/vendor/pixi.js"></script><script src="home/vendor/display.js"></script><script src="home/roster.js"></script><script src="home/models.js"></script><script src="intro.js"></script><script src="entry.js"></script><script src="engine.js"></script>''')
def write(p):
 f=folder/p.lstrip('/')
 if f.is_file():return
 z,k=routes[p]
 assert folder.resolve() in f.resolve().parents
 f.parent.mkdir(exist_ok=True,parents=True)
 f.write_bytes(z.read(k))
for p in routes:
 if p.startswith(('/magica/js/','/magica/css/','/magica/fonts/','/magica/template/','/magica/html/','/magica/json/')):write(p)
from ios.prologue import include
paths=packs()
include(dest,paths[0],paths[6],paths[9])
from ios.home import include_home
from ios.roster import install
with tempfile.TemporaryDirectory() as d:
 for k in src.namelist():
  if k.startswith(('offline/src/','offline/tests/fixtures.js','offline/tools/read-compact-catalog.js')) and k.endswith(('.js','.json','.cjs')):src.extract(k,d)
 (Path(d)/'original.bin').write_bytes((dest/'master.bin').read_bytes())
 msg=json.dumps(['GET','/magica/api/page/MyPage','{}'])+'\n'
 status,page=json.loads(subprocess.check_output(['node',root/'session.cjs'],cwd=d,input=msg.encode()))
 assert status==200
 from collection.generate import install as gallery
 reader=Path(d)/'offline/tools/read-compact-catalog.js'
 reader_copy=Path(d)/'reader.cjs'
 reader_copy.write_bytes(reader.read_bytes())
 ids=install(dest,paths[0],paths[4],page)
 include_home(dest,paths[7],paths[4],ids)
 gallery(dest,paths[7],paths[4],reader_copy)
 from interaction.build import install as add_talk
 from interaction.cues import install as index_voice
 add_talk(dest,paths[0],paths[6])
 index_voice(dest,paths[0],paths[11:13],reader_copy,apk.filename)
from music.build import install as add_music
add_music(dest,apk)
from ios.roster import patch
patch(dest)
class Handler(BaseHTTPRequestHandler):
 def log_message(*a):pass
 def do_GET(self):
  p=urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
  if p in routes:write(p)
  f=folder/p.lstrip('/')
  if folder.resolve() not in f.resolve().parents or not f.is_file():
   print('404',p);return self.send_error(404)
  data=f.read_bytes()
  self.send_response(200)
  self.send_header('Content-Type',mimetypes.guess_type(f)[0] or 'application/octet-stream')
  self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
from smoke import smoke
smoke('http://127.0.0.1:'+str(server.server_port))
server.shutdown()
