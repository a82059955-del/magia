// MG33_SLOTS — use the engine's existing bank codec for all profile data.
async function slots33(P,catalog,send,legacy,now=Date.now){
 const fail=message=>{throw Error(message||'存档格式或版本不兼容')}
 const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
 const presets=['progress','full','new']
 const kind=p=>({'imported-progress':'progress','halfway':'progress','full-unlock':'full','new':'new'})[p.kind]
 const open=m=>P.createStore({get:k=>m.get(k)??null,set(k,v){m.set(k,v);return true},list:()=>JSON.stringify([...m.keys()])})
 function read(raw){
   const obj=JSON.parse(raw)
   if(obj?.format!==1||!Array.isArray(obj.records)||obj.records.length>256||
      obj.records.some(r=>!Array.isArray(r)||r.length!==2||r.some(x=>typeof x!=='string')))fail()
   const m=new Map(obj.records),store=open(m)
   if(m.size!==obj.records.length||store.selected()!=='progress')fail()
   const saved=store.load('progress'),p=saved?.profile
   if(!p?.state?.gameUser?.userId||!p.state.user||!kind(p))fail()
   const c=p.contentClock
   if(c&&(c.version!==1||!['historical','system'].includes(c.mode)||!Number.isSafeInteger(c.selectedAt)||c.selectedAt<0||
      c.mode==='historical'&&(!Number.isSafeInteger(c.anchor)||c.anchor<Date.UTC(2000,0,1)||c.anchor>=Date.UTC(2100,0,1))))fail()
   return {obj,m,store,p,revision:saved.revision}
 }
 const idle=p=>{
   if(p.battleSession||p.scene0Session||p.state.gameUser.userQuestBattleResultId)
     fail('请先继续或退出未完成的战斗或剧情')
 }
 const encode=(m,obj={})=>JSON.stringify({...obj,format:1,at:now(),records:[...m]})
 const date=s=>{
   if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(s))fail('日期格式错误')
   const n=Date.parse(s+'Z')
   if(!(n>=Date.UTC(2017,7,22)&&n<=Date.UTC(2024,6,31,14,59,59))||new Date(n).toISOString().slice(0,19)!==s)
     fail('请选择 2017/08/22 至 2024/07/31 14:59:59 之间的时间')
   return n
 }
 function seed(template){
   if(!presets.includes(template))fail()
   const m=new Map(),s=open(m)
   s.save('progress',P.createInitial(catalog,template,now()),0)
   s.select('progress')
   return encode(m)
 }
 let rev=await send('rev'),index=JSON.parse(await send('get',{slot:'index'})||'null')
 let pending=Promise.resolve()
 function commit(values,next,observed){
   const run=async()=>{
     if(observed!==undefined&&observed!==rev)fail('存档已变更，请重新打开菜单')
     if(next)values.index=JSON.stringify(next)
     const token=await send('commit',{rev,values})
     if(!token)fail('存档提交失败')
     rev=token
     if(next)index=next
   }
   pending=pending.catch(()=>{}).then(run)
   return pending
 }
 function label(name,items,except){
   name=name.trim()
   if(!name||name.length>80||/[\x00-\x1f]/.test(name)||items.some(x=>x.id!==except&&x.name===name))fail('请使用不重复的 1–80 字名称')
   return name
 }
 function add(next,values,name,raw,backup){
   const id=uid(),template=kind(read(raw).p)
   if(next.items.some(x=>x.id===id))fail()
   next.items.push({id,name:label(name,next.items),template})
   values['auto_'+id]=raw
   if(backup){read(backup);values['backup_'+id]=backup}
   return id
 }
 if(!index){
   if(rev)fail('存档索引缺失，未覆盖原数据')
   const next={version:1,items:[],active:''},values={}
   // Read both legacy stores without modifying either. Publish everything in one transaction.
   for(const [source,old] of [['网页',await legacy()],['原生',await send('legacy')]]){
     const db=old.profiles?JSON.parse(old.profiles):{items:[],active:'legacy'}
     const keys=new Set([...db.items.map(x=>x.id),...Object.keys(old).filter(x=>/^(auto|backup)(-[a-f0-9]{32})?$/.test(x)).map(x=>x.split('-')[1]||'legacy')])
     for(const key of keys){
       const suffix=key==='legacy'?'':'-'+key,raw=old['auto'+suffix],backup=old['backup'+suffix]
       if(!raw&&!backup)continue
       const item=db.items.find(x=>x.id===key)
       const name=(source+' · '+(item?.name||'原有进度')).slice(0,70)
       let unique=name,i=1
       while(next.items.some(x=>x.name===unique))unique=name+' '+(++i)
       const id=add(next,values,unique,raw||backup,backup)
       if(!next.active||source==='网页'&&key===db.active)next.active=id
     }
   }
   if(!next.active)next.active=add(next,values,'初始进度',seed('progress'))
   await commit(values,next)
 }
 if(index.version!==1||!Array.isArray(index.items)||!index.items.some(x=>x.id===index.active)||
    index.items.some(x=>!/^[a-f0-9]{32}$/.test(x.id)||!presets.includes(x.template)))fail()
 const get=(id,indexKey='auto')=>send('get',{slot:indexKey+'_'+id})
 const current=()=>index.items.find(x=>x.id===index.active)
 const clone=()=>JSON.parse(JSON.stringify(index))
 // Remap only namespace keys. Bank payloads and revision numbers stay byte-for-byte intact.
 function translate(records,from,to){
   if(!presets.includes(from)||!presets.includes(to))fail()
   const result=new Map()
   const allowed=new RegExp('^off3_(?:(?:bak_)?'+from+'_(?:head|[ab]_(?:[0-9]|[12][0-9]|3[01]))|diag_'+from+'|(?:activity|replay)_'+from+'(?:_[a-z0-9]{1,10})?)$')
   for(const [k,v] of records){
     if(k==='off3_selected'){if(JSON.parse(v).id!==from)fail();continue}
     if(!allowed.test(k))fail()
     // Android's activity preferences identify the profile in both the key
     // and value. Bank data, stage progress and replay files stay untouched.
     let value=v
     if(k.startsWith('off3_activity_')&&from!==to){
       const r=JSON.parse(v)
       if(r.profileId!==from)fail('活动设置与档案不一致')
       if(r.generation==='legacy'){
         if(r.slotId!==from)fail('活动草稿与档案不一致')
         r.slotId=to
       }
       value=JSON.stringify({...r,profileId:to})
     }
     result.set(k.replace('_'+from,'_'+to),value)
   }
   result.set('off3_selected',JSON.stringify({id:to}))
   return result
 }
 async function manage(action,arg={}){
   const observed=rev,next=clone(),values={},id=index.active,item=current()
   const raw=await get(id),{p,m,obj,store,revision}=read(raw)
   if(action!=='select')idle(p)
   if(action==='mirror64'){
     if(obj.result48)fail('请先进入游戏处理上次结算')
     const control=mirrorControl64(m,store,catalog,now)
     const edit=arg.selectionId!==undefined
     const result=edit?control.request('set',{axis:'mirror',selectionId:arg.selectionId,expectedRevision:arg.revision}):
       control.request('get')
     if(result.status!==200)fail('镜界活动设置已变更或尚未解锁，请重新选择')
     if(!edit)return result.body
     values['auto_'+id]=encode(m,obj)
   }else if(action==='clock'){
     if(arg.input)p.contentClock={version:1,mode:'historical',anchor:date(arg.input),selectedAt:now()}
     else delete p.contentClock
     store.save('progress',p,revision)
     values['auto_'+id]=encode(m,obj)
   }else if(action==='select'){
     if(!index.items.some(x=>x.id===arg.id))fail()
     read(await get(arg.id))
     next.active=arg.id
   }else if(action==='rename'){
     next.items.find(x=>x.id===id).name=label(arg.name,next.items,id)
   }else if(action==='backup'){
     values['backup_'+id]=raw
   }else if(action==='restoreBackup'){
     const backup=await get(id,'backup')
     if(!backup)fail('没有手动备份')
     idle(read(backup).p)
     values['auto_'+id]=backup
     values['backup_'+id]=raw
   }else if(action==='reset'){
     values['reset_'+id]=raw
     values['auto_'+id]=seed(item.template)
   }else if(action==='restore'){
     const backup=await get(id,'reset')
     if(!backup)fail('没有重置前备份')
     idle(read(backup).p)
     values['auto_'+id]=backup
     values['reset_'+id]=raw
   }else if(action==='new'||action==='copy'){
     next.active=add(next,values,arg.name,action==='copy'?raw:seed(arg.template))
   }else if(action==='snapshot'){
     return send('export',{raw})
   }else if(action==='export'){
     const preset=item.template,files={}
     const calendar=p.contentClock?.mode==='historical'?p.contentClock:null
     files['preferences.json']=JSON.stringify({calendar,draft:null})
     for(const [k,v] of translate(m,'progress',preset))files['state/'+k+'.json']=v
     return send('export',{label:item.name,preset,files})
   }else if(action==='import'){
     const pack=await send('import')
     if(!pack)return false
     let data=pack.raw
     if(!data){
       const {files,preset}=pack,rows=[]
       const prefs=JSON.parse(files['preferences.json'])
       if(!prefs||typeof prefs!=='object'||Array.isArray(prefs)||Object.keys(prefs).some(k=>!['calendar','draft'].includes(k)))fail()
       for(const [path,v] of Object.entries(files)){
         if(path==='preferences.json')continue
         if(!path.startsWith('state/')||!path.endsWith('.json'))fail()
         rows.push([path.slice(6,-5),v])
       }
       const map=translate(rows,preset,'progress')
       data=encode(map)
       const imported=read(data)
       if(kind(imported.p)!==preset)fail()
       if(prefs.calendar){
         const c=prefs.calendar
         if(c.mode!=='historical'||c.version!==1||!Number.isSafeInteger(c.anchor)||!Number.isSafeInteger(c.selectedAt)||c.selectedAt<0)fail()
         date(new Date(c.anchor).toISOString().slice(0,19))
         imported.p.contentClock={version:1,mode:'historical',anchor:c.anchor,selectedAt:c.selectedAt}
         imported.store.save('progress',imported.p,imported.revision)
         data=encode(map)
       }
     }
     const loaded=read(data)
     idle(loaded.p)
     if(loaded.p.activityOverrideInitial||[...loaded.m.keys()].some(k=>k.startsWith('off3_activity_progress'))){
       const control=mirrorControl64(loaded.m,loaded.store,catalog,now)
       if(control.request('get').status!==200)fail('导入的活动设置与档案不一致')
     }
     let base=(pack.label||'导入存档').slice(0,70),name=base,i=1
     while(next.items.some(x=>x.name===name))name=base+' '+(++i)
     next.active=add(next,values,name,data)
   }else fail()
   if(values['auto_'+id])read(values['auto_'+id])
   await commit(values,next,observed)
   return true
 }
 return {
   list:clone,manage,
   async profile(){return read(await get(index.active)).p},
   bind(){
     const id=index.active
     return async(op,key,value)=>{
       if(key==='profiles'&&op==='read')return ''
       if(!['auto','backup'].includes(key)||index.active!==id)fail()
       if(op==='read')return get(id,key)
       if(op!=='write'||!value)fail()
       await commit({[key+'_'+id]:value})
       return ''
     }
   }
 }
}

