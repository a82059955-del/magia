"""Create a smaller Build 29 from the full IPA and the verified Live2D ZIP."""
from copy import copy
import hashlib,json,struct,zipfile,sys,re,plistlib
from pathlib import Path
base=Path(sys.argv[1]);pack=Path(sys.argv[2]);out=Path(sys.argv[3])
assert out.resolve() not in (base.resolve(),pack.resolve())
with pack.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()=='2fa1305b92502b5ab86affb51d36f7f5e1063ebc6d9078151f92fec75125fd43'
root='Payload/Magia.app/'
r=root+'www/magica/'
keep={'101450','100100','100102','100201','101405','200100'}
z=zipfile.ZipFile(base);p=zipfile.ZipFile(pack)
assert plistlib.loads(z.read(root+'Info.plist'))['CFBundleVersion']=='29'
def read(n):return z.read(r+n).decode()
def dump(v):return json.dumps(v,ensure_ascii=False,separators=(',',':'))
rows=json.loads(read('collection/list.json'));ranges=json.loads(read('collection/ranges.json'))
ids={m[0] for row in rows for m in row['models'] if m[2]}
keep &= ids
assert '101450' in keep and len(ids)==550
for mid in sorted(ids-keep):
 ranges[mid]=[json.loads(read('home/'+mid+'/model.model3.json')),{}]
skip=set()
with pack.open('rb') as f:
 for info in z.infolist():
  n=info.filename
  if not n.startswith(r+'home/'):continue
  mid,_,name=n[len(r+'home/'):].partition('/')
  if mid not in ids-keep:continue
  skip.add(n)
  if name=='model.model3.json':continue
  item=p.getinfo('madomagi/resource/image_native/live2d_v4/'+mid+'/'+name)
  assert item.CRC==info.CRC and item.file_size==info.file_size and item.compress_type in (0,8)
  f.seek(item.header_offset+26)
  start=item.header_offset+30+sum(struct.unpack('<HH',f.read(4)))
  ranges[mid][1][name]=[start,item.compress_size,item.file_size,item.compress_type]
for row in rows:
 for m in row['models']:m[2]=m[0] in keep
s=read('entry.js')
a=s.index('const mgLocalModels=new Set(');b=s.index('\n',a)
s=s[:a]+'const mgLocalModels=new Set('+dump(sorted(keep))+')'+s[b:]
a=s.index(' async function mount(id)');b=s.index(' function outfits()',a)
home=s[a:b].replace('   portrait()\n   try{','''   engine?.view.remove();engine?.stop()
   portrait()
   const temp=[]
   try{''')
h=home.index('       const next=');j=home.index('       actor=next;',h)
home=home[:h]+'''       const valid=()=>seq===request&&target.isConnected
       const local=mgLocalModels.has(id)
       const src=local?mgStagePacks.local(id):await mgStagePacks.model(id,temp,valid)
       if(!valid())return
       if(!src){window.iosGame?.notice('动态看板需在资源管理安装 Live2D 包');return}
       const next=await PIXI.live2d.Live2DModel.from(src,{autoInteract:false,motionPreload:'IDLE'})
       if(!valid()){next.destroy({children:true,texture:!local,baseTexture:!local});return}
       if(actor){engine.stage.removeChild(actor);actor.destroy({children:true,texture:!!modelUrls.length,baseTexture:!!modelUrls.length})}
       for(const u of modelUrls)URL.revokeObjectURL(u)
       modelUrls=temp.splice(0)
'''+home[j:]
home=home.replace('finally{if(request===seq)', 'finally{for(const u of temp)URL.revokeObjectURL(u);if(request===seq)')
s=s[:a]+' let modelUrls=[]\n'+home+s[b:]
gallery=read('collection.js')
gallery=re.sub("915609476,'[^']*'", "915609476,'轻量版内置 %d 套，安装后可用全部 1,240 套模型。已安装时不用重下。'"%len(keep),gallery).replace('openPacks("11")','openPacks("5")')
changes={'entry.js':s,'collection.js':gallery,'collection/list.json':dump(rows),'collection/ranges.json':dump(ranges),'launcher.html':read('launcher.html').replace('0.9.1 · 29','0.9.1 · 29 Lite')}
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as dst:
 for item in z.infolist():
  if item.filename in skip:continue
  name=item.filename.removeprefix(r)
  dst.writestr(copy(item),changes[name].encode() if name in changes else z.read(item))
with zipfile.ZipFile(out) as dst:
 assert not dst.testzip()
 assert dst.read(root+'Magia')==z.read(root+'Magia')
 assert dst.getinfo(root+'Magia').external_attr>>16&0o111
 for row in rows:
  for mid,_,local in row['models']:
   if local:assert dst.getinfo(r+'home/'+mid+'/model.model3.json').file_size
   else:assert ranges[mid][1]
 print(out.stat().st_size,sorted(keep),len(ranges))
