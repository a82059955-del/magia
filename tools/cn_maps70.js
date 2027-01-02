// SPDX-License-Identifier: GPL-3.0-only
// CN92 event scenes have their own lifetime. Last Magia can keep a hidden
// point map below its boss layer, so unwind the stack in reverse push order.
const eventScenes70 = new Map()
const sceneRules70 = new Map([
 [363,[364,['EventRaidTop']]],
 [371,[373,['EventBranchTop','MainQuestBranch']]],
 [381,[384,['EventSingleRaidTop','EventStoryRaidTop','MainQuestSingleRaid','EventWitchTopPage','PuellaHistoriaSingleRaid']]],
 [391,[392,['EventDungeonMap']]],
 [395,[396,['EventStoryRaidTop']]]
])
// Backbone waits for a scene-ready callback before it enables touches.
// On a restored chapter that callback can be absent. Track the *actual*
// begin command, and only supply a missing single-finger drag, never a tap.
// The CN 5/6/7 protocol uses screen coordinates in the 1024px viewport.
let pendingDrag70
function bindNativePan70(pop){
 if(![373,384].includes(pop)||!document.addEventListener)return
 const page=location.hash
 const selector=pop===373&&route()==='EventBranchTop'?'#chartWrap':'#mapWrap'
 const owns=()=>eventScenes70.get(pop)===page&&location.hash===page
 const point=t=>({identifier:Math.abs(t.identifier),clientX:t.clientX,clientY:t.clientY})
 const post=(op,p)=>send('game:'+op+','+JSON.stringify([p]))
 function start(e){
   if(!owns()||!e.target.closest?.(selector)||e.target.closest('.raid715,.lr-map-scroll'))return
   if(e.touches.length!==1){cancel();return}
   pendingDrag70={pop,first:point(e.touches[0])}
 }
 function move(e){
   const drag=pendingDrag70
   if(!owns()||drag?.pop!==pop||e.touches.length!==1)return
   const t=point(e.touches[0]),p=drag.first
   if(t.identifier!==p.identifier){cancel();return}
   if(!drag.active){
     if(Math.max(Math.abs(p.clientX-t.clientX),Math.abs(p.clientY-t.clientY))<16)return
     drag.active=post(5,p)
   }
   if(drag.active){e.preventDefault();e.stopPropagation();post(6,t)}
 }
 function end(e){
   if(pendingDrag70?.pop!==pop)return
   if(owns()&&pendingDrag70.active){
     e.preventDefault();e.stopPropagation()
     if(e.changedTouches.length)post(7,point(e.changedTouches[0]))
     else send('game:8')
   }
   pendingDrag70=null
 }
 function cancel(){
   if(pendingDrag70?.pop===pop){
     if(pendingDrag70.active)send('game:8')
     pendingDrag70=null
   }
 }
 const listeners={touchstart:start,touchmove:move,touchend:end,touchcancel:cancel}
 for(const [name,fn] of Object.entries(listeners))
   document.addEventListener(name,fn,{capture:true,passive:false})
 panStops70.set(pop,()=>{
   cancel()
   for(const [name,fn] of Object.entries(listeners))document.removeEventListener(name,fn,true)
 })
}
const panStops70=new Map()
function closeMap70(pop){
 if(!eventScenes70.has(pop))return
 if(pop===384)closeMap70(396)
 panStops70.get(pop)?.()
 panStops70.delete(pop)
 eventScenes70.delete(pop)
 send('game:'+pop)
 sync()
}
function leaveMaps70(all){
 for(const [pop,owner] of Array.from(eventScenes70).reverse()){
   if(all||owner!==location.hash)closeMap70(pop)
 }
}
function eventMap70(c,op){
 if(op>=5&&op<=8){
   if(!eventScenes70.size)return false
   if([...eventScenes70.values()].includes(location.hash)){
     if(op===5||op===8)pendingDrag70=null
     send(c)
   }
   return true
 }
 if(!(op>=363&&op<=397))return false
 const rule=sceneRules70.get(op)
 if(rule){
   const [pop,pages]=rule
   if(!pages.includes(route()))return true
   leaveMaps70(false)
   if(eventScenes70.has(pop))closeMap70(pop)
   if(send(c)){
     eventScenes70.set(pop,location.hash)
     bindNativePan70(pop)
     sync()
   }
   return true
 }
 if([364,373,384,392,396].includes(op)){
   if(c==='game:'+op)closeMap70(op)
   return true
 }
 const pop=op===397||op>=365&&op<=369?364:op===372?373:
   op===382||op===383||op===385?384:op===393?392:null
 if(pop&&eventScenes70.get(pop)===location.hash)send(c)
 return true
}
