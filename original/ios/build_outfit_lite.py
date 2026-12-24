"""Build 31 from the 0.9.2 Lite IPA. Requires Python 3, node and zip."""
import sys,zipfile,plistlib,subprocess,tempfile,shutil
from pathlib import Path
root=Path(__file__).resolve().parent
prefix='Payload/Magia.app/'
web=prefix+'www/magica/'
base,out=[Path(s).resolve() for s in sys.argv[1:]]
assert base!=out
with zipfile.ZipFile(base) as z:
 info=plistlib.loads(z.read(prefix+'Info.plist'))
 assert info['CFBundleVersion']=='30'
 info.update(CFBundleVersion='31',CFBundleShortVersionString='0.9.3')
 def read(n):return z.read(web+n).decode()
 s=read('entry.js')
 marker="  if(c.startsWith('game:311,')"
 end="  if(c.startsWith('game:221,')"
 bridge=(root.parent/'bridge.js').read_text()
 s=s[:s.index(marker)]+bridge[bridge.index(marker):bridge.index(end)]+s[s.index(end):]
 marker=' window.mgHome={'
 end=' window.changeOutfit='
 home=(root/'home.js').read_text()
 entry=s[:s.index(marker)]+home[home.index(marker):home.index(end)]+s[s.index(end):]
 assert entry.count('gameOutfit(')==2
 subprocess.run(['node','--check'],input=entry.encode(),check=True)
 launch=read('launcher.html').replace('0.9.2 · 30 Lite','0.9.3 · 31 Lite')
 assert '0.9.3 · 31 Lite' in launch
 update={web+'entry.js':entry.encode(),web+'launcher.html':launch.encode(),prefix+'Info.plist':plistlib.dumps(info)}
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
