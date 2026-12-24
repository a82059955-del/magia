"""Build Lite from Build 34, SDK player, and the supplied web and scenario packs."""
import sys,zipfile,json,plistlib,subprocess,tempfile,shutil,re,struct
from pathlib import Path
def once(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b)
def build(base,host,res,out):
 root='Payload/Magia.app/'
 web=root+'www/magica/'
 binary=host.read_bytes()
 assert binary[:8]==bytes.fromhex('cffaedfe0c000001')
 for marker in (b'magiaVoice',b'magiaPacks',b'magiaSaves',b'cn_scenario_img.zip',b'launcher.html',b'MagiaVoice'):
  assert marker in binary,marker
 assert base!=out
 with zipfile.ZipFile(base) as z,zipfile.ZipFile(res/'cn_magica_resource.zip') as images,zipfile.ZipFile(res/'cn_scenario_img.zip') as cg:
  info=plistlib.loads(z.read(root+'Info.plist'))
  assert info['CFBundleVersion']=='34'
  info.update(CFBundleVersion='35',CFBundleShortVersionString='0.9.7')
  patch={root+'Magia':binary,root+'Info.plist':plistlib.dumps(info)}
  def read(n):return z.read(web+n).decode()
  def put(n,s):
   if n.endswith('.js'):
    proc=subprocess.run(['node','--check'],input=s.encode(),capture_output=True)
    if proc.returncode:raise ValueError((n,proc.stderr[-400:]))
   patch[web+n]=s.encode()
  put('launcher.html',once(read('launcher.html'),'0.9.6 · 34 Lite','0.9.7 · 35 Lite'))
  s=once(read('entry.js'),'if(window.homeMenuCommand(c))return','if(window.mg97.command(c)||window.homeMenuCommand(c))return')
  put('entry.js',s+'\n'+Path(__file__).with_name('archive_images.js').read_text()+'\n'+Path(__file__).with_name('client97.js').read_text())
  s=once(read('engine.js'),'document.close()','document.close();window.mg97.bind()')
  s=once(s,"io('write','auto',raw)).catch","io('write','auto',raw)).then(()=>window.mg97.saved()).catch")
  s=once(s,"last='';notice('未保存","last='';window.mg97.failed();notice('未保存")
  s=once(s,'const result=dispatch(...args)','const result=dispatch(...args);window.mg97.response(args[1],result)')
  put('engine.js',s)
  for typ,page in zip('cmed',['Chara','Memoria','Enemy','Doppel']):
   n='js/collection/'+page+'Collection.js'
   s=read(n);m='this.model'+('.toJSON()' if typ in 'ed' else '')
   needle='this.$el.html(this.template({model:'+m+'}));return this}'
   assert needle in s
   s=s.replace(needle,needle.replace('return this}',f'window.mg97.row(this.el,"{typ}",{m});return this}}'),1)
   if typ=='c':s=once(s,'a.detailView=new p(','window.mg97.character(this.model.charaId),a.detailView=new p(')
   put(n,s)
  n='js/collection/StoryCollection.js'
  put(n,once(read(n),'E=ga();','E=ga();window.mg97.gallery(E);'))
  n='talk/voice.js'
  put(n,once(read(n),"{op:'play',cue:id,pack}","{op:'play',cue:id,pack,volume:Math.max(0,Math.min(1,Number(document.cookie.match(/(?:^|; )mgSetting_vo=([0-9.]+)(?:;|$)/)?.[1]??0.5))) }"))
  n='talk/talk.js'
  put(n,once(read(n),"const report=window.mgVoice?.lastStatus?.()||'点击台词后可在此查看上次播放结果'","const report=(window.webkit?.messageHandlers?.magiaVoice?'原生语音已连接 · ':'原生语音未连接 · ')+(window.mgVoice?.lastStatus?.()||'点击台词查看结果')"))
  entries=json.loads(read('stage/zip.json'))['entries']
  offsets={v[0]:int(k) for k,v in entries.items()}
  lookup={}
  for f in cg.infolist():
   if f.is_dir():continue
   cg.fp.seek(f.header_offset+26)
   pos=f.header_offset+30+sum(struct.unpack('<HH',cg.fp.read(4)))
   if pos in offsets:
    i=offsets[pos];assert entries[str(i)][1:3]==[f.compress_size,f.file_size]
    lookup[f.filename.split('scenario/img/')[-1]]=i
  assert len(lookup)==len(entries)
  put('stage/cg97.json',json.dumps(lookup,ensure_ascii=False,separators=(',',':')))
  n='resource/image_web/_json/SecondPartLastInfo.json'
  patch[web+n]=images.read('magica/'+n)
  for f in images.namelist():
   if not f.startswith('magica/resource/image_web/') or not f.endswith('.png'):continue
   if re.search(r'image_web/(memoria/memoria_\d+_s|thumbnail/.+|event/.+/story_collection_title)\.png$',f) and root+'www/'+f not in z.NameToInfo:
    patch[root+'www/'+f]=images.read(f)
  shutil.copyfile(base,out)
  with tempfile.TemporaryDirectory() as tmp:
   for n,data in patch.items():
    path=Path(tmp)/n;path.parent.mkdir(exist_ok=True,parents=True);path.write_bytes(data)
   (Path(tmp)/root/'Magia').chmod(0o755)
   subprocess.run(['zip','-q',str(out),'-@'],input=('\n'.join(patch)+'\n').encode(),cwd=tmp,check=True)
  with zipfile.ZipFile(out) as after:
   assert not after.testzip()
   assert all(after.read(n)==data for n,data in patch.items())
   assert all(after.getinfo(n).CRC==z.getinfo(n).CRC for n in z.namelist() if n not in patch)
   assert after.getinfo(root+'Magia').external_attr>>16&0o111
  print('CG',len(lookup),'updated',len(patch),'bytes',out.stat().st_size)
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:]))
