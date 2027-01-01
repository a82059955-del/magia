// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_events714.cjs <staged www/magica> [--json]
// One fresh local profile for each visit. Never assume a generic 200 reply
// means the requested event is present in the returned model.
'use strict'
const assert=require('node:assert/strict')
const {r,cc:c,profile,now,cut,src,path:web}=require('./test_cn_special50.cjs')
const _=require(web+'/js/libs/underscore-min.js')
const template=file=>_.template(require('node:fs').readFileSync(web+'/template/'+file+'.html','utf8'))
const templates=new Map()
for(const [route,folder] of [['EventDailyTowerTop','dailytower'],['EventTrainingTop','training'],['EventTowerTop','tower']])
 templates.set(route,template('event/'+folder+'/'+route))
templates.set('RegularEventAccomplishTop',template('regularEvent/accomplish/RegularEventAccomplishTop'))
function checkMissionLink(row,body,mission){
 // The page itself can return 200 with groups only for a different event.
 const render=templates.get(row.route)
 if(!render)return
 const museum=row.route==='RegularEventAccomplishTop'
 const key=museum?'regularEventId':'eventId'
 const eventMaster=(museum?body.regularEventList:body.eventList).find(e=>e[key]===row.id)
 assert(eventMaster,row.id+' event master')
 const model={...body,eventMaster,window:{},displayCardIdList:[],questConsumeType:'NORMAL',
   puellaHistoriaClass:eventMaster.parameterMap?.PUELLAHISTORIA_NUM?'puellaHistoria':''}
 const html=render(museum||row.route==='EventTrainingTop'?model:{model})
 const group=mission.limitedChallengeGroupList.find(g=>g[key]===row.id&&g.viewType!=='PANEL'&&
   g.startAt<=mission.currentTime&&(g.closeAt||g.endAt)>=mission.currentTime)
 const links=Array.from(html.matchAll(/data-href="#\/MissionTop\/(\d+)"/g),match=>Number(match[1]))
 assert.deepEqual(links,group?[row.id]:[],row.id+' mission link at '+mission.currentTime)
 return group?.id||null
}
const P=r('./profiles'),S=r('./session')
const periods=Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(c)
const names={'剧情活动':'EventDailyTowerTop','特训':'EventTrainingTop','分支':'EventBranchTop',
 '塔':'EventTowerTop','魔女':'EventWitchTopPage','柱战':'EventPuellaRaidTop','单人讨伐':'EventSingleRaidTop',
 '踏破':'EventAccomplishTop','愚人节':'EventAprilFoolTop'}
const ids=new Set(periods.map(x=>x.id)),stats=new Map()
const routes=x=>x.id===1217?'EventWalpurgisRaidTop':x.id===1053?'EventStoryRaidTop':names[x.kind]
const all=Object.values(c.tables.questBattle)
const three=r('./event-three-accomplish'),early=r('./event-accomplish-selection').story1027
const display=Function('eventAccomplishSelection','threeAccomplish',
 cut(src,'var displayTables714;','function hydrate(key, value, catalog, archivedOwner,')+'return displayMaster714')(
 r('./event-accomplish-selection'),three)
