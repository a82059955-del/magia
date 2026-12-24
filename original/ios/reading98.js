// StoryCollection owns queue ordering, unlocks and continuation. Only save
// the reader position for the replay route, never a quest outcome.
;(()=>{
 const replay=()=>location.hash.split(/[/?]/)[1]==='StoryCollection'
 const slot=()=>window.iosGame?.reading?.()
 function queue(ids,id){
   if(typeof ids==='string'&&ids.length<65536&&ids.split(/[,:]/).includes(id))return ids
   return id
 }
 function bookmark(info,g,i,path,answers){
   const id=String(info.storyId)
   return {id,g,i,path:path.map(x=>x.slice()),answers:answers.slice(),
     ids:queue(info.queue98,id),voice:info.voice98||'',continuous:localStorage.getItem('continuousPlayFlag')==='1'}
 }
 function valid(r){
   return !!r&&typeof r.id==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(r.id)&&
     typeof r.g==='string'&&Number.isInteger(r.i)&&r.i>=0&&
     Array.isArray(r.path)&&Array.isArray(r.answers)&&r.path.length<=10000&&r.answers.length<=r.path.length
 }
 function restore(groups,r){
   const has=(g,i)=>Object.hasOwn(groups,g)&&Array.isArray(groups[g])&&Number.isInteger(i)&&i>=0&&!!groups[g][i]
   if(!valid(r)||!has(r.g,r.i)||!r.path.every(x=>Array.isArray(x)&&has(x[0],x[1])&&Number.isInteger(x[2])&&x[2]>=0&&x[2]<=r.answers.length))return false
   return true
 }
 function sync(r){
   if(!valid(r))return {}
   localStorage.setItem('storedStoryIds',queue(r.ids,r.id))
   if(r.voice)localStorage.setItem('storedVoiceTarget',r.voice)
   else localStorage.removeItem('storedVoiceTarget')
   return {storyId:r.id}
 }
 function command(cmd){
   if(!replay())return false
   if(cmd==='game:27,saveDataCallback'){
     setTimeout(()=>{if(replay())window.saveDataCallback?.(sync(slot()))},0)
     return true
   }
   if(cmd==='game:264'){
     const r=slot()
     if(valid(r))showStory({storyId:r.id,canSave:true,queue98:r.ids,voice98:r.voice,resume98:r})
     else setTimeout(()=>{window.nativeCallback({});window.iosGame.notice('没有可恢复的剧情进度')},0)
     return true
   }
   return false
 }
 function log(container,lines,clean){
   container.replaceChildren()
   for(const line of lines.filter(Array.isArray)){
     const p=document.createElement('div')
     p.style.cssText='padding:12px 0;border-bottom:1px solid #ffffff30;white-space:pre-wrap;text-align:left'
     const name=document.createElement('strong');name.textContent=clean(line[0])
     p.append(name)
     const cues=[].concat(line[5]||[]).filter(Boolean)
     if(cues.length){
       const button=document.createElement('button')
       button.textContent='重听'
       button.style.cssText='display:inline-block;width:auto;margin:0 0 0 12px;font-size:15px;padding:4px 14px'
       button.onclick=e=>{e.stopPropagation();window.mgVoice?.play(cues)}
       p.append(button)
     }
     p.append(document.createTextNode((name.textContent?'\n':'')+clean(line[1])))
     container.append(p)
   }
 }
 window.mgReading={bookmark,valid,restore,sync,command,log,replay}
})()
