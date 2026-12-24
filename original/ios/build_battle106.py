"""Build 44 from the unmodified Build 43 IPA and the Apple SDK host."""
from pathlib import Path
from build_reading import once
from build_aac105 import root,web,check
import hashlib,plistlib,sys,subprocess,zipfile,tempfile,shutil

def collection(s):
 s=once(s,"const keys=['5','4','11','12','13']", """catalog['6']=['⑥ 战斗模型','cn_base_03.zip',1422289288,'角色与敌人动作、图集和演出。可检查第一关样本，暂不支持进入战斗。']
catalog['9']=['⑨ 战斗特效','cn_base_06.zip',1135265479,'战斗及剧情特效。可检查 126 组战斗特效配对，暂不支持实时播放。']
const keys=['5','4','11','12','13','6','9']
"""+Path(__file__).with_name('battle106.js').read_text())
 s=once(s,"  renderAAC(key,s)", """  renderAAC(key,s)
  if(s.ready&&(key==='6'||key==='9'))action(key==='6'?'检查首关样本':'检查特效配对',async k=>{
    $('status').textContent='正在读取目录…'
    try{
      messages[k]=await inspectBattlePack(k,invoke,t=>{$('status').textContent=t})
    }catch(err){
      messages[k]='检查未完成 · '+String(err.message||err)+'。可尝试重新校验。'
    }
  })""")
 s=once(s,"if(location.hash===\"#packs\")openPacks(\"5\")", """if(location.hash==='#packs')openPacks('5')
 if(location.hash==='#battlePacks')openPacks('6')""")
 return s

def entry(s):
 return once(s,"   if(scene)button('继续剧情'", """   if(cancel&&!scene&&window.webkit?.messageHandlers?.magiaPacks){
     button('查看战斗资源',async()=>{
       await window.iosGame.flush()
       location.replace('/magica/collection.html#battlePacks')
     })
   }
   if(scene)button('继续剧情'""")

def patch(z):
 def read(n):return z.read(web+n).decode()
 return {'collection.js':collection(read('collection.js')),
         'collection.css':read('collection.css')+'\n#panel #tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}#panel #tabs button{min-width:0} @media(max-width:430px){#panel #tabs{grid-template-columns:repeat(3,minmax(0,1fr))}}\n',
         'entry.js':entry(read('entry.js')),
         'launcher.html':once(read('launcher.html'),'0.9.15 · 43 Lite','0.9.16 · 44 Lite')}
def build(base,host,out):
 if out in (base,host) or out.exists():raise ValueError('choose a new output')
 with base.open('rb') as f:
  if hashlib.file_digest(f,'sha256').hexdigest()!='6e893210edad37d8c3b35f2a5bc55c260a8186ef63ad632eaa6f1d12fbea3d0f':raise ValueError('expected build 43')
 binary=host.read_bytes()
 check(binary)
 for marker in (b'magiaVoice',b'magiaSaves',b'magiaPacks',b'magia.aac',b'aacPause',b'AVAudioPlayer',b'cn_base_03.zip',b'cn_base_06.zip'):
  if marker not in binary:raise ValueError(marker)
 with zipfile.ZipFile(base) as z,tempfile.TemporaryDirectory(dir=out.parent) as folder:
  stage=Path(folder)
  data={web+n:s.encode() for n,s in patch(z).items()}
  meta=plistlib.loads(z.read(root+'Info.plist'))
  meta.update(CFBundleVersion='44',CFBundleShortVersionString='0.9.16')
  data[root+'Info.plist']=plistlib.dumps(meta)
  data[root+'Magia']=binary
  for n,b in data.items():
   if n.endswith('.js'):subprocess.run(['node','--check'],input=b,check=True)
   path=stage/n;path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(b)
  (stage/root/'Magia').chmod(0o755)
  tmp=stage/'new.ipa'
  shutil.copyfile(base,tmp)
  subprocess.run(['zip','-q',str(tmp),'-@'],cwd=stage,input=('\n'.join(data)+'\n').encode(),check=True)
  with zipfile.ZipFile(tmp) as a:
   assert a.testzip() is None and len(z.namelist())==len(a.namelist())
   assert all(a.read(n)==b for n,b in data.items())
   assert all(a.getinfo(n).CRC==z.getinfo(n).CRC for n in z.namelist() if n not in data)
   assert a.getinfo(root+'Magia').external_attr>>16&0o111
  tmp.rename(out)
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:]))
