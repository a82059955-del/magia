// Each slot contains an unchanged v1 engine snapshot, including its reading cursor.
async function profileStore(P,catalog,io){
 const fail=()=>{throw Error('档案损坏或版本不支持，未覆盖原存档')}
 const open=m=>P.createStore({get:k=>m.get(k)??null,set(k,v){m.set(k,v);return true},list:()=>JSON.stringify([...m.keys()])})
 const initial={version:1,active:'legacy',items:[{id:'legacy',name:'原有进度'}]}
 const raw=await io('read','profiles')
 const db=raw?JSON.parse(raw):initial
 const ids=new Set()
 if(db.version!==1||!Array.isArray(db.items))fail()
 for(const item of db.items){
   if(!/^(legacy|[a-f0-9]{32})$/.test(item.id)||ids.has(item.id)||typeof item.name!=='string')fail()
   ids.add(item.id)
 }
 if(!db.items.some(x=>x.id===db.active&&!x.archived))fail()
 const slot=(id,key='auto')=>id==='legacy'?key:key+'-'+id
 const validate=value=>{
   if(typeof value!=='string'||value.length>40*1024*1024)fail()
   const obj=JSON.parse(value)
   if(obj.format!==1||!Array.isArray(obj.records)||obj.records.some(r=>!Array.isArray(r)||r.length!==2||typeof r[0]!=='string'||typeof r[1]!=='string'))fail()
   const data=new Map(obj.records)
   if(data.size!==obj.records.length||!open(data).load('progress')?.profile?.state?.gameUser)fail()
   return value
 }
 const clean=name=>{
   name=name.trim()
   if(!name||name.length>24||db.items.some(x=>x.name===name))throw Error('请使用不重复的 1–24 字名称')
   return name
 }
 async function commit(update){
   const next=JSON.parse(JSON.stringify(db))
   update(next)
   await io('write','profiles',JSON.stringify(next))
   Object.assign(db,next)
 }
 async function read(id){
   if(!ids.has(id))fail()
   const value=await io('read',slot(id))
   if(!value&&id==='legacy')return ''
   return validate(value)
 }
 async function add(name,kind,value){
   name=clean(name)
   if(kind==='import')validate(value)
   else {
     if(!['new','full','progress'].includes(kind))fail()
     const m=new Map(),store=open(m)
     store.save('progress',P.createInitial(catalog,kind,Date.now()),0)
     store.select('progress')
     value=validate(JSON.stringify({format:1,at:Date.now(),records:[...m]}))
   }
   const id=crypto.randomUUID().replaceAll('-','')
   if(ids.has(id))fail()
   await io('write',slot(id),value)
   if(await io('read',slot(id))!==value)fail()
   await commit(next=>{next.items.push({id,name});next.active=id})
   ids.add(id)
 }
 const active=db.active
 return {db,add,read,
   gameIO:async(op,key,value)=>{
     if(!['auto','backup'].includes(key))fail()
     if(op==='read'&&key==='auto')return read(active)
     return io(op,slot(active,key),value)
   },
   async select(id){await read(id);if(!db.items.some(x=>x.id===id&&!x.archived))fail();await commit(n=>{n.active=id})},
   async rename(id,name){name=clean(name);await commit(n=>{n.items.find(x=>x.id===id).name=name})},
   async archive(id){if(id===db.active)throw Error('请先切换档案');await commit(n=>{const x=n.items.find(x=>x.id===id);x.archived=!x.archived})},
   async exportFile(id){
     const data=await read(id)
     if(!data)throw Error('请先进入一次游戏')
     return io('write','export',data)
   }
 }
}

function manageProfiles(store){
 document.body.style.cssText='background:#271934;color:#fff5eb;font:16px system-ui;margin:0 auto;padding:18px max(22px,env(safe-area-inset-left));max-width:820px'
 document.body.innerHTML=`<style>button,input,select{font:inherit;border:0;border-radius:12px;padding:8px 12px;margin:4px;background:#fae5cf;color:#362738}button:disabled{opacity:.55}input{max-width:175px}section{padding:10px;background:#402f4e;border-radius:16px;margin:10px 0}a{color:#afe7d9}#msg{color:#ffe2a9;overflow-wrap:anywhere}</style>
 <a href="./launcher.html">‹ 返回首页</a>　<a href="./index.html">进入当前游戏</a>
 <h2>本机档案</h2><div id="list"></div>
 <section><input id="name" maxlength="24" placeholder="新档案名称"><select id="preset"><option value="progress">100 级进度</option><option value="new">新号 · 序章待接入</option><option value="full">全解锁</option></select><span id="create"></span>
 <p>导入会新建档案，保留原进度。导出的 JSON 在「文件」→「我的 iPhone / iPad」→ Magia。</p>
 <input type="file" id="file" accept=".json,application/json"><span id="import"></span></section>
 <p role="status" id="msg"></p>`
 const el=id=>document.getElementById(id)
 let busy=false
 function button(parent,label,fn){
   const b=document.createElement('button');b.textContent=label
   b.onclick=async()=>{
     if(busy)return
     busy=true;el('msg').textContent='正在处理…'
     document.querySelectorAll('button').forEach(x=>x.disabled=true)
     try{const msg=await fn();render();el('msg').textContent=msg||'已保存'}
     catch(e){el('msg').textContent=e.message||String(e)}
     finally{busy=false;document.querySelectorAll('button').forEach(x=>x.disabled=false)}
   }
   parent.append(b)
 }
 function render(){
   el('list').replaceChildren()
   for(const {id,name,archived} of store.db.items){
     const row=document.createElement('section'),active=id===store.db.active
     row.textContent=(active?'当前 · ':archived?'已归档 · ':'')+name+'　'
     if(!active&&!archived)button(row,'切换',()=>store.select(id))
     button(row,'导出',async()=>'已导出 '+await store.exportFile(id))
     button(row,'使用下方名称改名',()=>store.rename(id,el('name').value))
     if(!active)button(row,archived?'还原':'归档',()=>store.archive(id))
     el('list').append(row)
   }
 }
 button(el('create'),'新建并切换',()=>store.add(el('name').value,el('preset').value))
 button(el('import'),'导入并切换',async()=>{
   const file=el('file').files[0]
   if(!file||file.size>40*1024*1024)throw Error('请选择不超过 40 MB 的存档 JSON')
   await store.add(el('name').value,'import',await file.text())
 })
 render()
}
