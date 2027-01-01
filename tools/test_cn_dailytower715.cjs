// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_dailytower715.cjs <staged www/magica>
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const web=path.resolve(process.argv[2])
const {r,cc:c,profile,now,src,cut}=require('./test_cn_special50.cjs')
const P=r('./profiles'),S=r('./session')
const periods=Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(c)
const towers=periods.filter(x=>x.kind==='剧情活动')
const read=rel=>fs.readFileSync(path.join(web,rel),'utf8')
const runtime=read('js/event/dailytower/EventDailyTowerTop.js')
const globalView=read('js/view/user/GlobalMenuView.js')
const quest=read('js/quest/QuestUtil.js')
for(const js of [runtime,globalView,quest])new Function(js)
const _=require(path.join(web,'js/libs/underscore-min.js'))
const render=_.template(read('template/event/dailytower/EventDailyTowerTop.html'))
const draw=event=>render({model:{eventMaster:event,questConsumeType:'NORMAL',
 puellaHistoriaClass:event.parameterMap.PUELLAHISTORIA_NUM?'puellaHistoria':''}})
const intro=Function('d','var v,w;'+cut(runtime,'w=null;v=','e={questLeng:3')+'return v')
const badge=Function('a',cut(globalView,'var dailyId=Number(this.model.get','this.model.set({imagePath:a})')+'return a')
const help=Function('b','d','v','return '+cut(runtime,'helpPopup:function(a){',',schedulePopup:').slice(10))
const schedule=Function('b','d','return '+cut(runtime,'schedulePopup:function(a){',',modelSend:').slice(14))
assert(runtime.includes('a&&v.length?b.eventFirstNavi('))
assert(quest.includes('[1117,1127,1166,1183,1190,1191].indexOf(Number(d.eventId))<0'))
const pop=[],shows=[]
const ui={isScrolled:()=>false,PopupClass:function(args){pop.push(args)},eventFirstNavi:v=>shows.push(v)}
const gesture={preventDefault(){}}
const stripped=[],portraits=[]
for(const row of towers){
 const d=c.dailyTowerEvents[row.id].event,nav=intro(d),html=draw(d)
 assert.equal(d.eventId,row.id)
 if(d.cnOfflineNaviList){
  assert.deepEqual(nav,d.cnOfflineNaviList)
  assert.notEqual(nav,d.cnOfflineNaviList)
 }
 const path=badge.call({eventType:d.eventType,model:{get:key=>d[key]}},'original')
 if(d.cnOfflineTextHeader){
  stripped.push(row.id)
  assert(!html.includes('/'+row.id+'/logo.png'))
  assert(html.includes(_.escape(d.name)))
  assert.equal(nav.length,0)
 }else{
  assert(html.includes('/'+row.id+'/logo.png'))
  assert(nav.length>0)
 }
 if(path!=='original'){
  portraits.push(row.id)
  assert.equal(path,'/magica/resource/image_web/event/dailytower/'+row.id+'/story_collection_title.png')
  assert(!html.includes('event_dailytower_'+row.id+'_exchange_1.png'))
 }else assert(html.includes('event_dailytower_'+row.id+'_exchange_1.png'))
 if(d.shopId)assert(html.includes('#/ShopTop/'+d.shopId))
 assert(!html.includes('ShopTop/undefined'))
 if(d.cnOfflineSequentialSchedule){
  schedule(ui,d)(gesture)
  assert.equal(pop.pop().title,'剧情推进')
 }
 help(ui,d,nav)(gesture)
 if(nav.length)assert.deepEqual(shows.pop(),nav)
 else assert.equal(pop.pop().title,'玩法')
}
assert.equal(towers.length,100)
assert.deepEqual(stripped.sort(),[1117,1127,1166,1183,1186,1190,1191,1194,1196])
assert.deepEqual(portraits.sort(),[1166,1183,1186,1190,1191,1194,1196])
// Exercise actual historical clocks, including stores bound at response time.
for(const id of [1033,1120,1184,1186,1218]){
 const p=structuredClone(profile),state=new Map()
 p.contentClock={version:1,mode:'historical',anchor:towers.find(x=>x.id===id).first,selectedAt:now}
 const store=P.createStore({get:k=>state.get(k)??null,set(k,v){state.set(k,v);return true},
   list:()=>JSON.stringify([...state.keys()])})
 store.save('progress',p,0);store.select('progress')
 const session=S.create({store,catalogs:{progress:c},now:()=>now})
 const response=session.dispatch('GET','/magica/api/page/EventDailyTowerTop','{}')
 assert.equal(response.status,200)
 const d=response.body.eventList.find(e=>e.eventId===id),html=draw(d)
 if(id===1186){
  assert(html.includes('玫瑰香油'))
  assert.deepEqual(intro(d),[])
 }else{
  assert(d.shopId>0,'shop missing '+id)
  assert(html.includes('#/ShopTop/'+d.shopId))
 }
}
console.log('Daily Tower V71.5 passed: 100 event templates and intro lists, 9 text headers, 7 portraits, 5 live page models')
