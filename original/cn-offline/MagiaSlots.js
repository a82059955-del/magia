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
   if(m.size!==obj.records.length)fail()
   // selected() validates the same potentially large bank. Let load() take
   // that parsed profile once, with no cache retained between menu actions.
   const inspect=()=>{
     if(store.selected()!=='progress')fail()
     return store.load('progress')
   }
   const saved=store.withReadScope?store.withReadScope(inspect):inspect(),p=saved?.profile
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
 function commit(values,next,observed,boundId){
   const run=async()=>{
     if(boundId&&boundId!==index.active)fail('已切换存档')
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
    new Set(index.items.map(x=>x.id)).size!==index.items.length||
    index.items.some(x=>!/^[a-f0-9]{32}$/.test(x.id)||!presets.includes(x.template)))fail()
 const get=(id,indexKey='auto')=>send('get',{slot:indexKey+'_'+id})
 const current=()=>index.items.find(x=>x.id===index.active)
 const clone=()=>JSON.parse(JSON.stringify(index))
 const modes=['normal','own','solo']
 function supportConfig(item){
   // Preserve the old Web preference only for existing slots with no per-slot setting.
   const fallback=typeof document==='undefined'?'normal':document.cookie?.match(/(?:^|; *)mgSupport_progress=(solo|own|normal)(?:;|$)/)?.[1]||'normal'
   const {mode=fallback,hidden=[]}=item.support69||{}
   if(!modes.includes(mode)||!Array.isArray(hidden))fail('本地助战配置不完整')
   const peers=index.items.map(x=>x.id).filter(k=>k!==item.id&&!hidden.includes(k))
   return {mode,hidden:[...hidden],peers}
 }
 async function donor(id){
   const item=index.items.find(x=>x.id===id&&x.id!==index.active)
   if(!item)fail('未找到助战存档')
   const {p}=read(await get(id)),s=p.state,owner=s.gameUser.userId
   if(kind(p)!==item.template)fail('支援存档的类型不一致')
   const decks=(s.userDeckList||[]).filter(x=>x.userId===owner&&x.deckType===20)
   const deck=decks[0],cards=new Set(),pieces=new Set()
   if(decks.length!==1)fail('请先在该存档的支援编队中设置助战角色')
   for(let i=1;i<=6;i++){
     const card=deck['userCardId'+i]
     if(!card)continue
     cards.add(card)
     for(let j=1;j<=4;j++)pieces.add(deck['userPieceId0'+i+j])
   }
   // Keep the six positions and their equipment, never another account's
   // history, game sessions or storage handles. Battle validates each loadout.
   const own=(k,select=()=>true)=>(s[k]||[]).filter(r=>r.userId===owner&&select(r))
   const state={gameUser:{userId:owner,level:s.gameUser.level},userDeckList:decks,
     userCardList:own('userCardList',r=>cards.has(r.id)),
     userCharaList:own('userCharaList',r=>cards.has(r.userCardId)),
     userPieceList:own('userPieceList',r=>r.id&&pieces.has(r.id)),
     userStatusList:own('userStatusList',r=>/^(FIRE|WATER|TIMBER|LIGHT|DARK|VOID)_(ATTACK|DEFENSE|HP)$/.test(r.statusId))}
   if(!state.userCardList.length||!state.userCharaList.length)fail('该存档尚未设置助战角色')
   const doppels=new Set(state.userCardList.map(r=>catalog.tables.card[r.cardId]?.doppel?.id).filter(Boolean))
   state.userDoppelList=own('userDoppelList',r=>doppels.has(r.doppelId))
   const characters=new Set(state.userCharaList.map(r=>r.charaId))
   state.userCharaEnhancementCellList=own('userCharaEnhancementCellList',r=>!r.charaId||characters.has(r.charaId))
   const leader=own('userCardList',r=>r.id===s.gameUser.leaderId&&r.enabled===true)[0]
   return {slotId:id,name:item.name,playerName:s.user.id===owner?s.user.loginName:undefined,state,
     avatar:leader&&{cardId:leader.cardId,displayCardId:leader.displayCardId,level:leader.level}}
 }
 async function support(){
   const id=index.active,config=supportConfig(current()),peers=[]
   for(const key of config.peers){
     // A donor may have reset or removed its whole deck since selection.
     // Its unavailability must not prevent opening the recipient's save.
     try{peers.push(await donor(key))}catch(e){console.warn('已跳过暂不可用的助战存档')}
   }
   return {mode:config.mode,peers:()=>peers,set:mode=>manage('support69',{id,mode})}
 }
 async function recover69(id,action,choice){
   const observed=rev,next=clone(),values={},item=next.items.find(x=>x.id===id)
   if(!item)fail()
   const raw=await get(id)
   let damaged=false
   try{read(raw)}catch(e){damaged=true}
   if(!damaged)fail('存档可读取，无需恢复')
   if(action==='export'&&raw)return send('export',{raw})
   if(action==='select'){
     if(!next.items.some(x=>x.id===choice&&x.id!==id))fail()
     read(await get(choice))
     next.active=choice
   }else{
     let data
     if(action==='new'&&presets.includes(choice))data=seed(choice)
     else if(action==='recover'&&['backup','reset','edit'].includes(choice)){
       data=await get(id,choice)
       if(!data)fail('找不到这份备份')
       const backup=read(data)
       if(kind(backup.p)!==item.template||backup.obj.result48)fail()
       idle(backup.p)
     }else fail()
     let base=item.name.slice(0,60)+(action==='new'?' · 新存档':' · 恢复'),name=base,i=1
     while(next.items.some(x=>x.name===name))name=base+' '+(++i)
     next.active=add(next,values,name,data)
   }
   // Never rewrite the unreadable record, even after a successful recovery.
   await commit(values,next,observed)
   return true
 }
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
   if(action!=='select'){
     idle(p)
     if(obj.result48)fail('请先进入游戏处理上次结算')
   }
   if(action==='editorOpen711'||action==='editorApply711'){
     require('./ordinary-gacha').assertHistoryMaintenanceIdle(p)
     if(Object.values(p.eventBranchState||{}).some(r=>r?.pending))fail('请先完成分支剧情')
     if(action==='editorOpen711'){
       const preset=item.template,files={'preferences.json':'{}'}
       // Only account data is needed by the editor, not replays or preferences.
       for(const [key,v] of translate(m,'progress',preset)){
         if(key.startsWith('off3_'+preset+'_')||key==='off3_selected')
           files['state/'+key+'.json']=v
       }
       return {slot:id,observed,revision,spec:{label:item.name,preset,files}}
     }
     if(id!==arg.slot||observed!==arg.observed||revision!==arg.revision)fail('存档已经变更，请重新打开编辑器')
     const proposal=JSON.parse(arg.text)
     validateEditor711(p,proposal,catalog)
     idle(proposal)
     require('./ordinary-gacha').assertHistoryMaintenanceIdle(proposal)
     if(P.repairEditorChapters)P.repairEditorChapters(proposal,catalog)
     store.save('progress',proposal,revision)
     const updated=encode(m,obj)
     const checked=read(updated)
     if(checked.revision!==revision+1||kind(checked.p)!==item.template)fail('编辑结果无法读回')
     values['auto_'+id]=updated
     values['edit_'+id]=raw
     await commit(values,next,observed,id)
     return true
   }
   if(action==='activity71')return activity71({arg,catalog,now,p,m,obj,store,revision,id,next,values,observed,commit,encode,read,date,fail})
   if(action==='mirror64'){
     const control=mirrorControl64(m,store,catalog,now)
     const edit=arg.selectionId!==undefined
     const result=edit?control.request('set',{axis:'mirror',selectionId:arg.selectionId,expectedRevision:arg.revision}):
       control.request('get')
     if(result.status!==200)fail('镜界活动设置已变更或尚未解锁，请重新选择')
     if(!edit)return result.body
     values['auto_'+id]=encode(m,obj)
   }else if(action==='edit69'||action==='clear69'){
     const gacha=require('./ordinary-gacha')
     gacha.assertHistoryMaintenanceIdle(p)
     const change=action==='clear69'?gacha.clearHistoryDetails(p,arg.keepRecent):editProfile69(p,catalog,arg,now)
     if(!change.changed)return false
     store.save('progress',change.profile,revision)
     values['auto_'+id]=encode(m,obj)
     values['edit_'+id]=raw
     if(action==='clear69'&&!await send('export',{raw,verify69:true}))return false
   }else if(action==='restoreEdit69'){
     const saved=await get(id,'edit')
     if(!saved)fail('没有修改前的存档')
     const previous=read(saved)
     idle(previous.p)
     if(previous.obj.result48||kind(previous.p)!==item.template||
        previous.p.state.gameUser.userId!==p.state.gameUser.userId)fail()
     values['auto_'+id]=saved
     values['edit_'+id]=raw
   }else if(action==='support69'){
     const config=supportConfig(item)
     if(arg.id!==id)fail('已切换存档')
     if(arg.mode===undefined&&arg.peer===undefined)return config
     if(arg.mode!==undefined){
       if(!modes.includes(arg.mode))fail()
       config.mode=arg.mode
     }
     if(arg.peer!==undefined){
       if(!index.items.some(x=>x.id===arg.peer&&x.id!==id))fail()
       const i=config.hidden.indexOf(arg.peer)
       if(i>=0){await donor(arg.peer);config.hidden.splice(i,1)}
       else config.hidden.push(arg.peer)
     }
     next.items.find(x=>x.id===id).support69={mode:config.mode,hidden:config.hidden}
   }else if(action==='delete69'){
     if(arg.confirm!==id||next.items.length<2)fail('至少保留一个存档')
     next.items=next.items.filter(x=>x.id!==id)
     next.active=next.items[0].id
     read(await get(next.active))
     for(const other of next.items){
       if(other.support69)other.support69.hidden=supportConfig(other).hidden.filter(k=>k!==id)
     }
     for(const key of ['auto','backup','reset','edit'])values[key+'_'+id]=''
   }else if(action==='clock'){
     // Match the event selector when a branch choice still awaits its end call.
     if(Object.values(p.eventBranchState||{}).some(row=>row?.pending))
       fail('请先进入原活动完成分支剧情')
     if(arg.input)p.contentClock={version:1,mode:'historical',anchor:date(arg.input),selectedAt:now()}
     else delete p.contentClock
     store.save('progress',p,revision)
     values['auto_'+id]=encode(m,obj)
   }else if(action==='select'){
     if(!index.items.some(x=>x.id===arg.id))fail()
     const candidate=await get(arg.id)
     try{read(candidate)}catch(e){
       if(arg.recover69)return false
       throw e
     }
     next.active=arg.id
   }else if(action==='rename'){
     next.items.find(x=>x.id===id).name=label(arg.name,next.items,id)
   }else if(action==='backup'){
     values['backup_'+id]=raw
   }else if(action==='restoreBackup'||action==='restore'){
     const key=action==='restoreBackup'?'backup':'reset'
     const backup=await get(id,key)
     if(!backup)fail(key==='backup'?'没有手动备份':'没有重置前备份')
     const previous=read(backup)
     idle(previous.p)
     // A reset can change gameUser.userId in an imported account. Both
     // backups still belong to the physical slot and its original template.
     if(previous.obj.result48||kind(previous.p)!==item.template)fail('备份含未完成的结算或档案类型不一致')
     values['auto_'+id]=backup
     values[key+'_'+id]=raw
   }else if(action==='reset'){
     values['reset_'+id]=raw
     values['auto_'+id]=seed(item.template)
   }else if(action==='new'||action==='copy'){
     next.active=add(next,values,arg.name,action==='copy'?raw:seed(arg.template))
     const config=supportConfig(item)
     next.items[next.items.length-1].support69=action==='copy'?{mode:config.mode,hidden:config.hidden}:{mode:'normal'}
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
     if(loaded.obj.result48)fail('请先在原存档中完成结算')
     const state=loaded.p.state
     // The game account owns these rows. The login ID in the new and full
     // presets deliberately differs from gameUser.userId.
     for(const list of ['userCardList','userCharaList','userPieceList','userDeckList','userItemList','userGiftList','userChapterList']){
       if((state[list]||[]).some(r=>r.userId!=null&&r.userId!==state.gameUser.userId))fail('导入的存档混有其他账号的数据')
     }
     // Use the engine's narrow legacy repair (verified chapter chain only).
     if(P.repairEditorChapters?.(loaded.p,catalog)){
       loaded.store.save('progress',loaded.p,loaded.revision)
       data=encode(loaded.m,loaded.obj)
     }
     if(loaded.p.activityOverrideInitial||[...loaded.m.keys()].some(k=>k.startsWith('off3_activity_progress'))){
       const control=mirrorControl64(loaded.m,loaded.store,catalog,now)
       if(control.request('get').status!==200)fail('导入的活动设置与档案不一致')
     }
     let base=(pack.label||'导入存档').slice(0,70),name=base,i=1
     while(next.items.some(x=>x.name===name))name=base+' '+(++i)
     next.active=add(next,values,name,data)
     next.items[next.items.length-1].support69={mode:'normal'}
   }else fail()
   if(values['auto_'+id])read(values['auto_'+id])
   await commit(values,next,observed)
   return true
 }
 return {
   list:clone,manage,support,recover69,
   mode7119:()=>supportConfig(current()).mode,
   async canRestore7119(){return !!await send('get',{slot:'reset_'+index.active,presenceOnly:true})},
   async profile(){return read(await get(index.active)).p},
   bind(){
     const id=index.active
     const io=async(op,key,value)=>{
       if(key==='profiles'&&op==='read')return ''
       if(!['auto','backup'].includes(key)||index.active!==id)fail()
       if(op==='read'){
         const raw=await get(id,key)
         // The engine seeds an empty host. An indexed slot is never empty.
         if(key==='auto'&&!raw)fail('自动存档缺失，请重新打开存档管理进行恢复')
         return raw
       }
       if(op!=='write'||!value)fail()
       await commit({[key+'_'+id]:value},null,undefined,id)
       return ''
     }
     io.manage69=action=>{
       if(index.active!==id||!['backup','restoreBackup'].includes(action))fail()
       return manage(action)
     }
     return io
   }
 }
}

