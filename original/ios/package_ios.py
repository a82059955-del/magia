import plistlib, shutil, zipfile, struct, os
from pathlib import Path
app=Path('build/Payload/Magia.app')
exe=app/'Magia'
assert os.access(exe,os.X_OK)
raw=exe.read_bytes()
magic,cpu,_,kind,n=struct.unpack_from('<5I',raw)
assert (magic,cpu,kind)==(0xfeedfacf,0x100000c,2)
pos=32;libs=[];entry=False;ios=False
for _ in range(n):
 cmd,length=struct.unpack_from('<II',raw,pos)
 if cmd==0x32:
  platform,minimum=struct.unpack_from('<II',raw,pos+8)
  ios=platform==2 and minimum==0x100000
 if cmd==0x80000028:entry=0<struct.unpack_from('<Q',raw,pos+8)[0]<len(raw)
 if cmd==12:libs.append(raw[pos+24:pos+length].split(b'\0')[0].decode())
 pos+=length
assert ios and entry and all(any(s.endswith('/'+k) for s in libs) for k in ('UIKit','Foundation','WebKit'))
info=dict(NSAppTransportSecurity={'NSAllowsLocalNetworking':True},CFBundleIdentifier='local.kamihama.notebook',CFBundleExecutable='Magia',CFBundleName='Magia',CFBundleDisplayName='Magia',CFBundlePackageType='APPL',CFBundleInfoDictionaryVersion='6.0',CFBundleShortVersionString='0.6.4',CFBundleVersion='12',LSRequiresIPhoneOS=True,MinimumOSVersion='16.0',UIDeviceFamily=[1,2],UILaunchScreen={},UIRequiresFullScreen=True,UISupportedInterfaceOrientations=['UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],CFBundleSupportedPlatforms=['iPhoneOS'],UIRequiredDeviceCapabilities=['arm64'])
for suffix,names in [('', ['AppIcon60']),('~ipad',['AppIcon76','AppIcon83.5'])]:
 info['CFBundleIcons'+suffix]={'CFBundlePrimaryIcon':{'CFBundleIconFiles':names}}
(app/'Info.plist').write_bytes(plistlib.dumps(info))
shutil.copyfile('index.html',app/'index.html')
for icon in Path('../../Icons').glob('*.png'):shutil.copyfile(icon,app/icon.name)
assert (app/'AppIcon60@2x.png').is_file()
out=Path('build/Magia-0.6.4-unsigned.ipa')
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 for p in sorted(app.rglob('*')):
  if p.is_file():z.write(p,p.relative_to('build').as_posix())
with zipfile.ZipFile(out) as z:
 assert not z.testzip()
 assert z.getinfo('Payload/Magia.app/Magia').external_attr>>16 & 0o111
 assert len(z.namelist())==len(set(n.casefold() for n in z.namelist()))
 assert z.read('Payload/Magia.app/www/magica/master.bin')[:8]==b'MCATBIN1'
 assert b'ios-probe-menu' in z.read('Payload/Magia.app/www/magica/engine.js')
 assert b'magiaIntro=' in z.read('Payload/Magia.app/www/magica/intro.js')
 assert b'game:261,' in z.read('Payload/Magia.app/www/magica/entry.js')
 print(out,len(z.namelist()),out.stat().st_size,libs)
with zipfile.ZipFile(out) as z:
 import json
 root='Payload/Magia.app/www/magica/home/'
 assert b'magiaSaves' in z.read('Payload/Magia.app/Magia')
 ids=json.loads(z.read(root+'models.js').decode().split('=',1)[1].rstrip(';'))
 assert len({i[:4] for i in ids})==65
 for i in ids:
  prefix=root+i+'/'
  refs=json.loads(z.read(prefix+'model.model3.json'))['FileReferences']
  for k in [refs['Moc'],*refs['Textures'],*[e['File'] for e in refs['Expressions']],*[e['File'] for g in refs['Motions'].values() for e in g]]:
   assert z.getinfo(prefix+k).file_size>0
 print('Verified',len(ids),'models')
