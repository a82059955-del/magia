;(()=>{
 const tracks={"bgm00_system01": {"title": "かかわり", "frames": 3968999, "rate": 44100}, "bgm00_system02": {"title": "うつろい", "frames": 3924900, "rate": 44100}}
 const names=Object.keys(tracks)
 const gallery=location.pathname.endsWith('collection.html')
 const cookie='mgMusicVol='
 const saved=document.cookie.split('; ').find(s=>s.startsWith(cookie))?.slice(cookie.length)
 let volume=/^\d{1,3}$/.test(saved)?Math.min(100,+saved):40
 let context,gain,meter,node,buffer,bufferId,request,queued='',paused=false,preview=false,overlay=false
 let status='',generation=0,redraw=()=>{}
 function report(s){status=s;redraw()}
 function halt(){
  generation++
  request?.abort();request=null
  if(node){node.stop();node.disconnect();node=null}
 }
 function setVolume(n,save){
  if(!Number.isFinite(n))return
  volume=Math.max(0,Math.min(100,Math.round(n)))
  if(gain)gain.gain.setTargetAtTime(volume/100,context.currentTime,.025)
  // 原生 AAC 通路同样即时生效（与安卓一致：调节音量不打断正在播放的 BGM/语音）
  window.webkit?.messageHandlers?.magiaVoice?.postMessage({op:'volume',target:'bgm',value:volume/100}).catch(()=>{})
  if(save)document.cookie=cookie+volume+'; Path=/magica/; Max-Age=31536000; SameSite=Strict'
  redraw()
 }
 function stop(){
  halt();queued='';paused=false;preview=false
  buffer=null;bufferId=''
  window.webkit?.messageHandlers?.magiaVoice?.postMessage({op:'stop',target:'bgm'}).catch(()=>{})
  report('已停止')
 }
 // 非内置曲目（bgm01_anime03 等）→ 原生 CRI HCA 通路（声音包 12 的 sound_native/bgm/<id>_hca.hca，循环播放）
 function nativePlay(id){
  const api=window.webkit?.messageHandlers?.magiaVoice
  if(!api){report('未安装声音包或原生音频未接入');return}
  queued=id;preview=false;paused=false;buffer=null;bufferId=''
  report('加载中…')
  const turn=generation
  api.postMessage({op:'bgm',file:id,volume:volume/100}).then(outcome=>{
   if(turn!==generation)return
   if(outcome==='stopped'){queued='';report('已停止')}
   else if(outcome==='notInstalled'){queued='';report('未安装声音包 12');offerVoicePack()}
   else report(outcome==='notFound'?'声音包中无此曲目':outcome)
  }).catch(()=>{if(turn===generation){queued='';report('音乐加载失败，请重试')}})
 }
 // 声音包缺失时的游戏内下载入口（原生 download op；进度可在图鉴资源页查看）
 function offerVoicePack(){
  if(!window.webkit?.messageHandlers?.magiaPacks||document.getElementById('mgPackPrompt'))return
  const panel=document.createElement('div')
  panel.id='mgPackPrompt'
  panel.style.cssText='position:fixed;z-index:2147483647;width:min(430px,88vw);top:50%;left:50%;transform:translate(-50%,-50%);background:#fffaf6;color:#502c47;border-radius:18px;padding:16px;font:15px system-ui;box-shadow:0 0 0 150vmax #25153080'
  panel.innerHTML='<p style="margin:0 0 12px">主页配乐与语音需要声音包（约 1.9GB）。下载期间可继续游戏。</p>'
  const box=document.createElement('div');box.style.cssText='display:flex;gap:8px;justify-content:flex-end'
  function b(label,fn,primary){
   const el=document.createElement('button');el.textContent=label
   el.style.cssText='font:inherit;border-radius:18px;padding:7px 16px;border:1px solid #d6abc1;'+(primary?'background:#a53868;color:white':'background:white;color:inherit')
   el.onclick=fn;box.append(el)
  }
  b('取消',()=>panel.remove())
  b('下载声音包',()=>{
   window.webkit.messageHandlers.magiaPacks.postMessage({op:'download',key:'12'}).then(ok=>{
    if(ok){panel.innerHTML='<p style="margin:0">声音包开始下载，可到 离线菜单 → 资源管理 查看进度。</p>'}
    else panel.remove()
   }).catch(()=>panel.remove())
  },true)
  panel.append(box);document.body.append(panel)
 }
 function resume(){
  if(!context||paused||document.hidden||!queued)return
  if(context.state!=='running')context.resume().catch(()=>report('请轻点屏幕继续播放'))
 }
 async function play(id,isPreview=false){
  if(!Object.hasOwn(tracks,id)){
   if(/^bgm\d{2}_[A-Za-z0-9_]+$/.test(id))nativePlay(id);
   else stop();
   return
  }
  if(id===queued&&(node||request)){preview=isPreview;paused=false;resume();return}
  halt()
  const turn=generation
  queued=id;preview=isPreview;paused=false
  try{
   if(!context){
    context=new AudioContext()
    gain=context.createGain();gain.gain.value=volume/100
    meter=context.createAnalyser();meter.fftSize=512
    gain.connect(meter);meter.connect(context.destination)
    context.onstatechange=redrawState
   }
   resume()
   if(bufferId!==id){
    buffer=null;bufferId=''
    report('加载中…')
    request=new AbortController()
    const r=await fetch('/magica/music/'+id+'.wav',{signal:request.signal})
    if(!r.ok)throw Error('missing')
    const raw=await r.arrayBuffer()
    if(turn!==generation)return
    const decoded=await context.decodeAudioData(raw)
    if(turn!==generation)return
    buffer=decoded;bufferId=id
   }
   request=null
   node=context.createBufferSource();node.buffer=buffer;node.loop=true
   node.loopEnd=Math.min(buffer.duration,tracks[id].frames/tracks[id].rate)
   node.connect(gain);node.start()
   redrawState()
  }catch(e){
   if(turn!==generation)return
   stop();report('音乐加载失败，请重试')
  }
 }
 function redrawState(){
  if(!node)return
  report(paused?'已暂停':context.state==='running'?'播放中':'轻点屏幕继续')
 }
 function pause(){
  paused=true
  if(context)context.suspend().catch(()=>{})
  redrawState()
 }
 function command(c){
  const [op,arg]=c.split(',')
  if(op==='game:100')play(arg)
  if(op==='game:101')stop()
  if(op==='game:102'){paused=false;resume();redrawState()}
  if(op==='game:103')pause()
  if(op==='game:104')setVolume(Number(arg)*(Number(arg)<=1?100:1),false)
 }
 function mount(){
  for(const ev of ['touchend','click','keydown'])document.addEventListener(ev,resume,true)
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)context?.suspend().catch(()=>{})
   else resume()
  })
  window.addEventListener('pagehide',stop)
 }
 function controls(host,close){
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>
   *{box-sizing:border-box}section{background:#fffaf6;color:#502c47;border-radius:18px;padding:14px;font:15px system-ui}
   header,nav,label{display:flex;align-items:center;gap:8px}header{justify-content:space-between}
   nav{margin:12px 0;flex-wrap:wrap}button{font:inherit;background:white;color:inherit;border-radius:18px;padding:7px 13px;border:1px solid #d6abc1}
   button[aria-pressed=true]{background:#a53868;color:white}input{flex:1;accent-color:#ac416a}small{color:#81526d}
   </style><section><header><b>游戏原曲 · TrySail</b><small id=state></small></header><nav></nav>
   <label>音量<input aria-label="音乐音量" type=range min=0 max=100><output></output></label></section>`
  const q=s=>root.querySelector(s)
  function button(label,fn){
   const b=document.createElement('button');b.textContent=label;b.onclick=fn;q('nav').append(b);return b
  }
  const buttons=names.map(id=>button(tracks[id].title,()=>play(id,true)))
  button('停止',stop)
  if(close)button('关闭',close)
  q('input').oninput=e=>setVolume(+e.target.value,true)
  redraw=()=>{
   buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(queued===names[i])))
   q('input').value=volume;q('output').textContent=volume+'%'
   q('#state').textContent=status||'选择曲目'
  }
  redraw()
 }
 function panel(){
  if(document.getElementById('mgMusicPanel'))return
  const host=document.createElement('div')
  host.id='mgMusicPanel'
  host.style.cssText='position:fixed;z-index:2147483647;width:min(465px,86vw);top:50%;left:50%;transform:translate(-50%,-50%);box-shadow:0 0 0 150vmax #25153080;border-radius:18px;pointer-events:auto'
  for(const ev of ['touchstart','touchend','click'])host.addEventListener(ev,e=>e.stopPropagation())
  document.body.append(host);controls(host,()=>{host.remove();redraw=()=>{}})
 }
 function download(active){
  if(active===overlay)return
  overlay=active
  if(active&&!queued)play(names[0])
  if(!active&&!preview)stop()
 }
 function inspect(){
  let peak=0
  if(meter&&node){const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);for(const x of data)peak=Math.max(peak,Math.abs(x))}
  return {id:queued,volume,status,peak,loopEnd:node?.loopEnd,state:context?.state}
 }
 window.mgMusic={mount,command,panel,controls,stop,download,inspect}
 window.mgOfferVoicePack=offerVoicePack
 if(gallery)mount()
})()
