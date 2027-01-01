// SPDX-License-Identifier: GPL-3.0-only
'use strict'
;(()=>{
 let seq=0,worker,closed=false,dirty=false,busy=false,active=false
 const jobs=new Map(),pending=[]
 const launch=parent.__mgEditor711?.(window)
 // Upstream reads these two display preferences before the first API call.
 window.SlotHost={
   getEditorTextPercent(){try{return Number(localStorage.getItem('editorText711'))||100}catch(_){return 100}},
   setEditorTextPercent(n){try{localStorage.setItem('editorText711',String(n))}catch(_){}}
 }
 const meta=document.getElementById('archiveMeta')
 function fail(message){
   closed=true
   busy=false
   worker?.terminate()
   for(const j of jobs.values())j.reject(Error(message))
   jobs.clear()
   meta.textContent=message
 }
 function asset(value){
   if(typeof value==='string')return value.startsWith('/assets/')?'/magica/editor711'+value:value
   if(value&&typeof value==='object')for(const k of Object.keys(value))value[k]=asset(value[k])
   return value
 }
 const api=window.slotEditor={
   request:(path,body)=>new Promise((resolve,reject)=>{
     if(closed||busy)return reject(Error('编辑会话尚未就绪或正在保存'))
     if(path==='/game/commit')busy=true
     const id=++seq,job={id,path,body}
     jobs.set(id,{resolve,reject,path})
     if(active)worker.postMessage(job)
     else pending.push(job)
   }),
   confirm:async message=>(await launch.ask('确认修改',message,['取消','确定'])).index===1,
   prompt:async(message,value)=>{
     const v=await launch.ask('输入数值',message,['取消','确定'],value)
     return v.index===1?v.text:null
   }
 }
 document.getElementById('leaveEditor').onclick=async()=>{
   if(busy)return
   if(!closed&&(dirty||jobs.size)&&!await api.confirm('离开后未保存的修改将丢失。确定返回？'))return
   worker?.terminate()
   launch?.close()
 }
 try{
   if(!launch)throw Error('请从存档管理打开编辑器')
   worker=new Worker('./static/worker.js')
   worker.onerror=()=>fail('无法启动完整编辑器，原档未改动。请返回存档列表。')
   worker.onmessage=async({data})=>{
     if(data.fatal)return fail(data.fatal)
     if(data.loaded){active=true;while(pending.length)worker.postMessage(pending.shift());return}
     const {id,result,text,error}=data,job=jobs.get(id)
     if(!job)return
     jobs.delete(id)
     try{
       if(error)throw Error(error)
       if(typeof result.dirty==='boolean')dirty=result.dirty
       if(job.path==='/api/edit')dirty=true
       if(job.path==='/api/discard')dirty=false
       if(job.path==='/game/commit'){
         if(!text)throw Error('未生成有效修改')
         if(await launch.commit(text)){
           closed=true;worker.terminate()
           launch.close()
         }
       }
       job.resolve(job.path.startsWith('/api/chara')||job.path.startsWith('/api/view/')||job.path.startsWith('/api/catalog/')?asset(result):result)
     }catch(e){job.reject(e)}
     finally{if(job.path==='/game/commit')busy=false}
   }
   worker.postMessage({open:launch.take()})
 }catch(e){fail(String(e.message||e))}
})()
