;(()=>{
 // Only original, packaged, browser-playable assets with a matching game cue.
 const sources={}
 const read=window.fetch.bind(window)
 let ac,active,pending,serial=0,state='idle',current=''
 let nativePending=false,last=null,cancelReply
 function volume(){
  const value=Number(document.cookie.match(/(?:^|;\s*)mgSetting_vo=([0-9.]+)(?:;|$)/)?.[1]??0.5)
  return Number.isFinite(value)?Math.min(1,Math.max(0,value)):0.5
 }
 function silence(){
  try{Promise.resolve(bridge()?.postMessage({op:'stop'})).catch(()=>{})}catch{}
 }
 async function request(api,message){
  let timer
  const interrupted=new Promise(resolve=>{
   cancelReply=()=>resolve('stopped')
   if(typeof setTimeout==='function')timer=setTimeout(()=>resolve('timeout'),45000)
  })
  const cancel=cancelReply
  try{
   const reply=await Promise.race([interrupted,api.postMessage(message)])
   return typeof reply==='string'&&reply?reply:'failed'
  }catch{return 'failed'}
  finally{
   if(timer!==undefined)clearTimeout(timer)
   // A newer request may already own the cancellation hook.
   if(cancelReply===cancel)cancelReply=null
  }
 }
 const bridge=()=>window.webkit?.messageHandlers?.magiaVoice
 function lastStatus(){
  if(!last)return ''
  const labels={disabled:'已关闭语音',unavailable:'语音接口或编号不可用',ended:'AAC 播放结束',unsupported:'非明文或暂不支持的格式',space:'转换空间不足',shortFile:'文件过短',unknownFormat:'未识别文件格式',invalidHeader:'文件头长度异常',unknownProfile:'未能确认音频格式',protectedAudio:'音频受保护',playerError:'播放器创建失败',timeout:'播放超时',notInstalled:'未安装语音包',notFound:'已安装的包中没有此条',invalidPack:'文件校验失败',noSamples:'未输出音频',decoderError:'解码失败',initError:'播放器启动失败',failed:'调用失败',loading:'正在读取',stopped:'已中止'}
  return last.id+' · '+(labels[last.state]||last.state)+(last.volume===0?' · 语音音量为零':'')
 }
 let owner=''
 function stop(scope){
  if(typeof scope==='string'&&scope!==owner)return
  owner=''
  if(nativePending){
   nativePending=false
   if(last)last.state='stopped'
   cancelReply?.();silence()
  }
  serial++;pending?.abort();pending=null
  if(active){const done=active.onended;active.onended=null;active.stop();done?.();active.disconnect();active=null}
  current='';state='idle'
 }
 function unlock(){
  if(!Object.keys(sources).length)return
  ac??=new AudioContext()
  if(ac.state==='suspended')ac.resume().catch(()=>{})
 }
 for(const ev of ['touchend','click'])window.addEventListener(ev,unlock,true)
 async function play(keys,scope='',report){
  stop()
  owner=scope
  const seq=serial
  const ids=[...new Set([].concat(keys||[]).filter(Boolean).map(k=>String(k).split('/').pop()))]
  for(const id of ids){
   if(seq!==serial||document.hidden)return
   current=id
   const notify=()=>report?.(lastStatus())
   if(/(?:^|;\s*)mg99_voice=0(?:;|$)/.test(document.cookie)){
    state='disabled';last={id,state};notify();return
   }
   if(!Object.hasOwn(sources,id)){
    const api=bridge()
    if(!api||!/^vo_[a-zA-Z0-9_-]{1,125}$/.test(id)){state='unavailable';last={id,state};notify();continue}
    const pack=window.mgVoiceIndex?.cues?.[id]?.[0]===2?'13':'12'
    const level=volume()
    state='loading';last={id,state,volume:level};nativePending=true
    const outcome=await request(api,{op:'play',cue:id,pack,volume:level})
    if(seq!==serial){
     report?.(id+' · 已中止')
     return
    }
    if(outcome==='timeout')silence()
    nativePending=false;state=outcome;last={id,state,volume:level}
    if(outcome==='notInstalled')window.mgOfferVoicePack?.()
    notify()
    if(outcome==='timeout')return
    continue
   }
   try{
    unlock();state='loading';pending=new AbortController()
    const res=await read('/magica/'+sources[id],{signal:pending.signal})
    if(!res.ok)throw Error('missing')
    const data=await ac.decodeAudioData(await res.arrayBuffer())
    if(seq!==serial)return
    if(ac.state!=='running'){state='suspended';return}
    active=ac.createBufferSource();active.buffer=data;active.connect(ac.destination)
    state='playing'
    await new Promise(resolve=>{active.onended=resolve;active.start()})
    if(seq!==serial)return
    active.disconnect();active=null;state='ended'
   }catch{if(seq===serial)state='failed'}
  }
 }
 window.addEventListener('pagehide',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 window.mgVoice={play,stop,lastStatus,inspect:()=>({state,current}),has:id=>Object.hasOwn(sources,id)}
})()
