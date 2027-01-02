// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_event_return719.cjs <staged www/magica>
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {cc,profile,now,r,cut,path:web}=require('./test_cn_special50.cjs')
const session=r('./session'),clock=r('./content-clock')
const src=fs.readFileSync(web+'/js/event/accomplish/EventAccomplishTop.js','utf8')
const media=Function(cut(src,'function restoreAccomplish7118(','function historical(){')+'return restoreAccomplish7118')()
const items=JSON.parse(fs.readFileSync(web+'/js/libs/itemList.json','utf8'))
for(const [id,index] of [[1027,14051],[1042,16071],[1085,21131],[1106,20561]]){
 const stem='web_ev_'+id+'_'+index
 assert(items.some(i=>i.itemCode==='HOME_EV_'+id+'_'+index))
 const sent=[],event={eventId:id,eventType:'ACCOMPLISH',viewParameterMap:id===1027?{BG_IMG:stem}:{}}
 const app={onScreen716:()=>true,background:'web_black.jpg'}
 const cmd={changeBg:f=>sent.push(f)}
 media(app,cmd,event)
 assert.deepEqual(sent,[stem+'.ExportJson'])
 event.viewParameterMap.BG_IMG='original'
 media(app,cmd,event)
 assert.equal(sent[1],'original.ExportJson')
 media({...app,onScreen716:()=>false},cmd,event)
 assert.equal(sent.length,2)
}
// A shelf from another event can survive a date switch. Exercise the
// actual onceGet projections, including the cached value= return path.
const owner=profile.state.gameUser.userId
function page(date,target,value,uid=owner){
 const p=structuredClone(profile)
 p.state.userSectionList.push({userId:uid,sectionId:502703})
 p.state.userQuestBattleList.push({userId:uid,questBattleId:5027011})
 p.contentClock={version:1,mode:'historical',selectedAt:now,anchor:clock.parse(date+' 20:00:00')}
 const store={load:()=>({profile:p,revision:1}),selected:()=> 'progress',save(){assert.fail('unexpected save')}}
 const s=session.create({store,catalogs:{progress:cc},now:()=>now})
 return s.dispatch('GET','/magica/api/page/'+target+'?value='+value+'&timeStamp='+now,'{}')
}
for(const [id,target,date] of [
 [1053,'EventStoryRaidTop','2019/03/22'],[1198,'PuellaHistoriaRouter','2023/08/17'],
 [1210,'EventWitchTopPage','2024/03/18'],[1214,'EventWitchTopPage','2024/04/30'],
 [1219,'EventWitchTopPage','2024/07/01'],[1217,'EventWalpurgisRaidTop','2024/06/07'],
 [1032,'EventBranchTop','2018/08/08'],[1218,'EventDailyTowerTop','2024/06/12'],
 [1020,'EventAprilFoolTop','2018/04/01']
]){
 for(const value of ['userSectionList,userQuestBattleList','']){
   const {body,status}=page(date,target,value)
   assert.equal(status,200,id+' '+body.errorCode)
   assert(body.eventList.some(e=>e.eventId===id),id)
   if(id===1053)assert(body.pointList.length>0)
 }
 console.log(id,target,'initial and cached projections passed')
}
const bad=page('2019/03/22','EventStoryRaidTop','','other')
assert.equal(bad.status,409)
assert.equal(bad.body.errorCode,'invalid_witch_owner_userSectionList')
console.log('foreign row rejected, Accomplish media and stale callbacks passed')
