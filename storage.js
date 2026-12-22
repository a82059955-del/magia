let cacheBusy=false,cacheStatus='',pendingDB
function database(){
 if(!pendingDB)pendingDB=new Promise((resolve,reject)=>{
  const r=indexedDB.open('magia-art-v1',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('art')
  r.onerror=()=>reject(r.error)
  r.onsuccess=()=>resolve(r.result)
 })
 return pendingDB
}
async function artTransaction(fn,mode='readonly'){
 const db=await database()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('art',mode),result=fn(tx.objectStore('art'))
  tx.oncomplete=()=>resolve(result?.result)
  tx.onabort=()=>reject(tx.error)
 })
}
function artStatus(t){
 cacheStatus=t
 const el=document.querySelector('#status')
 if(el)el.textContent=t
}
async function restoreImages(){
 try{
  const count=await artTransaction(s=>s.get('ready'))
  if(!count||archive||cacheBusy)return
  archive={cached:true,size:archiveSize}
  artStatus('已从本机恢复 '+count+' 张外部插图。')
  if(document.querySelector('.reader'))read(state.last,state.read[state.last])
 }catch{artStatus('本机存储不可用，仍可临时连接图片包。')}
}
async function forgetImages(){
 if(cacheBusy||!confirm('清除本机保存的插图？原 ZIP、书签和阅读进度会保留。'))return
 try{await artTransaction(s=>s.clear(),'readwrite');archive=null;artStatus('已清除本机插图。')}catch{artStatus('清理失败，请重试。')}
}
async function keepImages(){
 if(cacheBusy)return
 if(archive?.cached)return artStatus('已保存到本机。')
 if(!archive)return artStatus('请先选择第 11 项 ZIP。')
 cacheBusy=true
 const file=archive
 try{
  const ids=new Set()
  for(let i=0;i<S.length;i++)if(S[i][11])for(const row of lines(i))if(row[4]!=null&&!pictures[row[4]])ids.add(row[4])
  const list=[...ids]
  await artTransaction(s=>s.clear(),'readwrite')
  for(let i=0;i<list.length;i+=12){
   artStatus('正在保存 '+i+' / '+list.length+'，请保持应用在前台。')
   const batch=await Promise.all(list.slice(i,i+12).map(async k=>[k,await (await extract(file,k)).arrayBuffer()]))
   await artTransaction(s=>{for(const [k,v] of batch)s.put(v,k)},'readwrite')
  }
  await artTransaction(s=>s.put(list.length,'ready'),'readwrite')
  archive={cached:true,size:archiveSize}
  artStatus('已保存 '+list.length+' 张外部插图，下次打开自动加载。')
 }catch(e){
  try{await artTransaction(s=>s.clear(),'readwrite')}catch{}
  artStatus('保存失败，仍可临时阅读。请检查剩余空间或重试。'+e.message)
 }finally{cacheBusy=false}
}
