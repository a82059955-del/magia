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
const paintBadge=Function('document',cut(globalView,'if(this.storyBadge715){','this.eventType&&(this.eventType.toLowerCase()'))
const help=Function('b','d','v','return '+cut(runtime,'helpPopup:function(a){',',schedulePopup:').slice(10))
const schedule=Function('b','d','return '+cut(runtime,'schedulePopup:function(a){',',modelSend:').slice(14))
assert(runtime.includes('a&&v.length?b.eventFirstNavi('))
assert(quest.includes('[1117,1127,1166,1183,1190,1191].indexOf(Number(d.eventId))<0'))
const pop=[],shows=[]
const ui={isScrolled:()=>false,PopupClass:function(args){pop.push(args)},eventFirstNavi:v=>shows.push(v)}
const gesture={preventDefault(){}}
const stripped=[],badges=[],historia=[],localized=[]
for(const row of towers){
 const d=c.dailyTowerEvents[row.id].event,nav=intro(d),html=draw(d)
 assert.equal(d.eventId,row.id)
 if(d.cnOfflineNaviList){
  assert.deepEqual(nav,d.cnOfflineNaviList)
  assert.notEqual(nav,d.cnOfflineNaviList)
 }
 const view={eventType:d.eventType,model:{get:key=>d[key]}}
 const path=badge.call(view,'original')
 if(d.cnOfflineTextHeader){
  stripped.push(row.id)
  assert(!html.includes('/'+row.id+'/logo.png'))
  assert(html.includes(_.escape(d.name.replace(/^Puella Historia +/,''))))
  assert(!html.includes('background:#fffd'))
  assert.equal(nav.length,0)
 }else{
  if(!html.includes('/'+row.id+'/logo.png')){
   assert(row.id>=1071&&![1125,1160,1165,1185,1215].includes(row.id))
   const name=row.id===1218?'笼目的百怪波澜～炎夏之宴～':d.name
   assert(!/[ぁ-ゖァ-ヶ]/.test(name)&&html.includes(_.escape(name.replace(/^Puella Historia +/,''))))
   localized.push(row.id)
  }
  assert(nav.length>0)
 }
 if(d.parameterMap.PUELLAHISTORIA_NUM){
  historia.push(row.id)
  assert(html.includes('id="puellaHistoriaTopBtn" class="sb_gold_02 TE se_decide">魔法少女史记</div>'))
  assert(!html.includes('Puella Historia'))
 }else assert(!html.includes('id="puellaHistoriaTopBtn"'))
 if(path!=='original'){
  badges.push(row.id)
  const puella=!!d.parameterMap.PUELLAHISTORIA_NUM
  assert.equal(path,'/magica/resource/image_web/'+(puella?'page/quest/puellaHistoria/top':'common/global')+'/event_pop.png')
  const img={style:{}},date={style:{},textContent:'5/29为止',prepend(...nodes){this.extra=nodes}}
  view.el={style:{cssText:''},querySelector:q=>q==='img'?img:date,setAttribute(k,v){this[k]=v}}
  paintBadge.call(view,{createTextNode:s=>s,createElement:s=>s})
  assert.deepEqual(date.extra,[puella?'魔法少女史记':'暗夜童话','br'])
  assert.equal(date.textContent,'5/29为止')
  assert.equal(view.el['aria-label'],d.name.replace(/^Puella Historia /,'魔法少女史记 ')+' 5/29为止')
  assert.match(img.style.cssText,/pointer-events:none/)
  assert.match(view.el.style.cssText,/top:calc\(100% - 240px\).*height:51px/)
 }
 assert(html.includes('event_dailytower_'+row.id+'_exchange_1.png'))
 if(row.id===1191)assert(html.includes('data-cn-missing-label="酥油茶"'))
 if([1164,1191].includes(row.id))assert(!html.includes('#/ShopTop/'))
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
assert.deepEqual(badges.sort(),[1166,1183,1186,1190,1191,1194,1196])
assert.deepEqual(historia.sort(),[1183,1186,1190,1191,1194,1196])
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
assert(localized.includes(1164)&&localized.includes(1218)&&localized.length===67)
console.log('Daily Tower passed: 100 event templates and intro lists, 9 text-only headers,',
 localized.length,'localized titles, 7 date badges, 6 CN Historia buttons, 5 live page models')
