"""Build 32 from the 0.9.3 Lite IPA. Requires Python 3, node and zip."""
import sys,zipfile,plistlib,subprocess,tempfile,shutil
from pathlib import Path
root=Path(__file__).resolve().parent
prefix='Payload/Magia.app/'
web=prefix+'www/magica/'
base,out=[Path(s).resolve() for s in sys.argv[1:]]
assert base!=out
with zipfile.ZipFile(base) as z:
 info=plistlib.loads(z.read(prefix+'Info.plist'))
 assert info['CFBundleVersion']=='31'
 info.update(CFBundleVersion='32',CFBundleShortVersionString='0.9.4')
 def read(n):return z.read(web+n).decode()
 s=read('entry.js')
 def patch(src,old,new,count=1):
  assert src.count(old)==count,old
  return src.replace(old,new)
 a=s.index(';(function(){',s.index('const advLoad='))
 b=s.index(' window.changeOutfit=',a)
 home=(root/'home.js').read_text().split(' window.changeOutfit=')[0]
 rows=s[s.index(' const rows=',a):s.index(' const data=new Map(rows',a)]
 home=patch(home,' const rows=/*HOME_CATALOG*/[]\n',rows)
 entry=s[:a]+home+s[b:]
 entry=patch(entry,'window.pickHome=()=>{','window.pickHome=(wardrobeOnly=false)=>{')
 entry=patch(entry,'let mode=0,suits=false','let mode=0,suits=wardrobeOnly===true')
 page=patch(read('js/user/MyPage.js'),'d.timerFire=!0,d.live2dSelectFunc(b)','d.timerFire=!0,window.mgHome.preview?window.pickHome(true):d.live2dSelectFunc(b)')
 page=patch(page,'c.live2dIndex=(c.live2dIndex|0)+1;', 'if(window.mgHome.preview){window.changeOutfit();return}c.live2dIndex=(c.live2dIndex|0)+1;')
 subprocess.run(['node','--check'],input=page.encode(),check=True)
 engine=patch(read('engine.js'),' window.iosGame={',' window.iosGame={\n   companion:cid=>catalog.tables.chara[cid]?.doubleUnitLive2dDetail,')
 subprocess.run(['node','--check'],input=engine.encode(),check=True)
 subprocess.run(['node','--check'],input=entry.encode(),check=True)
 launch=read('launcher.html').replace('0.9.3 · 31 Lite','0.9.4 · 32 Lite')
 assert '0.9.4 · 32 Lite' in launch
 update={web+'js/user/MyPage.js':page.encode(),web+'engine.js':engine.encode(),web+'entry.js':entry.encode(),web+'launcher.html':launch.encode(),prefix+'Info.plist':plistlib.dumps(info)}
 shutil.copyfile(base,out)
 with tempfile.TemporaryDirectory() as tmp:
  for name,data in update.items():
   f=Path(tmp)/name
   f.parent.mkdir(parents=True,exist_ok=True)
   f.write_bytes(data)
  subprocess.run(['zip','-q',str(out),*update],cwd=tmp,check=True)
 with zipfile.ZipFile(out) as d:
  assert not d.testzip() and set(z.namelist())==set(d.namelist())
  assert d.read(prefix+'Magia')==z.read(prefix+'Magia')
  assert d.getinfo(prefix+'Magia').external_attr>>16&0o111
  assert all(d.read(n)==v for n,v in update.items())
  assert all(i.CRC==d.getinfo(i.filename).CRC for i in z.infolist() if i.filename not in update)
 print(out,out.stat().st_size)
