// Read matching still backgrounds through the existing verified #4 pack bridge.
// Do not treat unrelated sprites in an atlas as complete backgrounds.
;(()=>{
 const call=(op,args={})=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'4',op,...args})
 let active,serial=0,cache
 async function range(start,n){
   if(!Number.isSafeInteger(start)||start<0||!Number.isInteger(n)||n<1||n>16777216)throw Error('range')
   const bytes=new Uint8Array(n)
   for(let j=0;j<n;j+=1048576){
     const size=Math.min(1048576,n-j)
     const raw=atob(await call('read',{offset:start+j,size}))
     if(raw.length!==size)throw Error('short')
     for(let k=0;k<size;k++)bytes[j+k]=raw.charCodeAt(k)
   }
   return new DataView(bytes.buffer)
 }
 async function index(){
   const status=await call('status')
   if(!status?.ready)throw Error('missing')
   const len=Math.min(status.size,65557),tail=await range(status.size-len,len)
   let i=len-22
   while(i>=0&&(tail.getUint32(i,true)!==0x06054b50||i+22+tail.getUint16(i+20,true)!==len))i--
   if(i<0)throw Error('directory')
   const start=tail.getUint32(i+16,true),n=tail.getUint32(i+12,true)
   if(start+n>status.size)throw Error('bounds')
   const dir=await range(start,n),files=new Map(),decoder=new TextDecoder()
   for(let p=0;p<n;){
     if(dir.getUint32(p,true)!==0x02014b50)throw Error('invalid')
     const k=dir.getUint16(p+28,true),method=dir.getUint16(p+10,true)
     const name=decoder.decode(new Uint8Array(dir.buffer,p+46,k))
     const m=name.match(/(?:^|\/)resource\/image_native\/bg\/(web|story|quest_top)\/(?:[\w-]+\/)*([\w-]+\.(?:png|jpg))$/i)
     const offset=dir.getUint32(p+42,true),size=dir.getUint32(p+20,true),raw=dir.getUint32(p+24,true)
     if(m&&[0,8].includes(method)&&!(dir.getUint16(p+8,true)&1)&&raw>0&&Math.max(raw,size)<=16777216&&offset+30+size<=start){
       const key=m[1]+'/'+m[2]
       files.set(key,files.has(key)?null:{offset,size,raw,method,start})
     }
     p+=46+k+dir.getUint16(p+30,true)+dir.getUint16(p+32,true)
   }
   return files
 }
 async function load(key,valid){
   cache??=index().catch(e=>{cache=null;throw e})
   const files=await cache
   if(!valid())return
   const choices=key.endsWith('.ExportJson')?['.jpg','.png'].map(ext=>key.slice(0,-11)+ext):[key]
   const file=choices.find(k=>files.get(k))
   if(!file)return
   const {offset,size,raw,method,start}=files.get(file)
   const header=await range(offset,30)
   if(header.getUint32(0,true)!==0x04034b50||!valid())return
   const pos=offset+30+header.getUint16(26,true)+header.getUint16(28,true)
   if(pos+size>start)return
   return mgStagePacks.blob('4',[pos,size,raw,method],file.endsWith('.png')?'image/png':'image/jpeg',valid)
 }
 function change({filename,filedir}){
   const id=++serial,valid=()=>id===serial
   if(active){URL.revokeObjectURL(active);active=null}
   if(typeof filename!=='string'||!/^resource\/image_native\/bg\/(web|story|quest_top)\/$/.test(filedir)||!/^[-\w]+\.(png|jpg|ExportJson)$/.test(filename))return false
   if(['web_black.jpg','web_0002.jpg'].includes(filename))return false
   const key=filedir.split('/')[3]+'/'+filename
   if(filename.endsWith('.ExportJson'))document.body.style.background='center/cover no-repeat url(/magica/resource/image_native/bg/web/web_0002.jpg)'
   load(key,valid).then(async blob=>{
     if(!blob||!valid())return
     const url=URL.createObjectURL(blob)
     try{
       const img=new Image();img.src=url;await img.decode()
       if(!valid()||img.naturalWidth<img.naturalHeight)return
       document.body.style.background='center/cover no-repeat url("'+url+'")';active=url
     }finally{if(active!==url)URL.revokeObjectURL(url)}
   }).catch(()=>{})
   return filename.endsWith('.ExportJson')
 }
 window.mgBackground98={change,load}
})()
