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
info=dict(NSAppTransportSecurity={'NSAllowsLocalNetworking':True},CFBundleIdentifier='local.kamihama.notebook',CFBundleExecutable='Magia',CFBundleName='Magia',CFBundleDisplayName='Magia',CFBundlePackageType='APPL',CFBundleInfoDictionaryVersion='6.0',CFBundleShortVersionString='0.9.1',CFBundleVersion='29',LSRequiresIPhoneOS=True,MinimumOSVersion='16.0',UIDeviceFamily=[1,2],UILaunchScreen={},UIRequiresFullScreen=True,UISupportedInterfaceOrientations=['UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],CFBundleSupportedPlatforms=['iPhoneOS'],UIRequiredDeviceCapabilities=['arm64'])
for suffix,names in [('', ['AppIcon60']),('~ipad',['AppIcon76','AppIcon83.5'])]:
 info['CFBundleIcons'+suffix]={'CFBundlePrimaryIcon':{'CFBundleIconFiles':names}}
(app/'Info.plist').write_bytes(plistlib.dumps(info))
shutil.copyfile('index.html',app/'www/magica/launcher.html')
(app/'index.html').unlink(missing_ok=True)
for icon in Path('../../Icons').glob('*.png'):shutil.copyfile(icon,app/icon.name)
assert (app/'AppIcon60@2x.png').is_file()
out=Path('build/Magia-0.9.1-29-unsigned.ipa')
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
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
with zipfile.ZipFile(out) as z:
 base='Payload/Magia.app/www/magica/'
 assert b'/magica/launcher.html' in z.read('Payload/Magia.app/Magia')
 launcher=z.read(base+'launcher.html')
 for target in ('index.html','collection.html'):
  assert ('href="./'+target+'"').encode() in launcher and z.getinfo(base+target).file_size
 assert b'magia-start:' not in launcher
 assert b'collection.html' in z.read(base+'engine.js')
 for ext in ('html','css','js'):assert z.getinfo(base+'collection.'+ext).file_size
 rows=json.loads(z.read(base+'collection/list.json'))
 extras=json.loads(z.read(base+'collection/ranges.json'))
 assert sum(bool(r['name']) for r in rows)==230
 assert len(extras)==690
 for r in rows:
  if r['name']:
   assert z.getinfo(base+r['image']).file_size and any(x[2] for x in r['models'])
  for i,_,local in r['models']:
   if local:assert z.getinfo(base+'home/'+i+'/model.model3.json').file_size
   else:assert i in extras
 print('Collection verified')
with zipfile.ZipFile(out) as z:
 for page in ('index.html','collection.html'):
  assert b'talk/talk.js' in z.read(base+page)
 assert b'mgTalk.attach' in z.read(base+'entry.js') and b'mgTalk.attach' in z.read(base+'collection.js')
 assert z.getinfo(base+'talk/talk.js').file_size>5000
 assert len([p for p in z.namelist() if p.startswith(base+'talk/') and p.endswith('.jpg')])==18
 lines=json.loads(z.read(base+'talk/lines.js').decode().split('=',1)[1].strip()[:-1])
 assert len(lines)==7082 and len({k[8:12] for k in lines})==229
 print('Interaction checks passed',len(lines))
with zipfile.ZipFile(out) as z:
 for page in ('index.html','collection.html'):
  assert b'talk/cues.js' in z.read(base+page)
 cue=json.loads(z.read(base+'talk/cues.js').decode().split('=',1)[1].strip()[:-1])
 assert len(cue['cues'])==7079 and cue['banks']['200401']=='00'
 assert all(k in lines and path.endswith('/'+k+'_hca.hca') for k,(_,path) in cue['cues'].items())
 script=z.read(base+'talk/talk.js')
 assert all(term not in script for term in (b'speechSynthesis',b'new Audio(',b'type=file'))
 print('Voice index verified')
with zipfile.ZipFile(out) as z:
 import io,wave
 assert all(b'music/player.js' in z.read(base+page) for page in ['index.html','collection.html'])
 assert b'mgMusic' in z.read(base+'entry.js') and b'mgMusic' in z.read(base+'engine.js')
 assert b'/*TRACKS*/' not in z.read(base+'music/player.js')
 for n,frames in enumerate([3968999,3924900],1):
  with wave.open(io.BytesIO(z.read(base+'music/bgm00_system0%d.wav'%n))) as song:
   assert (song.getnframes(),song.getframerate(),song.getnchannels(),song.getsampwidth())==(frames,44100,2,2)
 print('System BGM checks passed')
with zipfile.ZipFile(out) as z:
 executable=z.read('Payload/Magia.app/Magia')
 assert b'discardImport' in executable
 assert b'collection.html#packs' in z.read(base+'engine.js')
 for row in json.loads(Path('../verified.json').read_text())[11:13]:
  assert row['name'].encode() in executable and row['sha256'].encode() in executable
  assert row['name'].encode() in z.read(base+'collection.js')
  assert not any(p.endswith(row['name']) for p in z.namelist())
 assert not any(p.endswith('.hca') for p in z.namelist())
 print('Verified optional voice packs and native app')
with zipfile.ZipFile(out) as z:
 entry=z.read(base+'entry.js')
 assert all(t in entry for t in (b'game:120,',b'game:121',b'game:311,',b'game:312',b'game:481,',b'mgTalk.fromGame'))
 assert b'function fromGame(' in z.read(base+'talk/talk.js')
 assert b"addEventListener('touchend',react)" not in entry
 print('Home command bridge verified')
with zipfile.ZipFile(out) as z:
 idx=json.loads(z.read(base+'adv/index.json'))
 assert len(idx)==10355
 total=0
 for chunk in set(idx.values()):
  data=json.loads(z.read(base+'adv/'+str(chunk)+'.json'))
  for key,groups in data.items():
   assert idx[key]==chunk and 'group_1' in groups
   for group in groups.values():
    for step in group:
     if isinstance(step,list):total+=1
     else:
      if 'jump' in step:assert step['jump'] in groups
      for _,target,_ in step.get('options',[]):assert target in groups
 assert total==515492
 print('Verified all story files, group links and',total,'lines')
with zipfile.ZipFile(out) as z:
 binary=z.read('Payload/Magia.app/Magia')
 for row in [json.loads(Path('../verified.json').read_text())[k] for k in (6,7,10)]:
  assert row['name'].encode() in binary and row['sha256'].encode() in binary
 assert b'magiaPacks' in binary and b'magiaSaves' in binary
 assert b'mgStagePacks' in entry and b'mgPictures' in entry
 assert len(json.loads(z.read(base+'stage/bg.json')))>1000
 assert len(json.loads(z.read(base+'stage/zip.json'))['entries'])==4239
 print('Resource-only native build, native voice disabled')
 assert b'minmax(0,1fr)' in z.read(base+'talk/talk.js')
 assert b'grid-auto-rows' in z.read(base+'engine.js')
 print('0.9.1 status and responsive panel OK')