async function oldWebSlots33(){
 const db=await new Promise((ok,no)=>{
   const req=indexedDB.open('magia-test-store',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('slots')
   req.onsuccess=()=>ok(req.result)
   req.onerror=()=>no(req.error)
   req.onblocked=()=>no(Error('旧存档正在使用'))
 })
 try{
   return await new Promise((ok,no)=>{
     const result=Object.create(null),tx=db.transaction('slots','readonly')
     const req=tx.objectStore('slots').openCursor()
     req.onsuccess=()=>{
       const cursor=req.result
       if(!cursor)return
       if(/^(profiles|(?:auto|backup)(?:-[a-f0-9]{32})?)$/.test(cursor.key))result[cursor.key]=cursor.value
       cursor.continue()
     }
     tx.oncomplete=()=>ok(result)
     tx.onabort=()=>no(tx.error)
   })
 }finally{db.close()}
}

// The picker uses the same per-profile preference record and revision checks
// as the offline service. A selection never rewrites battle history or time.
function mirrorControl64(m,store,catalog,now){
 const bridge={get:k=>m.get(k)??null,set(k,v){m.set(k,v);return true},list:()=>JSON.stringify([...m.keys()])}
 // Android may have set an activity before creating the account. Translate
 // its embedded owner only while the control reads the iOS namespace.
 function view(saved){
   const p=saved?.profile,r=p?.activityOverrideInitial
   if(!r)return saved
   const template=({'full-unlock':'full',new:'new'})[p.kind]||'progress'
   if(r.profileId!==template||r.generation==='legacy'&&r.slotId!==template)throw Error('活动草稿与档案不一致')
   const initial={...r,profileId:'progress'}
   if(r.generation==='legacy')initial.slotId='progress'
   return {...saved,profile:{...p,activityOverrideInitial:initial}}
 }
 const control=require('./activity-override').createControl(bridge,{load:id=>view(store.load(id))},catalog,'progress',now(),true)
 return {...control,apply(saved){
   const result=control.apply(view(saved))
   if(saved.profile.activityOverrideInitial)result.profile.activityOverrideInitial=saved.profile.activityOverrideInitial
   return result
 }}
}
function activityStore64(store,data,catalog){
 if(![...data.keys()].some(k=>k.startsWith('off3_activity_progress')))return store
 const control=mirrorControl64(data,store,catalog,()=>Date.now())
 // Scope the selection to a disposable view. Never persist that view into
 // the original Android bank, which can have a different initial setting.
 return {...store,load(id){
   const saved=store.load(id)
   if(!saved||id!=='progress')return saved
   return control.apply({...saved,profile:{...saved.profile}})
 },save(id,p,revision){
   return store.save(id,id==='progress'?control.persist(p):p,revision)
 }}
}
async function chooseMirror64(h,ask){
 const current=await h.manage('mirror64'),rows=current.mirror.options
 const ranks=rows.filter(r=>r.id.startsWith('ranking:'))
 const main=rows.filter(r=>!r.id.startsWith('ranking:'))
 const label=r=>(r.id===current.mirror.selectionId?'✓ ':'')+(r.id==='arena-mission:1006'?'镜界任务 · 魔法万圣节剧场':r.label)
 const selected=rows.find(r=>r.id===current.mirror.selectionId)
 const menu=await ask('镜界活动','当前为'+selected.label+'。仅影响当前存档。原版排名战请选跟随档案时间，并将游戏时间设在对应赛期。',[...main.map(label),'历史镜界排名','返回'])
 let row=main[menu.index]
 if(menu.index===main.length){
   const sub=await ask('历史镜界排名','按离线版规则与本地对手战斗。',[...ranks.map(label),'返回'])
   row=ranks[sub.index]
 }
 if(!row||row===selected)return
 if(!row.selectable)throw Error(row.reason||'该活动尚未解锁')
 await h.manage('mirror64',{selectionId:row.id,revision:current.revision})
}

async function launchSlots33(P,catalog){
 const bridge=window.webkit?.messageHandlers?.magiaPacks
 if(!bridge)throw Error('存档桥不可用，未创建替代存档')
 const send=(op,args={})=>bridge.postMessage({key:'33',op,...args})
 const h=await slots33(P,catalog,send,oldWebSlots33)
 const ask=(title,message,choices,input)=>send('menu',{title,message,choices,...(input===undefined?{}:{input})})
 const explicit=new URLSearchParams(location.search).has('slots33')
 const cold=!sessionStorage.getItem('mgStarted33')&&['','#/TopPage','#/MyPage'].includes(location.hash.split('?')[0])
 if(explicit||cold){
   const fmt=n=>new Date(n).toISOString().slice(0,19).replace('T',' ')
   const templateNames={progress:'进度档',full:'全解锁档',new:'新号档'}
   let error=''
   for(;;){
     const {items,active}=h.list(),cur=items.find(x=>x.id===active),p=await h.profile()
     const pending=!!(p.battleSession||p.scene0Session||p.state.gameUser.userQuestBattleResultId)
     const clock=p.contentClock,history=clock?.mode==='historical'
     const at=history?fmt(clock.anchor+Math.max(0,Date.now()-clock.selectedAt)):'跟随系统'
     const intro=cur.name+' · '+templateNames[cur.template]+'\n游戏时间  '+at
     const choice=await ask('本地游玩',error||intro+(pending?'\n本档有未完成的战斗或剧情。进入游戏可处理进度，也可切换存档。':''),['进入游戏','游戏时间','切换存档','管理存档','导入存档','导出当前存档','镜界活动'])
     if(choice.index<=0)break
     error=''
     try{
       if(pending&&choice.index!==2)throw Error('请先进入游戏处理未完成的进度，或切换到其他存档')
       switch(choice.index){
       case 1:{
         const v=await ask('游戏时间','2017-08-22 00:00:00 至 2024-07-31 14:59:59\n从所选时间开始正常流动，仅影响当前档案。',['应用日期','跟随系统','返回'],history?at:'2024-06-08 12:00:00')
         if(v.index===0){
           let input=v.text.trim().replaceAll('/','-').replace(' ','T')
           if(/^\d{4}-\d\d-\d\d$/.test(input))input+='T00:00:00'
           if(!input)throw Error('请输入日期')
           await h.manage('clock',{input})
         }else if(v.index===1)await h.manage('clock')
         break
       }
       case 2:{
         const rows=items.filter(x=>x.id!==active)
         const v=await ask('切换存档',intro,[...rows.map(x=>x.name),'返回'])
         if(rows[v.index])await h.manage('select',{id:rows[v.index].id})
         break
       }
       case 3:{
         const v=await ask('管理存档',intro,['新建独立存档','继承当前进度','重命名','重置当前档案','恢复重置前备份','手动备份','恢复手动备份','返回'])
         if(v.index<0||v.index>6)break
         const action=['new','copy','rename','reset','restore','backup','restoreBackup'][v.index]
         if(v.index>=3){
           const note=v.index===5?'将用当前进度覆盖本档的手动备份。':v.index===3?'重置会保留当前进度，替换此前的重置备份。':'当前进度将与所选备份互换。'
           const ok=await ask('确认操作',cur.name+'\n'+note,['取消','确认'])
           if(ok.index===1)await h.manage(action)
         }else{
           let template=cur.template
           if(action==='new'){
             const t=await ask('选择初始进度','',['进度档','全解锁档','新号档','返回'])
             template=Object.keys(templateNames)[t.index]
             if(!template)break
           }
           const name=await ask('存档名称','请输入不重复的名称',['保存','取消'],action==='rename'?cur.name:'')
           if(name.index===0)await h.manage(action,{template,name:name.text})
         }
         break
       }
       case 4:
         if((await ask('导入存档','支持安卓离线版 v1 存档 ZIP 和本机快照 JSON。导入为独立档案，不导入安卓原生战斗现场。',['选择文件','取消'])).index===0)
           await h.manage('import')
         break
       case 6:
         await chooseMirror64(h,ask)
         break
       case 5:{
         const v=await ask('导出当前存档',cur.name,['安卓兼容 ZIP','iOS 快照 JSON（含阅读位置）','取消'])
         if(v.index===0||v.index===1)await h.manage(v.index===0?'export':'snapshot')
         break
       }
       }
     }catch(e){error='操作未完成，原档保留。\n'+String(e.message||e).slice(0,120)}
   }
   sessionStorage.setItem('mgStarted33','1')
   if(explicit)history.replaceState(null,'','/magica/index.html#/MyPage')
 }
 window.__mgIO33=h.bind()
 window.__mg16storage=3
}
function slotEntry33(){
 const update=()=>{
   if(location.hash.split(/[/?]/)[1]!=='ConfigTop'){document.getElementById('slotManage33')?.remove();return}
   if(!document.body||document.getElementById('slotManage33'))return
   const b=document.createElement('button')
   b.id='slotManage33';b.textContent='存档与时间'
   b.style.cssText='position:fixed;bottom:calc(14px + env(safe-area-inset-bottom));right:calc(18px + env(safe-area-inset-right));width:auto;height:auto;background:#fff8ee;color:#764152;border:2px solid #c6a87b;border-radius:24px;padding:8px 18px;font:600 16px system-ui;pointer-events:auto;z-index:9999'
   b.onclick=async()=>{
     b.disabled=true
     try{
       await window.iosGame.flush()
       if(window.iosGame.checkPreparation())throw Error('请先结束出击或剧情')
       await window.iosGame.flush()
       location.replace('/magica/index.html?slots33=1#/MyPage')
     }catch(e){b.disabled=false;window.iosGame.notice(e.message||'请先保存游戏')}
   }
   document.body.append(b)
 }
 window.addEventListener('hashchange',update)
 update()
}

function bindSession33(session){
 window.__mgSlotAPI33=async(method,path,body)=>{
   const route=path.split('?')[0]
   if(!route.startsWith('/magica/api/')||['/magica/api/quest/native/get','/magica/api/quest/native/result/send',
      '/magica/api/arena/start','/magica/api/event/arenaMission/start'].includes(route))throw Error('unsupported route')
   const result=session.dispatch(method,path,body)
   await window.iosGame.flush()
   return JSON.stringify(result)
 }
 window.webkit.messageHandlers.mgTrace17?.postMessage({kind:'slotsLive33'})
}