// Editor targets come from the same catalog as the game. A save selects a
// row by its stable key, never by a mutable position in a filtered list.
function targets69(p,catalog,kind){
 const s=p.state,t=catalog.tables
 if(kind==='status'){
   const labels={ACP:'AP',MAX_ACP:'AP 上限',BTP:'BP',MAX_BTP:'BP 上限'}
   return (s.userStatusList||[]).filter(r=>r.userId===s.gameUser.userId&&Object.prototype.hasOwnProperty.call(labels,r.statusId))
     .map(r=>({id:r.statusId,label:labels[r.statusId]+' · '+r.point,row:r}))
 }
 if(kind==='item'||kind==='gift'){
   const item=kind==='item',idKey=item?'itemId':'giftId',rows=s[item?'userItemList':'userGiftList']||[]
   const quantities=new Map(rows.map(r=>[r[idKey],r.quantity]))
   return Object.entries(t[kind]||{}).filter(([key,r])=>item?
     r.itemCode===key&&r.itemType!=='BACKGROUND'&&key!=='MONEY':r.id===Number(key)).map(([key,r])=>{
       const id=item?key:Number(key),quantity=quantities.get(id)||0
       return {id,label:(r.name||key)+' × '+quantity,search:key,value:quantity}
     }).sort((a,b)=>Number(b.value>0)-Number(a.value>0))
 }
 if(kind==='card'){
   const owned=new Map((s.userCharaList||[]).filter(r=>r.userId===s.gameUser.userId).map(r=>[r.userCardId,r.charaId]))
   return (s.userCardList||[]).filter(r=>r.enabled&&r.userId===s.gameUser.userId&&owned.has(r.id)&&
     t.card[r.cardId]?.charaNo===owned.get(r.id)).map(r=>{
       const no=owned.get(r.id),name=t.chara[no]?.name||t.card[r.cardId].cardName
       return {id:r.id,label:no+' '+name+' Lv.'+r.level,search:String(r.cardId),row:r}
     })
 }
 if(kind==='spirit'||kind==='piece'){
   const piece=kind==='piece',rows=s[piece?'userPieceList':'userCharaList']||[]
   return rows.filter(r=>r.userId===s.gameUser.userId&&(!piece||r.archive===0)).map((r,i)=>{
     const no=piece?r.pieceId:r.charaId,master=t[piece?'piece':'chara'][no]
     if(!master)return null
     const name=(piece?master.pieceName:master.name)||String(no)
     return {id:piece?r.id:no,label:no+' '+name+(piece?' Lv.'+r.level+' #'+(i+1):''),search:String(no),row:r}
   }).filter(Boolean)
 }
 return []
}
function editProfile69(p,catalog,arg,now){
 const {kind,id,value,field}=arg,s=p.state,owner=s.gameUser.userId
 const invalid=()=>{throw Error('请核对项目、所属存档和输入值')}
 const natural=n=>Number.isSafeInteger(n)&&n>=0&&n<=2147483647
 const result=changed=>({changed,profile:p})
 if(kind==='name'||kind==='comment'){
   const name=kind==='name'
   if(typeof value!=='string'||/[\x00-\x1f\x7f]/.test(value))invalid()
   return require('./personalization').apply({profile:p},catalog,name?'changeName':'editComment',
     name?{name:value}:{comment:value},require('./session').hydrate,now())
 }
 if(kind==='status'){
   const matches=targets69(p,catalog,kind).filter(r=>r.id===id)
   if(matches.length!==1||!natural(value)||id.startsWith('MAX_')&&!value)invalid()
   const row=matches[0].row
   row.point=value
   if(!id.startsWith('MAX_'))row.checkedAt=new Date(now()).toISOString().slice(0,19).replace(/-/g,'/').replace('T',' ')
 }else if(kind==='card'){
   const match=targets69(p,catalog,kind).filter(r=>r.id===id)
   if(match.length!==1||!natural(value))invalid()
   const row=match[0].row,master=catalog.tables.card[row.cardId],forces=s.userTotalForces
   const growth=require('./growth')
   if(!forces||forces.userId!==owner||!Number.isSafeInteger(forces.totalForces))invalid()
   const power=()=>row.hp+row.attack+row.defense+500*row.revision+300*(row.magiaLevel-1)
   const before=power()
   if(field==='level'&&value>=1&&value<=growth.maxLevel(master.rank)){
     Object.assign(row,growth.stats(master,value),{level:value,experience:0})
   }else if(field==='revision'&&value<=3){
     if(value<row.revision)for(const deck of s.userDeckList||[])for(let i=1;i<=10;i++){
       if(deck['userCardId'+i]!==row.id)continue
       for(let j=value+2;j<=4;j++)if(deck['userPieceId'+('000'+i+j).slice(-3)])
         throw Error('请先在编队中卸下超出目标孔位的记忆结晶')
     }
     row.revision=value
   }else if(field==='magiaLevel'&&value>=1&&value<=5)row.magiaLevel=value
   else if(['attack','defense','hp'].includes(field)&&value>0)row[field]=value
   else invalid()
   const total=forces.totalForces+(power()-before)
   if(!Number.isSafeInteger(total)||total<0)invalid()
   forces.totalForces=total
 }else if(kind==='riche'){
   if(!natural(value)||!natural(s.gameUser.riche))invalid()
   if(s.gameUser.riche===value)return result(false)
   s.gameUser.riche=value
 }else if(kind==='item'||kind==='gift'){
   if(!natural(value)||!targets69(p,catalog,kind).some(r=>r.id===id))invalid()
   const item=kind==='item',list=item?'userItemList':'userGiftList',key=item?'itemId':'giftId'
   const rows=s[list]||(s[list]=[]),matches=rows.filter(r=>r[key]===id)
   if(matches.length>1)invalid()
   const row=matches[0]
   if(row){
     if(row.userId!==owner||!natural(row.quantity)||row.environmentId&&row.environmentId!=='COMMON')invalid()
     if(row.quantity===value)return result(false)
     row.quantity=value
   }else{
     if(!value)return result(false)
     const record={userId:owner,[key]:id,quantity:value,createdAt:new Date(now()).toISOString().slice(0,19).replace(/-/g,'/').replace('T',' ')}
     if(item)Object.assign(record,{environmentId:'COMMON',total:0})
     rows.push(record)
   }
 }else if(kind==='spirit'||kind==='piece'){
   const match=targets69(p,catalog,kind).filter(r=>r.id===id)
   if(match.length!==1||value!==null&&!natural(value))invalid()
   const row=match[0].row,key=kind==='piece'?'offlinePieceStats':'offlineSpiritStats'
   if(kind==='piece'&&['level','lbCount'].includes(field)){
     const growth=require('./growth'),master=catalog.tables.piece[row.pieceId]
     const level=field==='level'?value:row.level,lb=field==='lbCount'?value:row.lbCount
     if(level<1||lb===null||lb>4||level>growth.pieceMaxLevel(master.rank,lb))invalid()
     Object.assign(row,growth.pieceStats(master,level,lb),{level,lbCount:lb,experience:0})
     growth.pieceState(row,master)
     return result(true)
   }
   if(!['hp','attack','defense'].includes(field))invalid()
   const stats={...row[key]}
   if(value===null){
     if(!(field in stats))return result(false)
     delete stats[field]
   }else{
     if(stats[field]===value)return result(false)
     stats[field]=value
   }
   if(Object.keys(stats).length)row[key]=stats
   else delete row[key]
 }else invalid()
 return result(true)
}
function quantity69(text){
 if(!/^\d+$/.test(text.trim())||Number(text)>2147483647)throw Error('请输入 0 至 2147483647 的整数')
 return Number(text)
}
async function targetPicker69(ask,rows){
 const filter=await ask('查找项目','输入名称或编号，留空浏览全部。',['查找','返回'],'')
 if(filter.index!==0)return
 const query=filter.text.trim().toLowerCase()
 const all=rows.filter(r=>!query||r.search.toLowerCase().includes(query)||r.label.toLowerCase().includes(query))
 if(!all.length)throw Error('没有匹配的项目')
 const size=8
 let page=0
 for(;;){
   const list=all.slice(page*size,(page+1)*size),choices=list.map(r=>r.label)
   const prev=page>0?choices.push('上一页')-1:-2,next=(page+1)*size<all.length?choices.push('下一页')-1:-2
   const {index}=await ask('选择项目','第 '+(page+1)+' / '+Math.ceil(all.length/size)+' 页',[...choices,'返回'])
   if(index===prev)page--
   else if(index===next)page++
   else return list[index]
 }
}
// Only the current account may be edited. The sidecars and outer iOS snapshot
// never cross the editor boundary, and no application data is served over HTTP.
function validateEditor711(p,q,c){
 const before=p.state,s=q?.state,owner=before.gameUser.userId
 if(!s||q.kind!==p.kind||q.formatVersion!==p.formatVersion||s.gameUser?.userId!==owner||
    !s.user||s.user.id!==before.user.id||s.user.userId!==before.user.userId)throw Error('编辑结果不属于本档')
 for(const key of ['contentClock','activityOverrideInitial','nativePrologue','battleSession','scene0Session']){
   if(JSON.stringify(q[key])!==JSON.stringify(p[key]))throw Error('编辑器不能修改时间、活动选择或原生现场')
 }
 for(const key of ['userCardList','userCharaList','userPieceList','userDeckList','userItemList','userGiftList',
                   'userChapterList','userSectionList','userQuestBattleList','userStatusList']){
   if(before[key]&&!Array.isArray(s[key]))throw Error('缺少存档列表 '+key)
   for(const r of s[key]||[])if(!r||r.userId!=null&&r.userId!==owner)throw Error('角色、编队或进度归属不一致')
 }
 // Four app-only item codes in the editor dictionary have no game master.
 // Legacy imported wallets have a secondary Android balance. Editing
 // the common balance cannot mint platform credit or leave a higher subtotal.
 const wallet=a=>(a.userItemList||[]).find(v=>v.itemId==='MONEY')
 const prior=wallet(before),money=wallet(s)
 if(money&&prior&&money.environmentId===undefined&&prior.environmentId===undefined&&
    money.iosQuantity===0&&prior.iosQuantity===0&&Number.isSafeInteger(prior.androidQuantity)&&
    Number.isSafeInteger(money.quantity)&&money.quantity>=0&&prior.androidQuantity>=0&&prior.androidQuantity<=prior.quantity)
   money.androidQuantity=Math.min(prior.androidQuantity,money.quantity)
 const known=new Set((before.userItemList||[]).map(r=>r.itemId))
 for(const r of s.userItemList||[])if(!known.has(r.itemId)&&!Object.prototype.hasOwnProperty.call(c.tables.item,r.itemId))
   throw Error('当前版本没有此道具 '+r.itemId)
}

