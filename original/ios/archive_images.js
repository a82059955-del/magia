// Optional session-only source for missing gallery illustrations. Read just
// the directory, then only requested PNGs. Never extract paths to disk.
;(()=>{
 const match=/(?:^|\/)(resource\/(?:image_native\/(?:enemy_w|doppel_w|card|memoria)|image_web\/memoria)\/[A-Za-z0-9_/-]+\.png)$/
 async function read(f,start,n){
   if(start<0||n<0||start+n>f.size)throw Error('图片包范围异常')
   return new DataView(await f.slice(start,start+n).arrayBuffer())
 }
 async function index(f){
   const end=await read(f,Math.max(0,f.size-65557),Math.min(f.size,65557))
   let pos=end.byteLength-22
   while(pos>=0&&(end.getUint32(pos,true)!==0x06054b50||pos+22+end.getUint16(pos+20,true)!==end.byteLength))pos--
   if(pos<0)throw Error('请选择完整的 ZIP 图片包')
   const offset=end.getUint32(pos+16,true),len=end.getUint32(pos+12,true)
   if(len>33554432)throw Error('目录过大')
   const dir=await read(f,offset,len),map=new Map(),decoder=new TextDecoder()
   for(let i=0;i<len;){
     if(i+46>len||dir.getUint32(i,true)!==0x02014b50)throw Error('图片目录不完整')
     const n=dir.getUint16(i+28,true),m=decoder.decode(new Uint8Array(dir.buffer,i+46,n)).match(match)
     const method=dir.getUint16(i+10,true),size=dir.getUint32(i+20,true),raw=dir.getUint32(i+24,true),off=dir.getUint32(i+42,true)
     if(m&&!(dir.getUint16(i+8,true)&1)&&[0,8].includes(method)&&Math.max(size,raw)<=12582912&&off+size<offset)map.set(m[1],{off,method,size,raw})
     i+=46+n+dir.getUint16(i+30,true)+dir.getUint16(i+32,true)
   }
   return map
 }
 async function picture(file,{off,method,size,raw}){
   const h=await read(file,off,30)
   if(h.getUint32(0,true)!==0x04034b50)throw Error('图片条目无效')
   const pos=off+30+h.getUint16(26,true)+h.getUint16(28,true)
   let stream=file.slice(pos,pos+size).stream()
   if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
   const reader=stream.getReader(),buf=new Uint8Array(raw)
   let at=0
   try{
     while(true){
       const {done,value}=await reader.read()
       if(done)break
       if(at+value.length>raw)throw Error('长度不符')
       buf.set(value,at);at+=value.length
     }
   }finally{await reader.cancel().catch(()=>{})}
   const d=new DataView(buf.buffer)
   if(at!==raw||at<24||d.getUint32(0)!==0x89504e47||d.getUint32(4)!==0x0d0a1a0a||d.getUint32(16)*d.getUint32(20)>16777216)throw Error('图片格式不符')
   return new Blob([buf],{type:'image/png'})
 }
 let packs=new Map(),urls=new Map(),observer
 function request(img){
   const key=img.dataset.mgMissing
   if(!key||!packs.has(key)||urls.has(img))return
   observer??=new IntersectionObserver(entries=>{
     for(const item of entries)if(item.isIntersecting){
       const img=item.target;observer.unobserve(img)
       const key=img.dataset.mgMissing,entry=packs.get(key)
       if(!entry||urls.has(img))continue
       picture(entry.file,entry.row).then(blob=>{
         if(!img.isConnected||img.dataset.mgMissing!==key||urls.has(img))return
         const url=URL.createObjectURL(blob);urls.set(img,url)
         img.onload=()=>{
           if(img.src!==url)return
           img.style.visibility=''
           img.parentNode?.querySelector('.mgMissing97')?.remove()
           img.onload=null
         }
         img.src=url
       }).catch(()=>{})
     }
   })
   observer.observe(img)
 }
 function missing(img){
   const key=(img.dataset.src||img.src).match(match)?.[1]
   if(key){img.dataset.mgMissing=key;request(img)}
 }
 function choose(){
   const picker=document.createElement('input')
   picker.type='file';picker.accept='.zip,application/zip'
   picker.onchange=async()=>{
     const f=picker.files[0];if(!f)return
     try{
       const map=await index(f)
       for(const [key,row] of map)packs.set(key,{file:f,row})
       document.querySelectorAll('img[data-mg-missing]').forEach(request)
       iosGame.notice(map.size?'本次已载入 '+map.size+' 张图鉴图片':'包内未找到对应的图鉴图片')
     }catch(e){iosGame.notice('图片包读取失败 · '+e.message)}
   }
   picker.click()
 }
 function clean(){
   observer?.disconnect()
   for(const [img,url] of urls)if(!img.isConnected){URL.revokeObjectURL(url);urls.delete(img)}
   document.querySelectorAll('img[data-mg-missing]').forEach(request)
 }
 window.mgArt97={index,picture,missing,choose,clean}
})()
