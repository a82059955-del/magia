const mgStagePacks=(()=>{
 const call=(key,op,p={})=>window.webkit.messageHandlers.magiaPacks.postMessage({key,op,...p})
 const indexes={}
 const index=key=>indexes[key]??=advLoad('/magica/'+(key==='4'?'stage/bg':'collection/ranges')+'.json').then(r=>r.json()).catch(e=>{delete indexes[key];throw e})
 async function ready(key){
  try{return !!(await call(key,'status')).ready}catch{return false}
 }
 async function blob(key,[offset,size,len,method],type,valid){
  const pieces=[]
  for(let i=0;i<size;i+=1048576){
   if(!valid())throw Error('画面已切换')
   const raw=atob(await call(key,'read',{offset:offset+i,size:Math.min(1048576,size-i)}))
   const bytes=new Uint8Array(raw.length)
   for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j)
   pieces.push(bytes)
  }
  let b=new Blob(pieces,{type})
  if(method===8)b=new Blob([await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()],{type})
  if(b.size!==len)throw Error('资源长度不符')
  return b
 }
 async function model(id,urls,valid){
  const entry=(await index('5'))[id]
  if(!entry||!await ready('5'))return null
  const [cfg,files]=entry,map=Object.create(null),list=Object.entries(files)
  async function worker(){
   while(list.length&&valid()){
    const [name,range]=list.pop()
    const b=await blob('5',range,name.endsWith('.png')?'image/png':name.endsWith('.json')?'application/json':'application/octet-stream',valid)
    if(!valid())return
    map[name]=URL.createObjectURL(b);urls.push(map[name])
   }
  }
  const results=await Promise.allSettled([worker(),worker(),worker()])
  for(const r of results)if(r.status==='rejected')throw r.reason
  if(!valid())return null
  const settings=new PIXI.live2d.Cubism4ModelSettings({...cfg,url:local(id)})
  settings.resolveURL=n=>map[n]
  return settings
 }
 function local(id){return location.origin+'/magica/home/'+id+'/model.model3.json'}
 async function background(name,valid){
  if(!await ready('4'))return null
  const row=(await index('4'))[name]
  return row?blob('4',row,name.endsWith('.png')?'image/png':'image/jpeg',valid):null
 }
 return {model,background,local,ready}
})()