async function showEditor711(h,ask,send){
 const {slot,revision,observed,spec}=await h.manage('editorOpen711')
 const label=spec.label,frame=document.createElement('iframe')
 frame.title='完整存档编辑器'
 frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483647;background:#161d2b;display:block'
 let ended=false,taken=false,saving=false,accepted=false
 await send('editorView711',{open:true})
 try{
   await new Promise((done,reject)=>{
     const close=()=>{if(!saving){ended=true;done()}}
     window.__mgEditor711=child=>{
       if(taken||ended||child!==frame.contentWindow)return
       taken=true
       return {ask,close,take:()=>{
         const data={label,preset:spec.preset,files:spec.files}
         spec.files=null
         return data
       },commit:async text=>{
         if(ended||saving||accepted)throw Error('编辑会话已结束或正在保存')
         saving=true
         try{
           const v=await ask('保存完整编辑','写回「'+label+'」并替换上一次编辑前备份？手动备份保持不变。',['取消','保存'])
           if(ended||v.index!==1)return false
           accepted=await h.manage('editorApply711',{slot,observed,revision,text})
           return accepted
         }finally{saving=false}
       }}
     }
     frame.onload=()=>{if(!taken&&!ended)reject(Error('编辑器载入失败，原档未修改'))}
     frame.onerror=()=>reject(Error('无法读取编辑器，原档未修改'))
     frame.src='/magica/editor711/index.html'
     document.body.appendChild(frame)
   })
 }finally{
   ended=true
   delete window.__mgEditor711
   frame.remove()
   await send('editorView711',{open:false})
 }
 return accepted
}

