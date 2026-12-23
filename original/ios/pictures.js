const mgPictures=(()=>{
 let file,meta,probing,installed=false
 const native=(op,p={})=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'11',op,...p})
 const hash=async buf=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),v=>v.toString(16).padStart(2,'0')).join('')
 async function index(){
  if(!meta)meta=await advLoad('/magica/stage/zip.json').then(r=>r.json())
  return meta
 }
 async function probe(){
  if(!probing)probing=(async()=>{try{const s=await native('status');installed=s?.ready&&s.size===517376952}catch{installed=false}})()
  return probing
 }
 async function attach(f){
  if(f.size!==517376952)throw Error('文件大小不符，请选择第 11 包 cn_scenario_img.zip')
  const m=await index()
  if(await hash(await f.slice(m.start).arrayBuffer())!==m.digest)throw Error('图片包目录校验失败，请选择原始文件')
  new DecompressionStream('deflate-raw')
  file=f
 }
 async function read(id){
  await probe()
  if(!file&&!installed)return null
  const [off,n,len,digest,png]=(await index()).entries[id]
  let slice=file?.slice(off,off+n)
  if(!slice){
   const pieces=[]
   for(let i=0;i<n;i+=1048576){
    const raw=atob(await native('read',{offset:off+i,size:Math.min(1048576,n-i)}))
    pieces.push(Uint8Array.from(raw,c=>c.charCodeAt(0)))
   }
   slice=new Blob(pieces)
  }
  const reader=slice.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const buf=new Uint8Array(len)
  let p=0
  try{
   for(;;){
    const {done,value}=await reader.read()
    if(done)break
    if(p+value.length>len)throw Error('图片长度异常')
    buf.set(value,p);p+=value.length
   }
  }finally{await reader.cancel().catch(()=>{})}
  if(p!==len||await hash(buf)!==digest)throw Error('图片校验失败')
  return new Blob([buf],{type:png?'image/png':'image/jpeg'})
 }
 return {attach,read,probe,get loaded(){return !!file||installed}}
})()
