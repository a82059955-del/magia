"""Build 39 from the verified build 38 Lite. Keep the original session and battle logic."""
from pathlib import Path
from build_reading import once
import zipfile,subprocess,sys,tempfile,plistlib,shutil
ROOT='Payload/Magia.app/'
WEB=ROOT+'www/magica/'
def engine(s):
 s=once(s,'document.close();window.mg97.bind()','document.close();window.mg97.bind();window.mgQuest101.bind()')
 return once(s,' window.iosGame={\n   companion:',""" function recovery(action,params){
   if(blocked)throw Error('正在恢复存档')
   const r=session.dispatch('POST','/magica/api/quest/native/recovery/'+action,JSON.stringify(params))
   if(r.status!==200||r.body?.resultCode!=='success')throw Error('出击记录无法核对')
   return r.body
 }
 const checkPreparation=()=>recovery('check',{}).pendingBattle
 const canCancelPreparation=p=>!!(p&&p.preparationOnly===true&&!p.tutorialPreparation&&!p.recoveryKind&&
   Number.isSafeInteger(p.questBattleId)&&p.questBattleId>0&&typeof p.userQuestBattleResultId==='string'&&p.userQuestBattleResultId)
 window.iosGame={
   checkPreparation,canCancelPreparation,
   cancelPreparation(id){
     const p=checkPreparation()
     if(!canCancelPreparation(p)||p.userQuestBattleResultId!==id)throw Error('出击记录已变更')
     recovery('cancel',{userQuestBattleResultId:id})
   },
   companion:""")
def entry(s):
 i=s.rindex(';(()=>{')
 s=s[:i]+Path(__file__).with_name('quest101.js').read_text()+'\n'+s[i:]
 s=once(s,'if(window.mg99.command(c)||','if(window.mgQuest101?.command(c)||window.mg99.command(c)||')
 s=once(s,"if(b===q('.exit'))return finish(true)","""if(b===q('.exit')){
    if(mode==='load'||info.canSkip===false&&mode!=='error')return
    if(mode!=='error')return finish(true)
    if(writing)return
    writing=true
    window.mgVoice?.stop()
    return window.mgQuest101.leave().catch(()=>{writing=false;q('p').textContent='保存失败，请重试返回'})
  }""")
 s=once(s,"if(!closed&&info.resume98){","""if(!closed&&(!groups||!Array.isArray(groups.group_1)||!groups.group_1.length))return failed('剧情内容缺失')
 if(!closed&&info.resume98){""")
 return s
def build(base,out):
 if out==base:raise ValueError('input collision')
 with zipfile.ZipFile(base) as z,tempfile.TemporaryDirectory() as d:
  tmp=Path(d)
  meta=plistlib.loads(z.read(ROOT+'Info.plist'))
  assert meta['CFBundleVersion']=='38'
  meta.update(CFBundleVersion='39',CFBundleShortVersionString='0.9.11')
  patch={ROOT+'Info.plist':plistlib.dumps(meta)}
  for name,fn in [('engine.js',engine),('entry.js',entry),('launcher.html',lambda s:once(s,'0.9.10 · 38 Lite','0.9.11 · 39 Lite'))]:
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