async function editor69(h,ask,catalog,p){
 const actions=['name','comment','riche','item','gift','status','card','spirit','piece']
 const labels=['玩家名称','个人介绍','诅咒芯片 (CC)','道具和货币','强化素材','AP 和 BP','角色等级与基础属性','角色精神强化属性','记忆结晶养成与属性']
 const choice=await ask('存档编辑器','每次修改前保留一份完整快照，不覆盖手动备份。',[...labels,'恢复上次修改前的存档','返回'])
 if(choice.index===actions.length){
   if((await ask('恢复存档','与上次编辑或清理前的完整存档互换，之后的游戏进度也会回退。',['取消','互换'])).index===1)await h.manage('restoreEdit69')
   return
 }
 const kind=actions[choice.index]
 if(!kind)return
 const text=kind==='name'||kind==='comment'
 let override=false
 let title=labels[choice.index],note=kind==='name'?'最多 8 个字。':kind==='comment'?'最多 50 个字符。':'请输入新的数量。'
 let value=kind==='name'?p.state.user.loginName:kind==='comment'?p.state.gameUser.comment||'':p.state.gameUser.riche
 let id,field
 if(kind==='status'){
   const rows=targets69(p,catalog,kind)
   const pick=await ask(title,'修改当前点数时将从现在起重新计时。',[...rows.map(x=>x.label),'返回'])
   const target=rows[pick.index]
   if(!target)return
   title=target.label
   id=target.id
   value=target.row.point
 }else if(!text&&kind!=='riche'){
   const target=await targetPicker69(ask,targets69(p,catalog,kind))
   if(!target)return
   id=target.id
   title=target.label
   value=target.value
   if(['card','spirit','piece'].includes(kind)){
     const labels=['生命','攻击','防御'],fields=['hp','attack','defense']
     if(kind==='card'){
       labels.push('等级','魔力解放次数','Magia 等级')
       fields.push('level','revision','magiaLevel')
     }
     if(kind==='piece'){labels.push('等级','限界突破次数');fields.push('level','lbCount')}
     const pick=await ask(title,kind==='card'?'基础属性会同步计入总战力。':'属性仅影响战斗加成，保留装备和技能。',[...labels,'返回'])
     field=fields[pick.index]
     if(!field)return
     title+=' · '+labels[pick.index]
     override=kind!=='card'&&pick.index<3
     if(override){
       value=target.row[kind==='piece'?'offlinePieceStats':'offlineSpiritStats']?.[field]??''
       note='输入完整加成值，留空恢复原本的加成。'
     }else{
       value=target.row[field]
       note={level:'按游戏成长公式重算基础属性，本级经验归零。',revision:'输入 0 至 3，保留已装备的记忆结晶。',
         magiaLevel:'输入 1 至 5。',lbCount:'输入 0 至 4，本级经验归零。'}[field]||'请输入正整数。重新设置等级可按成长公式恢复基础属性。'
     }
   }
 }
 const input=await ask(title,note,['保存','取消'],String(value??''))
 if(input.index!==0)return
 const next=text?input.text:override&&!input.text.trim()?null:quantity69(input.text)
 await h.manage('edit69',{kind,id,field,value:next})
}
async function cleanHistory69(h,ask,p){
 const rows=p.ordinaryGacha?.receipts||[],shown=rows.filter(r=>!r.historyDetailsCleared).length
 if(!shown){await ask('清理抽卡记录','没有可清理的普通抽卡明细。',['返回']);return}
 const request=await ask('清理抽卡记录','当前有 '+shown+' 条普通抽卡明细。输入最近要保留的抽卡次数，至少保留 1 次。保底、已获道具和抽卡计数不会改变。',['下一步','返回'],'100')
 if(request.index!==0)return
 const keepRecent=quantity69(request.text)
 if(!keepRecent)throw Error('至少保留 1 次抽卡')
 const count=rows.slice(0,Math.max(0,rows.length-keepRecent)).filter(r=>!r.historyDetailsCleared&&r.requestId!==p.ordinaryGacha.lastRequestId).length
 if(!count){await ask('清理抽卡记录','没有超出保留范围的明细。',['返回']);return}
 const choice=await ask('确认清理','先导出并校验完整快照，再清理 '+count+' 条明细。清理后的存档需要支持此功能的版本。恢复旧版时请导入此次快照。',['取消','导出并清理'])
 if(choice.index===1&&await h.manage('clear69',{keepRecent}))await ask('清理完成','已清理 '+count+' 条明细。',['返回'])
}
async function supportMenu69(h,ask){
 const {active:id,items}=h.list(),config=await h.manage('support69',{id})
 const modes=['normal','own','solo'],labels=['常规助战','加入我的支援','优先单人出击']
 const v=await ask('助战设置','按关卡规则生效。默认读取其他本机存档中可用的支援编队。',[
   ...labels.map((name,i)=>(config.mode===modes[i]?'✓ ':'')+name),'存档好友 · '+config.peers.length,'返回'])
 if(modes[v.index])await h.manage('support69',{id,mode:modes[v.index]})
 if(v.index!==3)return
 const peers=items.filter(x=>x.id!==id)
 const choice=await ask('存档好友','点击添加或移除。只读取已选档案的支援编队，角色和装备请在对应存档的编队中修改。',
   [...peers.map(x=>(config.peers.includes(x.id)?'✓ ':'')+x.name),'返回'])
 if(peers[choice.index])await h.manage('support69',{id,peer:peers[choice.index].id})
}
async function recoveryMenu69(h,ask,item){
 const rows=h.list().items.filter(x=>x.id!==item.id)
 const choice=await ask('存档读取异常','「'+item.name+'」未能通过校验。恢复将在独立存档中进行，原档保留。',[
   '从手动备份恢复','从重置前备份恢复','从编辑前备份恢复','导出原始记录','切换存档','新建独立存档','返回'])
 const source=['backup','reset','edit'][choice.index]
 if(source)return h.recover69(item.id,'recover',source)
 if(choice.index===3)return h.recover69(item.id,'export')
 if(choice.index===4){
   const pick=await ask('切换存档','',[...rows.map(x=>x.name),'返回'])
   if(rows[pick.index])return h.recover69(item.id,'select',rows[pick.index].id)
 }
 if(choice.index===5){
   const pick=await ask('选择初始进度','',['进度档','全解锁档','新号档','返回'])
   const key=['progress','full','new'][pick.index]
   if(key)return h.recover69(item.id,'new',key)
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
 const query=new URLSearchParams(location.search),explicit=query.has('slots33')||query.has('profiles')
 const cold=!sessionStorage.getItem('mgStarted33')&&['','#/TopPage','#/MyPage'].includes(location.hash.split('?')[0])
 if(explicit||cold){
   const fmt=n=>new Date(n).toISOString().slice(0,19).replace('T',' ')
   const templateNames={progress:'进度档',full:'全解锁档',new:'新号档'}
   let error='',launcher=null
   if(typeof launchTitle7119==='function'&&typeof document!=='undefined'&&document.body?.attachShadow){
     try{launcher=await launchTitle7119(h,ask,send,catalog,explicit)}
     catch(e){error=String(e.message||e).slice(0,120)}
   }
   try{for(;;){
     const {items,active}=h.list(),cur=items.find(x=>x.id===active)
     let p
     try{p=await h.profile()}catch(e){
       try{await recoveryMenu69(h,ask,cur)}
       catch(issue){await ask('恢复未完成',String(issue.message||issue).slice(0,120),['返回'])}
       continue
     }
     const pending=!!(p.battleSession||p.scene0Session||p.state.gameUser.userQuestBattleResultId)
     const clock=p.contentClock,history=clock?.mode==='historical'
     const at=history?fmt(clock.anchor+Math.max(0,Date.now()-clock.selectedAt)):'跟随系统'
     const intro=cur.name+' · '+templateNames[cur.template]+'\n游戏时间  '+at
     let choice
     if(launcher){
       try{choice=await launcher.choice({items,cur,p,pending,error,at})}
       catch(e){
         error=String(e.message||e).slice(0,120)
         if(e.launcherFailed){await launcher.close();launcher=null}
         continue
       }
     }
     if(!choice)choice=await ask('本地游玩',error||intro+(pending?'\n本档有未完成的战斗或剧情。进入游戏可处理进度，也可切换存档。':''),['进入游戏','游戏时间','切换存档','管理存档','导入存档','导出当前存档','镜界活动','历史活动'])
     if(choice.index===0)break
     error=''
     if(choice.index===8||choice.index<0)continue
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
         if(rows[v.index]){
           const selected=rows[v.index]
           if(!await h.manage('select',{id:selected.id,recover69:true}))await recoveryMenu69(h,ask,selected)
         }
         break
       }
       case 3:{
         const v=await ask('管理存档',intro,['新建独立存档','复制当前存档','重命名','重置当前档案','恢复重置前备份','手动备份','恢复手动备份','存档编辑器','清理抽卡记录','助战设置','删除当前存档','返回'])
         if(v.index===7){
           const method=await ask('存档编辑器',cur.name+' · 保存前保留一次完整快照。',['完整编辑器','快速修改','恢复上次修改前的存档','返回'])
           if(method.index===0)await showEditor711(h,ask,send)
           if(method.index===1)await editor69(h,ask,catalog,p)
           if(method.index===2&&(await ask('恢复编辑前备份','将交换整份进度，之后的游玩记录也会回退。',['取消','互换'])).index===1)
             await h.manage('restoreEdit69')
           break
         }
         if(v.index===8){await cleanHistory69(h,ask,p);break}
         if(v.index===9){await supportMenu69(h,ask);break}
         if(v.index===10){
           if(items.length<2)throw Error('至少保留一个存档。请先新建或导入存档。')
           const to=items.find(x=>x.id!==active)
           const ok=await ask('删除当前存档','将永久删除「'+cur.name+'」和本档的全部本地备份，随后切换到「'+to.name+'」。请输入要删除的存档名称。',['取消','确认删除'],'')
           if(ok.index===1){
             if(ok.text!==cur.name)throw Error('名称不一致，未删除存档')
             await h.manage('delete69',{confirm:active})
           }
           break
         }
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
       case 7:
         await chooseHistory71(h,ask,catalog,p)
         break
       case 5:{
         const v=await ask('导出当前存档',cur.name,['安卓兼容 ZIP','iOS 快照 JSON（含阅读位置）','取消'])
         if(v.index===0||v.index===1)await h.manage(v.index===0?'export':'snapshot')
         break
       }
       }
     }catch(e){error='操作未完成，原档保留。\n'+String(e.message||e).slice(0,120)}
   }}finally{await launcher?.close()}
   sessionStorage.setItem('mgStarted33','1')
   if(explicit)history.replaceState(null,'','/magica/index.html#/MyPage')
 }
 window.__mgSupport69=await h.support()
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
