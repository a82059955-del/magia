"""Build 41. Reuse the original Android session, QuestStoryOnly and native iOS host."""
from pathlib import Path
import hashlib,sys,tempfile,plistlib,shutil,zipfile,subprocess
from build_reading import once
ROOT='Payload/Magia.app/'
WEB=ROOT+'www/magica/'
def local(n):return Path(__file__).with_name(n).read_text()
def engine(s):
 s=once(s,' const canCancelPreparation=p=>',local('recovery103.js')+' const canCancelPreparation=p=>')
 s=once(s,'   checkPreparation,canCancelPreparation,','   checkPreparation,canCancelPreparation,ordinaryPaid,abandonPaid,resumeScene,')
 s=once(s,"if(blocked||store.load('progress').profile.battleSession)", """const progress=store.load('progress').profile
     if(blocked||progress.battleSession||progress.scene0Session)""")
 return s
def entry(s):
 s=once(s,'async function scenario(id){','async function scenario(id,cache){')
 s=once(s,'return (await read(advIndex[key]))[key]',"""const chunk=advIndex[key]
 if(!cache)return (await read(chunk))[key]
 if(!cache.has(chunk))cache.set(chunk,await read(chunk))
 return cache.get(chunk)[key]""")
 old=local('quest101.js')
 t=once(old,' let active=false',local('route103.js')+' let active=false')
 t=once(t,"const cancel=window.iosGame.canCancelPreparation(row)&&(home||id===request?.questId)", """const match=home||id===request?.questId
   const scene=home&&row?.scene0StoryOnly===true
   const cancel=window.iosGame.canCancelPreparation(row)&&match&&(!row?.scene0StoryOnly||scene)
   const paid=match&&window.iosGame.ordinaryPaid?.(row)""")
 t=once(t,'let busy=false,committed=false',"""if(scene)msg.textContent='Scene 0 · '+row.questBattleId+'\\n'+(row.preparationOnly?
      '入场准备未完成。取消准备会保留已读剧情，不消耗剧情票。':
      '剧情尚未结算。继续原剧情流程不会重复扣票。')
   if(paid)msg.textContent='关卡 '+row.questBattleId+' · 本场已入场，消耗 '+row.usedAp+' AP。\\n此版本无法恢复原生战斗。可以保留记录或退出本场。'
   let busy=false,committed=false
   function close(){panel.remove();active=false}""")
 t=once(t,"'取消记录尚未写入，请重试保存。'","'变更尚未写入，请重试保存。'")
 t=once(t,'keep.hidden=true','keep.hidden=true;for(const other of box.querySelectorAll?.("button")||[])if(other!==b)other.disabled=true')
 t=once(t,"if(cancel)button('取消出击准备',async()=>{","""if(scene)button('继续剧情',()=>continueScene(row,close))
   if(paid){
     let armed=false,allowConfirm=false
     const exit=button('退出本场',async()=>{
       if(!armed){
         armed=true
         msg.textContent='确认退出关卡 '+row.questBattleId+'？已消耗的 '+row.usedAp+' AP 不退还，不会发放奖励。'
         exit.textContent='确认退出本场'
         exit.disabled=true
         setTimeout(()=>{allowConfirm=true;exit.disabled=false},850)
         busy=false
         return
       }
       if(!allowConfirm){busy=false;return}
       if(!committed){window.iosGame.abandonPaid(id,row.questBattleId,row.recoveryEpoch,true);committed=true}
       await leave('MyPage')
     })
   }
   if(cancel)button(scene?'取消剧情准备':'取消出击准备',async()=>{""")
 t=once(t,"await leave(request?.retireUrl","await leave(scene?'Scene0Top':request?.retireUrl")
 t=once(t,'window.mgQuest101={bind,command,leave:()=>leave(page())}',"""window.mgQuest101={bind,command,storyReady,leave:()=>leave(page()==='QuestStoryOnly'&&window.require?.('backboneCommon')?.questStoryOnlyModel?.questBattleModel?.sceneZeroStoryIds?'Scene0Top':page())}""")
 return once(s,old,t)
def story(s):
 return once(s,'b.historyArr=["MyPage","MainQuest","QuestStoryOnly"];y()', 'b.historyArr=["MyPage","MainQuest","QuestStoryOnly"];window.mgQuest101.storyReady(b.questStoryOnlyModel,y)')
def build(base,out):
 if out==base:raise ValueError('input collision')
 with base.open('rb') as f:
  if hashlib.file_digest(f,'sha256').hexdigest()!='64bc1528685fa0ad96524e9a8bb7d314ae339e061c7848ad91086e359192f16b':raise ValueError('expected Build 40')
 with zipfile.ZipFile(base) as z,tempfile.TemporaryDirectory() as d:
  tmp=Path(d)
  meta=plistlib.loads(z.read(ROOT+'Info.plist'))
  meta.update(CFBundleVersion='41',CFBundleShortVersionString='0.9.13')
  patch={ROOT+'Info.plist':plistlib.dumps(meta)}
  for name,fn in [('engine.js',engine),('entry.js',entry),('js/quest/QuestStoryOnly.js',story),('launcher.html',lambda s:once(s,'0.9.12 · 40 Lite','0.9.13 · 41 Lite'))]:
   patch[WEB+name]=fn(z.read(WEB+name).decode()).encode()
  stage=tmp/'stage'
  for n,data in patch.items():
   if n.endswith('.js'):
    r=subprocess.run(['node','--check'],input=data,capture_output=True)
    if r.returncode:raise ValueError((n,r.stderr[-460:]))
   dest=stage/n;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
  shutil.copyfile(base,out)
  subprocess.run(['zip','-q',str(out),'-@'],cwd=stage,input=('\n'.join(patch)+'\n').encode(),check=True)
  with zipfile.ZipFile(out) as a:
   assert a.testzip() is None and len(a.namelist())==len(z.namelist())
   assert all(a.read(n)==data for n,data in patch.items())
   assert all(a.getinfo(n).CRC==z.getinfo(n).CRC for n in z.namelist() if n not in patch)
   print('Verified',out.stat().st_size)
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:]))
