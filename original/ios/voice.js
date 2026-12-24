;(()=>{
 // Only original, packaged, browser-playable assets with a matching game cue.
 const sources=/*ORIGINAL_FILES*/{}
 const read=window.fetch.bind(window)
 let ac,active,pending,serial=0,state='idle',current=''
 let nativePending=false,last=null
 const bridge=()=>window.webkit?.messageHandlers?.magiaVoice
 function lastStatus(){
  if(!last)return ''
  const labels={unavailable:'语音接口或编号不可用',ended:'播放器已输出采样',unsupported:'未识别的音频',shortFile:'文件过短',unknownFormat:'未识别文件格式',invalidHeader:'文件头长度异常',unknownProfile:'未能确认音频格式',protectedAudio:'音频受保护',playerError:'播放器创建失败',timeout:'播放超时',notInstalled:'未安装语音包',notFound:'已安装的包中没有此条',invalidPack:'文件校验失败',noSamples:'未输出音频',decoderError:'解码失败',initError:'播放器启动失败',failed:'调用失败',loading:'正在读取',stopped:'已中止'}
  return last.id+' · '+(labels[last.state]||last.state)
 }
 function stop(){
  if(nativePending){
   nativePending=false
   if(last)last.state='stopped'
   bridge()?.postMessage({op:'stop'}).catch(()=>{})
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
 async function play(keys){
  stop()
  const seq=serial
  const ids=[...new Set([].concat(keys||[]).filter(Boolean).map(k=>String(k).split('/').pop()))]
  for(const id of ids){
   if(seq!==serial||document.hidden)return
   current=id
   if(!Object.hasOwn(sources,id)){
    const api=bridge()
    if(!api||!/^vo_[a-zA-Z0-9_-]{1,125}$/.test(id)){state='unavailable';last={id,state};continue}
    const pack=window.mgVoiceIndex?.cues?.[id]?.[0]===2?'13':'12'
    state='loading';last={id,state};nativePending=true
    let outcome
    try{outcome=await api.postMessage({op:'play',cue:id,pack})}catch{outcome='failed'}
    if(seq!==serial)return
    nativePending=false;state=outcome||'failed';last={id,state}
    // 声音包缺失 → 游戏内下载入口（player.js 提供；同一次会话只提示一次）
    if(outcome==='notInstalled')window.mgOfferVoicePack?.()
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
