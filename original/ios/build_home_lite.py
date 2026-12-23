"""Usage: python3 build_home_lite.py Magia-0.9.1-29-Lite.ipa output.ipa"""
import sys,zipfile,json,plistlib,subprocess
from route_models import enable_model_blobs
from pathlib import Path
from copy import copy
root=Path(__file__).resolve().parent
prefix='Payload/Magia.app/'
web=prefix+'www/magica/'
base,out=map(Path,sys.argv[1:])
assert base.resolve()!=out.resolve()
with zipfile.ZipFile(base) as z:
 info=plistlib.loads(z.read(prefix+'Info.plist'))
 assert info['CFBundleVersion']=='29' and base.is_file()
 info.update(CFBundleVersion='30',CFBundleShortVersionString='0.9.2')
 def read(name):return z.read(web+name).decode()
 rows=[x for x in json.loads(read('collection/list.json')) if x['name']]
 assert len(rows)==230 and sum(len(x['models']) for x in rows)==988
 assert len(json.loads(read('collection/ranges.json')))==1234
 s=read('entry.js')
 a=s.index('const mgStagePacks=')
 b=s.index('const mgPictures=',a)
 s=s[:a]+(root/'resources.js').read_text()+'\n'+s[b:]
 a=s.index(';(function(){',s.index('const advLoad='))
 b=s.index('window.clientHTML=',a)
 home=(root/'home.js').read_text().replace('/*HOME_CATALOG*/[]',json.dumps(rows,ensure_ascii=False,separators=(',',':')))
 entry=s[:a]+home+'\n'+(root/'picker.js').read_text()+'\n'+s[b:]
 subprocess.run(['node','--check'],input=entry.encode(),check=True)
 update={web+'entry.js':entry.encode(),web+'launcher.html':read('launcher.html').replace('0.9.1 · 29 Lite','0.9.2 · 30 Lite').encode(),prefix+'Info.plist':plistlib.dumps(info)}
 update[web+'engine.js']=enable_model_blobs(read('engine.js')).encode()
 with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as dest:
  for item in z.infolist():
   dest.writestr(copy(item),update[item.filename] if item.filename in update else z.read(item))
 with zipfile.ZipFile(out) as d:
  assert not d.testzip() and d.read(prefix+'Magia')==z.read(prefix+'Magia')
  assert d.getinfo(prefix+'Magia').external_attr>>16&0o111
  assert all(d.read(n)==v for n,v in update.items())
  assert b'0.9.2' in d.read(web+'launcher.html')
 print(out,out.stat().st_size)
