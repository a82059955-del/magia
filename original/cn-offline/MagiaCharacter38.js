// Character dialogue only. Never match an unrelated bank by its last two digits.
const mgCharacter38=(()=>{
 let serial=0,timer,node,current=''
 const route=()=>location.hash.slice(2).split(/[/?]/)[0]
 function stop(){
   ++serial;if(timer!=null)clearTimeout(timer);timer=null;node?.remove();node=null;current=''
 }
 function line(key){
   const raw=window.mgLines?.[key]?.[0]
   return typeof raw==='string'&&!['（空）','未定'].includes(raw)?
     raw.replace(/@/g,'\n').replace(/\[text\w+:(.*?)\]/g,'$1').trim():''
 }
 // If an entire costume bank is absent, resolve one canonical cue for
 // text, expression, motion and HCA together. Keep explicit recorded lines.
 let banks
 function resolve(key){
   const m=/^vo_char_(\d{4})_(\d{2})_(\d{2})$/.exec(key)
   if(!m||m[2]==='00'||!window.mgVoiceIndex?.cues||window.mgLines?.[key])return key
   banks??=new Set(Object.keys(window.mgVoiceIndex.cues).map(k=>k.slice(0,-3)))
   if(banks.has(key.slice(0,-3)))return key
   const base='vo_char_'+m[1]+'_00_'+m[3]
   return window.mgVoiceIndex.cues[base]&&line(base)?base:key
 }
 function command(c){
   if(typeof c!=='string'||!['MyPage','CharaCollection','CollectionTop','BackgroundSet'].includes(route()))return c
   if(c.startsWith('game:120,vo_char_'))return c.replace(/^game:120,(vo_char_\d{4}_\d{2}_\d{2})(?=,|$)/,(_,key)=>'game:120,'+resolve(key))
   if(!/^game:(311|481),/.test(c))return c
   try{
     const data=JSON.parse(c.slice(9))
     let changed=false
     for(const field of ['voice','key']){
       const key=resolve(data[field])
       if(key!==data[field]){data[field]=key;changed=true}
     }
     if(changed)return c.slice(0,9)+JSON.stringify(data)
   }catch{}
   return c
 }
 // General scripts contain timed poses even when the translation omits textHome.
 const scripts=new Map()
 let playback=0,stepTimer
 function cancelMotion(){
   ++playback;clearTimeout(stepTimer)
 }
 function script(id){
   if(!scripts.has(id)){
     if(scripts.size>=8)scripts.delete(scripts.keys().next().value)
     scripts.set(id,advLoad('/magica/resource/scenario/json/general/'+id+'.json')
       .then(r=>r.ok?r.json():null).then(data=>data?.story||{}).catch(()=>({})))
   }
   return scripts.get(id)
 }
 async function animate(key,id,apply,sub=true){
   cancelMotion()
   const ticket=playback,page=location.hash,start=performance.now()
   const cue=/^vo_char_(\d{4})_(\d{2})_\d{2}$/.exec(key)
   if(!cue||!/^\d{6}$/.test(id)||String(id).slice(0,4)!==cue[1]||typeof advLoad!=='function')return
   const valid=()=>ticket===playback&&location.hash===page&&!document.hidden
   for(const model of new Set([String(id),cue[1]+cue[2],cue[1]+'00'])){
     const story=await script(model)
     if(!valid())return
     for(const group of Object.values(story)){
       if(!Array.isArray(group))continue
       const first=group.findIndex(row=>Array.isArray(row?.chara)&&row.chara.some(c=>c?.voice===key))
       if(first<0)continue
       const speaker=group[first].chara.find(c=>c?.voice===key)
       if(speaker.textHome&&!line(key)&&typeof speaker.textHome==='string'&&window.mgLines){
         window.mgLines[key]=[speaker.textHome,speaker.face||'',speaker.motion||0]
         if(sub)show(key,true)
       }
       let at=first,due=start
       function step(){
         if(!valid()||at>=group.length)return
         const row=group[at++],actor=Array.isArray(row?.chara)&&row.chara.find(c=>c?.id===speaker.id)
         if(actor?.voice&&actor.voice!==key)return
         if(actor&&(actor.face||Number.isInteger(actor.motion)))apply(actor)
         due+=Math.min(60,Math.max(0,Number(row?.autoTurnFirst)||0))*1000
         if(at<group.length)stepTimer=setTimeout(step,Math.max(0,due-performance.now()))
       }
       step();return
     }
   }
 }
 function homeMotion(key,actor,id,sub){
   animate(key,id,frame=>{
     if(!actor||actor.destroyed||!actor.internalModel)return
     const refs=actor.internalModel.settings.json.FileReferences
     const face=frame.face?.split('/').pop().replace('.exp.json','.exp3.json')
     const j=face?refs.Expressions?.findIndex(x=>x.File.split('/').pop()===face):-1
     if(j>=0)Promise.resolve(actor.expression(j)).catch(()=>{})
     if(Number.isInteger(frame.motion))for(const [group,items] of Object.entries(refs.Motions||{})){
       const i=items.findIndex(m=>m.File.endsWith('motion_'+String(frame.motion).padStart(3,'0')+'.motion3.json'))
       if(i>=0){Promise.resolve(actor.motion(group,i,3)).catch(()=>{});break}
     }
   },sub)
 }
 function pages(text,width){
   const rows=[]
   for(const row of text.split('\n')){
     const chars=Array.from(row)
     do{rows.push(chars.splice(0,width).join(''))}while(chars.length)
   }
   const out=[]
   while(rows.length)out.push(rows.splice(0,3).join('\n'))
   return out
 }
 function show(key,all=false){
   stop()
   const text=line(key),page=route()
   if(!text||!['MyPage','CharaCollection','CollectionTop','BackgroundSet'].includes(page)||!document.body)return false
   const full=document.getElementById('cardDetail')?.classList.contains('showLive2dFullscreen')
   const width=Math.floor((document.documentElement.clientWidth||1024)*(full ? .82 : .44))
   const size=Math.max(12,Math.min(21,Math.floor(width/22)))
   const parts=pages(text,Math.max(8,Math.floor((width-28)/size)-1))
   if(!all&&parts.length===1)return false
   const el=document.createElement('div'),ticket=serial
   current=key;node=el
   el.id='mgDialogue38'
   el.style.cssText='position:fixed;pointer-events:none;z-index:20002;white-space:pre;box-sizing:border-box;text-align:center;color:#562c49;text-shadow:0 0 3px white,1px 1px 2px white,-1px -1px 2px white;padding:6px 10px;bottom:8%;left:'+(full?'9%':'4%')+';width:'+width+'px;font:'+size+'px/1.4 system-ui'
   document.body.append(el)
   const start=performance.now()
   let duration=Math.max(5000,parts.length*2350,text.length*155)
   function draw(){
     if(ticket!==serial)return
     if(!el.isConnected||route()!==page)return stop()
     const elapsed=performance.now()-start
     if(elapsed>=duration)return stop()
     const step=duration/parts.length,i=Math.floor(elapsed/step)
     el.textContent=parts[i]
     clearTimeout(timer);timer=setTimeout(draw,Math.max(10,(i+1)*step-elapsed))
   }
   draw()
   Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({op:'duration',key:'22',cue:key}))
    .then(ms=>{if(ticket===serial&&ms>0&&ms<=180000){duration=Math.max(2200,ms+450,parts.length*1150);draw()}}).catch(()=>{})
   return true
 }
 function native(c){
   let d
   try{d=JSON.parse(c.slice(9))}catch{return c}
   const key=d?.voice||d?.key
   if(!/^vo_char_\d+_\d+_\d+$/.test(key)){stop();return c}
   if(d.txtVisible===false||d.txtVisible==='false'){stop();return c}
   if(show(key))return c.slice(0,9)+JSON.stringify({...d,txtVisible:'false'})
   return c
 }
 function hide(key){if(current&&current===key)stop()}
 window.addEventListener('hashchange',cancelMotion)
 window.addEventListener('pagehide',cancelMotion)
 window.addEventListener('hashchange',stop)
 window.addEventListener('pagehide',stop)
 return {animate,homeMotion,cancelMotion,show,stop,line,pages,native,hide,command,resolve}
})()
window.mgPages38=mgCharacter38