assert.equal(display('questBattle',5019011),undefined)
const counts=new Map([[1019,0],[1027,150],[1042,125],[1085,70],[1106,70]])
for(const row of periods){
 const id=row.id
 const qs=all.filter(q=>Number(q.eventId??c.tables.section[q.sectionId]?.eventId)===id)
 const seen=new Set()
 let native=0,rewards=0
 function inspect(qid,b){
   assert(!seen.has(qid));seen.add(qid)
   if(b?.native?.waveList?.length)native++
   if(b?.rewardRules)rewards++
 }
 for(const q of qs)inspect(q.questBattleId,c.battle.quests[q.questBattleId])
 if(counts.has(id)){
   // Resolve each quest against its own dynamically bound service catalog.
   for(let n=(id+4000)*1000;n<(id+4001)*1000;n++){
     if(!three.owns(n)&&!early.owns(n))continue
     const bound=three.owns(n)?three.bind(c,n):early.bind(c,true,n)
     assert.equal(bound.tables.questBattle[n].eventId,id)
     const q=display('questBattle',n)
     assert.equal(q.eventId,id)
     assert.equal(display('section',q.sectionId).eventId,id)
     inspect(n,bound.battle.quests[n])
   }
   assert.equal(seen.size,counts.get(id))
 }
 assert.equal(native,seen.size,'no waves for '+id)
 assert.equal(rewards,seen.size,'no reward rule for '+id)
 const shopIds=new Set([row.shopId,c.dailyTowerEvents[id]?.economy?.shopId].filter(Boolean))
 // There are also shops bound by a currency ID rather than event.shopId.
 for(const shop of c.shops.shopList){
   if(/^EVENT_/.test(shop.itemId)&&shop.itemId.split('_').includes(String(id)))shopIds.add(shop.shopId)
 }
 const missions=c.dailyTowerEvents[id]?.missions||c.walpurgis.event.eventId===id&&c.walpurgis.missions
 const story=c.storyCollection.eventStoryList.find(s=>s.eventId===id)
 stats.set(id,{...row,route:routes(row),slots:qs.length,shops:[...shopIds],native,rewards,stories:story?.storyList?.length||0,
     bonus:Object.keys((c.dailyTowerEvents[id]||c.eventTower.events[id])?.equipmentBonuses||{}).length,
     groups:missions?.groups?.length||0})
}
function pagesAt(time){
 const p=structuredClone(profile),data=new Map()
 p.contentClock={version:1,mode:'historical',anchor:time,selectedAt:now}
 const store=P.createStore({get:k=>data.get(k)??null,set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
 store.save('progress',p,0);store.select('progress')
 const session=S.create({store,catalogs:{progress:c},now:()=>now})
 return {store,page:route=>session.dispatch('GET','/magica/api/page/'+route,'{}')}
}
function visit(row,time){
 const {store,page}=pagesAt(time)
 const home=page('MyPage'),top=page(row.route),mission=page('MissionTop')
 if(row.id===1027){
   // Cover public page projections as well as cold full reads.
   const before=store.load('progress')
   for(const path of ['MissionTop?value=userDailyChallengeList,userTotalChallengeList,userLimitedChallengeList',
     'MainQuest?value=gameUser','MainQuest','CharaQuest','MyPage','ShopTop']){
     const response=page(path)
     assert.equal(response.status,200,path+' '+response.body.errorCode)
     if(path.startsWith('MainQuest')){
       assert.equal(response.body.userQuestBattleList.filter(v=>v.questBattle?.eventId===1027).length,150)
       assert.equal(response.body.userSectionList.filter(v=>v.section?.eventId===1027).length,30)
     }
   }
   const after=store.load('progress')
   assert.deepEqual(after.profile.state.userQuestBattleList,before.profile.state.userQuestBattleList)
   assert.deepEqual(after.profile.state.userSectionList,before.profile.state.userSectionList)
   assert.equal(c.tables.questBattle[5027011],undefined)
 }
 const event=body=>!!(body.eventList?.some(e=>e.eventId===row.id)||body.cnHistoricalSelectionWindow?.eventId===row.id||
   Object.entries(body).some(([key,v])=>key.startsWith('offline')&&v?.eventId===row.id))
 const shops=row.shops.length?page('ShopTop'):null
 return {home:home.status===200&&event(home.body),page:top.status,code:top.body.errorCode,
   detail:event(top.body),mission:mission.status,missionCode:mission.body.errorCode,
   missionGroup:checkMissionLink(row,top.body,mission.body),
   shop:shops?.status,visible:row.shops.filter(id=>shops?.body.shopList?.some(s=>s.shopId===id))}
}
assert.equal(ids.size,168)
const rows=[...stats.values()]
assert.equal(rows.reduce((n,r)=>n+r.slots,0),4634)
assert.equal(rows.reduce((n,r)=>n+r.native-r.slots,0),415)
const failures=[]
const filter=process.env.MG_EVENTS714
// The four historical museums share the 2037 master but not its 2024 missions.
if(!filter||filter.split(',').includes('2037')){
 const row={route:'RegularEventAccomplishTop',id:2037}
 for(const period of [...c.museum.events,...Object.values(c.museum.historicalPeriods)]){
   const {page}=pagesAt(r('./content-clock').parse(period.startAt)+3600000)
   const group=checkMissionLink(row,page(row.route+'?value=gameUser').body,
     page('MissionTop?value=userLimitedChallengeList').body)
   assert.equal(group,period.regularEventId===2037?251:null,period.startAt)
 }
}
for(const row of rows.sort((a,b)=>Number(b.id===1027)-Number(a.id===1027))){
 if(filter&&!filter.split(',').includes(String(row.id)))continue
 for(const at of ['first','last']){
   try{row[at+'Check']=visit(row,row[at])}
   catch(e){row[at+'Check']={error:e.message}}
   const v=row[at+'Check']
   if(!v.home||v.page!==200||!v.detail||v.mission!==200||
      (row.shops.length&&v.shop!==200)||(row.shopId&&!v.visible?.includes(row.shopId)))
     failures.push([row.id,at,v])
 }
 if(process.argv.includes('--json'))console.log(JSON.stringify(row))
 else console.log(row.id,row.kind,row.native,JSON.stringify(row.firstCheck),JSON.stringify(row.lastCheck))
}

assert.deepEqual(failures,[])
