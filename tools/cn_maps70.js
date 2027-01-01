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
function closeMap70(pop){
 if(!eventScenes70.has(pop))return
 if(pop===384)closeMap70(396)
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
   if([...eventScenes70.values()].includes(location.hash))send(c)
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
