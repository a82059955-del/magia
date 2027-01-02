// SPDX-License-Identifier: GPL-3.0-only
// CN TopScene owns the logo motion and the first tap during the introduction.
// The offline client owns only TOUCH SCREEN and the 1.8.9 local overlay.
async function launchTitle7119(h,ask,send,catalog,explicit){
 const host=document.createElement('div'),oldBody=document.body.style.cssText
 const shadow=host.attachShadow({mode:'open'}),prior=window.nativeCallback
 host.id='launchTitle7119'
 host.style.cssText='position:fixed;inset:0;z-index:2147483645;overflow:hidden;text-align:center'
 shadow.innerHTML='<link rel="stylesheet" href="/magica/css/top/Top.css"><div id="TopPage">'+
   /* TITLE7119 */null+'</div>'
 const title=shadow.getElementById('TopPage'),button=shadow.getElementById('manage7119')
 title.style.cssText='position:absolute;top:50%;left:50%;transform-origin:0 0;visibility:hidden'
 button.style.cssText='position:absolute;top:12px;right:16px;left:auto;bottom:auto;border:0;padding:0;color:#aa843c;z-index:81;font-weight:bold;font-size:15px'
 shadow.getElementById('copy').style.margin='0'
 const resize=()=>{
   const scale=Math.min(innerWidth/1024,innerHeight/576)
   title.style.height=Math.max(576,innerHeight/scale)+'px'
   title.style.transform='scale('+scale+') translate(-50%,-50%)'
 }
 document.body.style.cssText='margin:0;background:transparent;color:transparent;overflow:hidden'
 document.body.append(host)
 resize()
 addEventListener('resize',resize)
 let started=false,visible=false,closed=false,frame=null,sequence=0,calendar,rotation
 let showManager=explicit
 const path='/magica/launcher7119/'
 function restoreCallback(){
   if(prior===undefined)delete window.nativeCallback
   else window.nativeCallback=prior
 }
 let resolveReady,rejectReady
 const presented=new Promise((ok,fail)=>{resolveReady=ok;rejectReady=fail})
 function ready(){
   if(closed||visible)return
   visible=true
   title.style.visibility='visible'
   send('titleView7119',{open:true}).then(resolveReady,rejectReady)
 }
 function disposeFrame(){
   if(frame){frame.remove();frame=null}
 }
 async function close(){
   closed=true
   disposeFrame()
   restoreCallback()
   removeEventListener('resize',resize)
   if(started)window.__mgDisplay20('game:302')
   host.remove()
   document.body.style.cssText=oldBody
   if(visible)await send('titleView7119',{open:false})
 }
 try{
   if(!explicit){
     window.nativeCallback=ready
     started=!!window.__mgDisplay20?.('game:301')
   }
   if(!started)ready()
   await presented
 }catch(e){await close();throw e}
 async function mount(){
   if(frame)return
   if(!calendar){
     const response=await fetch(path+'calendar.json')
     if(!response.ok)throw Error('无法读取本地日历')
     calendar=await response.json()
   }
   frame=document.createElement('iframe')
   frame.title='本地游玩'
   frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483646;background:#1b1029'
   await new Promise((ok,fail)=>{
     frame.onload=()=>frame.contentWindow.MagiaOfflineOverlay?ok():fail(Error('本地管理组件未载入'))
     frame.onerror=()=>fail(Error('无法读取本地管理页面'))
     frame.src=path+'index.html'
     document.body.append(frame)
   })
 }
 const text={intro:'使用已导入的本地资源。',profiles:'选择本地档案',newTitle:'新号',
   newDescription:'新号 · 从初始角色开始',partialTitle:'100级进度',progressDescription:'100级进度',
   fullTitle:'全解锁',fullDescription:'全解锁',note:'使用本地存档',enter:'进入本地游玩',back:'返回标题'}
 const presetNames={new:'新号档',progress:'进度档',full:'全解锁档'}
 const named=id=>'s'+id
 let scale=Number(localStorage.getItem('mgPickerScale7119'))||100
 let pendingPreset
 async function choice(info){
   const {cur,items,p,pending,error,at}=info
   if(!showManager){
     const manage=await new Promise(ok=>{
       button.onclick=()=>ok(true)
       shadow.getElementById('touchScreen').onclick=()=>ok(false)
     })
     if(!manage)return {index:0}
     showManager=true
   }
   try{await mount()}catch(e){e.launcherFailed=true;throw e}
   const selectedPreset=named(cur.id),night=new Date().getHours()>=19||new Date().getHours()<5
   let message=error||'',locked=pending||p.nativePrologue?.phase==='opening'
   rotation=null
   if(!locked)try{rotation=await h.manage('activity71')}catch(e){message=message||e.message}
   const input=at==='跟随系统'||at>'2024-07-31 14:59:59'?'2024/06/08 12:00:00':at.replaceAll('-','/')
   const child=frame.contentWindow,mode=h.mode7119()
   let backup=false
   if(!locked)try{backup=await h.canRestore7119()}catch(e){message=message||e.message}
   const snapshot={version:1,token:'',sequence:++sequence,title:'本地游玩',text,selectedPreset,
     slots:items.map(x=>({id:named(x.id),builtin:false,template:x.template,label:x.name,error:null,
       revision:sequence,hasBackup:x.id===cur.id&&backup})),
     slotBusy:false,slotMessage:error||'',canManage:!locked,canEnter:true,canClose:true,starting:false,
     message:locked?'当前档案有未完成的战斗或剧情，可直接进入处理或切换存档。':message,
     uiScale:scale,ownQuestSupport:mode==='own',soloQuestSupport:mode==='solo',
     palette:night?{panel:'#1b1029',text:'#f5ecfb',accent:'#ff7ac2',border:'#ff80c0'}:
       {panel:'#ffffff',text:'#2a1a3b',accent:'#d63384',border:'#b53c8c'},
     calendar:{mode:'historical',input,browser:calendar,requestId:0,message:''},
     activityOverride:rotation,activityOverrideBusy:false,activityOverrideCompletion:sequence,
     activityOverrideError:!rotation,activityOverrideErrorCode:locked?'activity_override_pending_battle':''}
   if(pendingPreset){
     snapshot.presetRequestTarget=pendingPreset.preset
     snapshot.presetRequestCompletion=pendingPreset.presetRequestId
     snapshot.presetRequestAccepted=pendingPreset.preset===selectedPreset
     pendingPreset=null
   }
   frame.style.pointerEvents='auto'
   const cmd=await new Promise((ok,fail)=>{
     let taken=false
     child.MagiaOverlayHost={send(raw){
       if(taken||closed||frame?.contentWindow!==child)return
       const m=JSON.parse(raw)
       if(m.version!==1||m.token!==''||m.command==='calendarPreview')return
       if(m.command==='setUiScale'){
         if(Number.isInteger(m.uiScale)&&m.uiScale>=25&&m.uiScale<=150){
           scale=m.uiScale
           localStorage.setItem('mgPickerScale7119',String(scale))
         }
         return
       }
       if(m.command!=='selectPreset'&&m.preset&&m.preset!==selectedPreset)return
       taken=true
       frame.style.pointerEvents='none'
       ok(m)
     }}
     try{
       if(!child.MagiaOfflineOverlay.apply(snapshot))throw Error('本地游玩页面版本不匹配')
     }catch(e){e.launcherFailed=true;fail(e)}
   })
   const again={index:8}
   if(cmd.command==='back'){
     disposeFrame()
     showManager=false
     if(!started){
       window.nativeCallback=()=>{if(!closed)send('titleView7119',{open:true})}
       started=!!window.__mgDisplay20?.('game:301')
     }
     return again
   }
   if(cmd.command==='enter'){
     // A draft is only a date change after an explicit selection. Never
     // replace the system clock, or reset elapsed time, on an untouched Enter.
     if(!locked&&cmd.requestId>0)await h.manage('clock',{input:cmd.time.replaceAll('/','-').replace(' ','T')})
     return {index:0}
   }
   if(cmd.command==='selectPreset'){
     pendingPreset=cmd
     const row=items.find(x=>named(x.id)===cmd.preset)||items.find(x=>x.template===cmd.preset)
     if(row){
       if(!await h.manage('select',{id:row.id,recover69:true}))await recoveryMenu69(h,ask,row)
     }else if(Object.keys(presetNames).includes(cmd.preset))await create(cmd.preset)
     return again
   }
   if(locked)throw Error('请先进入游戏处理未完成的进度')
   if(cmd.command==='activityOverrideSet'){
     if(!rotation||cmd.expectedRevision!==rotation.revision)throw Error('活动资料已变更，请重新选择')
     const {slot,bank,version71,revision}=rotation
     await h.manage(cmd.axis==='mirror'?'mirror64':'activity71',
       {slot,bank,version71,revision,axis:cmd.axis,selectionId:cmd.selectionId})
   }else if(cmd.command==='setQuestSupport'){
     await h.manage('support69',{id:cur.id,mode:cmd.action==='friend'?'normal':cmd.action})
   }else if(cmd.command==='manageProfile'){
     const action=cmd.action
     if(action==='more'){
       const extra=await ask('更多管理',cur.name,['管理存档与备份','游戏时间','历史活动','镜界活动','返回'])
       // Discard the Android date draft before opening the iOS clock or
       // activity picker, so Enter cannot overwrite a newer selection.
       if(extra.index>=0&&extra.index<4)disposeFrame()
       return {index:[3,1,7,6][extra.index]??8}
     }
     if(action==='import')return {index:4}
     if(action==='export')return {index:5}
     if(action==='edit')await showEditor711(h,ask,send)
     else if(action==='clearGachaHistory')await cleanHistory69(h,ask,p)
     else if(action==='reset'||action==='restore'){
       const yes=await ask(action==='reset'?'重置当前档案':'恢复重置前备份',
         cur.name+' · '+(action==='reset'?'会替换此前的重置备份。':'将与重置前的进度互换。'),['取消','确认'])
       if(yes.index===1)await h.manage(action)
     }else if(action==='fork'||action==='rename'){
       const v=await ask('存档名称','请输入不重复的名称',['保存','取消'],action==='rename'?cur.name:'')
       if(v.index===0)await h.manage(action==='fork'?'copy':'rename',{name:v.text})
     }else if(/^create(New|Progress|Full)$/.test(action))await create(action.slice(6).toLowerCase())
   }else if(cmd.command==='deleteProfiles'){
     // The iOS database deletes one active slot + four records in a
     // single transaction. Never switch targets underneath a confirmation.
     if(cmd.selections.length!==1||cmd.selections[0].id!==selectedPreset||
        cmd.selections[0].revision!==sequence||items.length<2)throw Error('请先选择要删除的档案，并至少保留一个存档')
     const yes=await ask('删除存档','将永久删除「'+cur.name+'」和本档全部备份，请输入存档名称。',['取消','确认删除'],'')
     if(yes.index===1&&yes.text===cur.name)await h.manage('delete69',{confirm:cur.id})
   }
   return again
 }
 async function create(template){
   const v=await ask('新建独立存档',presetNames[template],['新建','取消'],presetNames[template])
   if(v.index===0)await h.manage('new',{template,name:v.text})
 }
 return {close,choice}
}
