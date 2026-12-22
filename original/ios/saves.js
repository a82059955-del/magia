async function connectStorage(){
 const native=window.webkit?.messageHandlers?.magiaSaves
 if(native)return (op,slot,value='')=>native.postMessage({op,slot,value})
 // Browser integration tests use IndexedDB on the loopback origin.
 const db=await new Promise((ok,fail)=>{
   const req=indexedDB.open('magia-test-store',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('slots')
   req.onerror=()=>fail(req.error)
   req.onsuccess=()=>ok(req.result)
 })
 return (op,slot,value)=>new Promise((ok,fail)=>{
   const t=db.transaction('slots',op==='read'?'readonly':'readwrite'),s=t.objectStore('slots')
   const r=op==='read'?s.get(slot):s.put(value,slot)
   t.oncomplete=()=>ok(r.result||'')
   t.onabort=()=>fail(t.error)
 })
}
async function setupGame(P,S,catalog){
 const io=await connectStorage()
 const open=map=>P.createStore({get:k=>map.get(k)??null,set(k,v){map.set(k,v);return true},list:()=>JSON.stringify([...map.keys()])})
 function validate(raw){
   const decoded=JSON.parse(raw)
   if(decoded.format!==1||!Array.isArray(decoded.records))throw Error('存档格式异常')
   const data=new Map(decoded.records)
   if(!open(data).load('progress')?.profile?.state?.gameUser)throw Error('无法验证存档')
   return data
 }
 const saved=await io('read','auto')
 const data=saved?validate(saved):new Map()
 const store=open(data)
 if(!saved){store.save('progress',P.createInitial(catalog,'progress',Date.now()),0);store.select('progress')}
 let pending=Promise.resolve(),last='',blocked=false
 const snapshot=()=>JSON.stringify({format:1,at:Date.now(),records:[...data]})
 function flush(){
   const head=data.get('off3_progress_head')
   if(last===head||blocked)return pending
   last=head
   const raw=snapshot()
   pending=pending.catch(()=>{}).then(()=>io('write','auto',raw)).catch(e=>{
     last='';notice('未保存，请检查可用空间');throw e
   })
   return pending
 }
 function notice(text){
   document.getElementById('magiaNotice')?.remove()
   const n=document.createElement('div')
   n.id='magiaNotice';n.textContent=text
   n.style.cssText='position:fixed;z-index:2147483647;bottom:14%;left:50%;transform:translateX(-50%);background:#251e33ed;color:white;padding:12px 24px;border-radius:30px;font:18px system-ui;pointer-events:none'
   document.body?.append(n)
   setTimeout(()=>n.remove(),3900)
 }
 if(saved)last=data.get('off3_progress_head')
 await flush()
 const session=S.create({store,catalogs:{progress:catalog},now:()=>Date.now()})
 const dispatch=session.dispatch.bind(session)
 session.dispatch=(...args)=>{
   const result=dispatch(...args)
   flush().catch(()=>{})
   return result
 }
 const state=()=>store.load('progress').profile.state
 window.iosGame={
   flush,notice,state,
   async leader(cid){
     const row=state().userCharaList.find(r=>String(r.charaId)===cid)
     if(!row)throw Error('当前存档没有该角色')
     const result=session.dispatch('POST','/magica/api/gameUser/changeLeader',JSON.stringify({userCardId:row.userCardId}))
     if(result.status!==200||state().gameUser.leaderId!==row.userCardId)throw Error('看板角色切换失败')
     await flush()
     location.replace('/magica/index.html?home='+Date.now()+'#/MyPage')
   },
   async backup(){
     await flush()
     const raw=snapshot()
     validate(raw)
     await io('write','backup',raw)
     notice('已保存一份手动备份')
   },
   async info(){
     const raw=await io('read','backup')
     if(!raw)return ''
     validate(raw)
     return new Date(JSON.parse(raw).at).toLocaleString('zh-CN')
   },
   async restore(){
     const raw=await io('read','backup')
     if(!raw)throw Error('还没有手动备份')
     validate(raw)
     blocked=true
     try{
       await pending.catch(()=>{})
       await io('write','auto',raw)
       location.replace('/magica/index.html?restored='+Date.now()+'#/MyPage')
     }catch(e){blocked=false;throw e}
   }
 }
 return session
}
