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
info=dict(CFBundleIdentifier='local.kamihama.notebook',CFBundleExecutable='Magia',CFBundleName='Magia',CFBundleDisplayName='Magia',CFBundlePackageType='APPL',CFBundleInfoDictionaryVersion='6.0',CFBundleShortVersionString='0.5.0',CFBundleVersion='7',LSRequiresIPhoneOS=True,MinimumOSVersion='16.0',UIDeviceFamily=[1,2],UILaunchScreen={},UIRequiresFullScreen=True,UISupportedInterfaceOrientations=['UIInterfaceOrientationPortrait','UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],CFBundleSupportedPlatforms=['iPhoneOS'],UIRequiredDeviceCapabilities=['arm64'])
for suffix,names in [('', ['AppIcon60']),('~ipad',['AppIcon76','AppIcon83.5'])]:
 info['CFBundleIcons'+suffix]={'CFBundlePrimaryIcon':{'CFBundleIconFiles':names}}
(app/'Info.plist').write_bytes(plistlib.dumps(info))
for p in [Path('index.html'),*Path('Icons').glob('*.png')]:shutil.copyfile(p,app/p.name)
shutil.copytree("Vendor",app/"Vendor",dirs_exist_ok=True)
out=Path('build/Magia-unsigned.ipa')
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for p in [exe,app/'Info.plist',app/'index.html',*sorted(app.glob('AppIcon*.png')),*sorted((app/'Vendor').glob('*'))]:
  z.write(p,p.relative_to('build').as_posix())
with zipfile.ZipFile(out) as z:
 assert not z.testzip()
 for js in ['pixi.js','core.js','display.js']:
  assert z.getinfo('Payload/Magia.app/Vendor/'+js).file_size>100000
 packaged=plistlib.loads(z.read('Payload/Magia.app/Info.plist'))
 # SideStore uses the display name when registering appIdName.
 for field in ('CFBundleDisplayName','CFBundleName','CFBundleExecutable'):
  assert packaged[field].isascii() and packaged[field].isalnum(), field
 assert packaged['CFBundleIdentifier']=='local.kamihama.notebook'
 assert z.getinfo('Payload/Magia.app/Magia').external_attr>>16 & 0o111
 assert z.read('Payload/Magia.app/index.html')==Path('index.html').read_bytes()
print('Verified',out,libs)
