"""Build 34: python build_rewards_lite.py input.ipa output.ipa"""
import zipfile,sys,subprocess,plistlib,shutil,tempfile
from pathlib import Path
base,out=[Path(x).resolve() for x in sys.argv[1:]]
assert out!=base
prefix='Payload/Magia.app/'
web=prefix+'www/magica/'
with zipfile.ZipFile(base) as z:
 info=plistlib.loads(z.read(prefix+'Info.plist'))
 assert info['CFBundleVersion']=='33'
 info.update(CFBundleVersion='34',CFBundleShortVersionString='0.9.6')
 from rewards96 import reward_views
 views=reward_views(lambda n:z.read(web+n).decode())
 for src in views.values():
  subprocess.run(['node','--check'],input=src.encode(),check=True)
 launcher=z.read(web+'launcher.html').decode()
 assert '0.9.5 · 33 Lite' in launcher
 update={web+k:v.encode() for k,v in views.items()}
 update[web+'launcher.html']=launcher.replace('0.9.5 · 33 Lite','0.9.6 · 34 Lite').encode()
 update[prefix+'Info.plist']=plistlib.dumps(info)
 shutil.copyfile(base,out)
 with tempfile.TemporaryDirectory() as tmp:
  for name,data in update.items():
   f=Path(tmp)/name;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data)
  subprocess.run(['zip','-q',str(out),'-@'],input=('\n'.join(update)+'\n').encode(),cwd=tmp,check=True)
 with zipfile.ZipFile(out) as d:
  assert not d.testzip() and d.read(prefix+'Magia')==z.read(prefix+'Magia')
  assert d.getinfo(prefix+'Magia').external_attr>>16&0o111
  assert all(d.read(n)==v for n,v in update.items())
  assert all(i.CRC==d.getinfo(i.filename).CRC for i in z.infolist() if i.filename not in update)
 print(out,out.stat().st_size,len(update))
