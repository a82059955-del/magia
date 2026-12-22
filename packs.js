const packs={5:['Live2D 角色',915609476],4:['剧情和主页背景',790972163],2:['高清角色卡面',957669887]}
const files={},pending={},native=globalThis.webkit?.messageHandlers?.magiaPacks
const ask=(op,key,extra={})=>native.postMessage({op,key:String(key),...extra})
const unpack64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
const inflate=async(b,format)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream(format))).arrayBuffer())
async function binary(key,file,start,size){
 if(file)return new Uint8Array(await file.slice(start,start+size).arrayBuffer())
 const out=new Uint8Array(size)
 for(let i=0;i<size;i+=1048576)out.set(unpack64(await ask('read',key,{offset:start+i,size:Math.min(1048576,size-i)})),i)
 return out
}
async function openPack(key,file){
 const size=packs[key][1]
 if(file&&file.size!==size)throw Error('请使用未修改的第 '+(+key+3)+' 项原包')
 const get=(i,n)=>binary(key,file,i,n),end=await get(size-22,22),v=new DataView(end.buffer)
 if(v.getUint32(0,true)!==0x06054b50)throw Error('无法识别 ZIP')
 const n=v.getUint32(12,true),start=v.getUint32(16,true)
 if(n>6000000||start+n>size)throw Error('资源目录无效')
 const bytes=await get(start,n),d=new DataView(bytes.buffer),u=(i)=>d.getUint16(i,true),w=i=>d.getUint32(i,true)
 const map=new Map(),decode=new TextDecoder()
 for(let p=0;p<n;){
  if(w(p)!==0x02014b50)throw Error('目录不完整')
  const name=decode.decode(bytes.subarray(p+46,p+46+u(p+28))).replace(/^madomagi\/resource\/image_native\//,'')
  if(!name.endsWith('/'))map.set(name,[w(p+42),w(p+20),w(p+24),u(p+10),w(p+16)])
  p+=46+u(p+28)+u(p+30)+u(p+32)
 }
 async function load(path){
  if(!map.has(path))throw Error('缺少 '+path)
  const [pos,compressed,original,method,crc]=map.get(path)
  if(compressed>9000000||original>16000000)throw Error('单项过大')
  const hdr=new DataView((await get(pos,30)).buffer)
  const offset=pos+30+hdr.getUint16(26,true)+hdr.getUint16(28,true)
  let raw=await get(offset,compressed)
  if(method===8)raw=await inflate(raw,'deflate-raw')
  let check=-1
  for(const b of raw)check=(check>>>8)^table[(check^b)&255]
  if(raw.length!==original||((~check)>>>0)!==crc)throw Error('资源校验错误')
  return raw
 }
 return {map,load,temporary:!!file}
}
let progressTimer
async function connect(key,file){
 if(pending[key])return pending[key]
 pending[key]=openPack(key,file).then(p=>files[key]=p).finally(()=>delete pending[key])
 return pending[key]
}
async function inspectPacks(){
 clearTimeout(progressTimer)
 let busy=false
 for(const k of [5,4,2]){
  const el=document.querySelector('#pack'+k)
  try{
   const s=native?await ask('status',k):{}
   if(s.ready&&!files[k]){await connect(k);if(main.querySelector?.('.lobby'))home()}
   if(s.active)busy=true
   if(!el)continue
   const progress=Math.min(100,Math.floor(100*s.bytes/packs[k][1]))
   el.innerHTML=s.active?(progress===100?'校验中…':progress+'% '+bar(s.bytes,packs[k][1]))+btn('取消','managePack("cancel",'+k+')'):files[k]?
   (files[k].temporary?'已临时连接':'已下载')+' '+btn('移除','managePack("remove",'+k+')'):
   '<small>'+esc(s.error||'')+'</small>'+(native?btn('下载','managePack("download",'+k+')','primary'):'')+'<input aria-label="选择本地 ZIP" type="file" accept=".zip" onchange="manualPack('+k+',this.files[0])">'
  }catch(e){if(el)el.textContent=String(e)}
 }
 if(busy)progressTimer=setTimeout(inspectPacks,1200)
}
async function manualPack(k,f){
 if(!f)return
 try{await connect(k,f);await inspectPacks()}catch(e){alert(e.message)}
}
async function managePack(op,k){
 if(op==='remove'&&!confirm('仅移除这项资源，保留阅读进度和收藏？'))return
 if(op==='download'&&!confirm('将从 GitHub 下载约 '+Math.round(packs[k][1]/1e6)+' MB，建议连接 Wi-Fi 并保持应用在前台。'))return
 try{
  if(!files[k]?.temporary)await ask(op,k)
  if(op==='remove'){delete files[k];disposeModel();releaseImage()}
  await inspectPacks()
 }catch(e){alert(String(e))}
}
function downloads(){
 main.innerHTML=btn('‹ 手记','go(0)')+'<h2>资源管理</h2><small>建议先下载 Live2D，然后回手记选择角色。一次下载一项。下载会在本机保留，手选 ZIP 仅本次有效。</small>'+[5,4,2].map(k=>'<div class="panel"><b>'+packs[k][0]+'</b> · '+Math.round(packs[k][1]/1e6)+' MB<br><small>第 '+(k+3)+' 项　cn_base_0'+k+'.zip</small><div id="pack'+k+'">读取中…</div></div>').join('')+btn('第 11 项 · 剧情插图','resources()','wide')
 scrollTo(0,0);inspectPacks()
}
