"""Build 44 from the unmodified Build 43 IPA and the Apple SDK host."""
from pathlib import Path
from build_reading import once
from cross.check_layout import check
import hashlib,plistlib,sys,subprocess,zipfile,tempfile,shutil
root='Payload/Magia.app/'
web=root+'www/magica/'


def collection(s):
 s=once(s,"const keys=['5','4','11','12','13']", """catalog['2']=['图鉴图片','cn_base_02.zip',957669887,'可选补充包 · 按文件路径查找图鉴原图，未匹配时保留缺图提示。']
catalog['6']=['⑥ 战斗模型','cn_base_03.zip',1422289288,'角色与敌人动作、图集和演出。可检查第一关样本，暂不支持进入战斗。']
catalog['9']=['⑨ 战斗特效','cn_base_06.zip',1135265479,'战斗及剧情特效。可检查 126 组战斗特效配对，暂不支持实时播放。']
const keys=['5','4','11','12','13','2','6','9']
"""+
 Path(__file__).with_name('battle106.js').read_text())
 # 43 底包由旧 AAC 宿主构建，先剥掉其 AAC 转换 UI（函数块、调用、轮询条件），再插入战斗资源检查动作
 s=once(s,"""let watchingAAC=false
function renderAAC(key,s){
 const a=s.aac||{},phase=a.phase
 watchingAAC=false
 if(!['12','13'].includes(key)||!s.ready)return
 const phaseName={index:'正在索引',running:'转换中',paused:'已暂停',space:'空间不足',error:'请重新校验语音包',done:'扫描完成'}
 const done=a.done||0,total=a.total||0,skip=a.skip||0
 const label=phaseName[phase]||'等待索引'
 $('status').textContent='已安装 · AAC '+label+(total?' · '+done+'/'+total+' · 已转 '+(done-skip)+' · 跳过 '+skip:'')
 if(total){
   $('progress').max=total
   $('progress').value=done
 }
 watchingAAC=!phase||phase==='index'||phase==='running'
 if(phase==='running')action('暂停转换',k=>invoke(k,'aacPause'))
 if(phase==='paused'||phase==='space')action('继续转换',k=>invoke(k,'aacResume'))
}
""","")
 s=once(s,"  renderAAC(key,s)\n","")
 s=once(s,"if(!busy&&(downloading||(watchingAAC&&$('panel').open)))refresh()","if(!busy&&downloading)refresh()")
 s=once(s,"  if(s.ready)action('重新校验'", """  if(s.ready&&(key==='6'||key==='9'))action(key==='6'?'检查首关样本':'检查特效配对',async k=>{
    $('status').textContent='正在读取目录…'
    try{
      messages[k]=await inspectBattlePack(k,invoke,t=>{$('status').textContent=t})
    }catch(err){
      messages[k]='检查未完成 · '+String(err.message||err)+'。可尝试重新校验。'
    }
  })
  if(s.ready)action('重新校验'""")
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

def voice(s):
 # 43 底包由旧 AAC 宿主构建，把其语音提示文案还原为原生播放器的文案
 s=once(s,"unsupported:'非明文或暂不支持的格式',space:'转换空间不足'","unsupported:'未识别的音频'")
 s=once(s,"ended:'AAC 播放结束'","ended:'播放器已输出采样'")
 return s

def patch(z):
 def read(n):return z.read(web+n).decode()
 return {'collection.js':collection(read('collection.js')),
         'collection.css':read('collection.css')+'\n#panel #tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}#panel #tabs button{min-width:0} @media(max-width:430px){#panel #tabs{grid-template-columns:repeat(3,minmax(0,1fr))}}\n',
         'entry.js':entry(read('entry.js')),
         'talk/voice.js':voice(read('talk/voice.js')),
         'launcher.html':once(read('launcher.html'),'0.9.15 · 43 Lite','0.9.16 · 44 Lite')}
def build(base,host,out):
 if out in (base,host) or out.exists():raise ValueError('choose a new output')
 with base.open('rb') as f:
  if hashlib.file_digest(f,'sha256').hexdigest()!='6e893210edad37d8c3b35f2a5bc55c260a8186ef63ad632eaa6f1d12fbea3d0f':raise ValueError('expected build 43')
 binary=host.read_bytes()
 check(binary)
 for marker in (b'magiaVoice',b'magiaSaves',b'magiaPacks',b'magia.voice',b'criAtomPlayer_CreateHcaPlayer',b'cn_base_03.zip',b'cn_base_06.zip'):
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
