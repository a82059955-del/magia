// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_gacha_calendar7111.cjs <staged www/magica>
'use strict'
const assert=require('node:assert/strict')
const {load,all,service,time,format,first,last}=require('./cn_gacha_calendar7111.cjs')
const game=load(process.argv[2]), {catalog:c,scope,r}=game
const rows=all(game), original=rows.filter(row=>row.source==='安卓 1.8.9')
assert.equal(original.length,618)
assert.equal(new Set(original.flatMap(row=>row.ids)).size,1212)
assert.equal(original.filter(row=>row.kind==='支援点').length,12)
assert.equal(rows.length,634)
assert.deepEqual(original.find(row=>row.ids[0]===1063).ids,[1063,1064,1065,1066,1067])
assert(!original.some(row=>row.ids.includes(98)))
const probe=new Set([first,last])
for (const row of rows) {
  for(const at of [row.startAt,row.endAt]) if (at) {
    const ms=time(at)
    for(const t of [ms-1000,ms,ms+1000]) if(t>=time(first)&&t<=time(last)) probe.add(format(t))
  }
}
const idsAt=(v,at)=>[
  ...v.ordinaryGacha.activeScheduleIds,
  ...r('./selectable-gacha').schedules(state,v,at).map(s=>s.id),
  ...r('./support-observed').schedules(v,at).map(s=>s.id)]
let api=service(game,()=>0.17)
const state=api.read().profile
const rare=c.ordinaryGacha.pools[1573],support=c.supportObservedGacha.pools[2051]
const before=JSON.stringify([rare,support,c.supportObservedGacha.pools[2065]])
const compile=r('./gacha-odds').compile
for (const at of probe) {
  const view=scope(c,at,true)
  const ids=idsAt(view,at)
  assert.equal(ids.length,new Set(ids).size,at)
  const expected=rows.filter(row=>row.startAt<=at && (!row.endAt||at<=row.endAt))
  for (const kind of ['稀有常驻','支援点']) assert.equal(expected.filter(s=>s.kind===kind).length,1,at)
  assert.deepEqual(ids.sort((a,b)=>a-b),expected.flatMap(row=>row.ids).sort((a,b)=>a-b),at)
}
for (const at of [first,'2022/08/01 12:00:00','2023/08/22 23:59:59']) {
  const projected=scope(c,at,true)
  const p=projected.ordinaryGacha.pools[1573], n=projected.supportObservedGacha.pools[2051]
  const keys=new Set(p.probability.gachaDrawList.map(r=>r.cardId||r.pieceId))
  assert.equal(keys.has(10204),at>='2022/11/25 15:10:00')
  if(at===first) assert.equal(keys.size,79)
  for(const t of p.probability.gachaProbabilityList){
    const groups=compile(t).groups
    const total=groups.reduce((v,g)=>v+g.weight,0)
    for(const group of groups)
      assert(Math.abs(group.total/1e9-100*group.weight/total)<0.001,group.name)
    assert.equal(t.cardProbabilityList.length+t.pieceProbabilityList.length,keys.size)
    for(const row of t.cardProbabilityList.concat(t.pieceProbabilityList))
      assert(keys.has(row.gachaResult.cardId||row.gachaResult.pieceId))
  }
  assert(p.schedule.displayCardList.every(r=>keys.has(r.cardId)))
  assert(p.schedule.displayPieceList.every(r=>keys.has(r.pieceId)))
  assert.equal(n.schedule.displayPieceList.length,5)
  assert(n.schedule.displayPieceList.every(x=>n.rewardKeys.includes('PIECE:'+x.pieceId)))
  assert(n.members.every(m=>m.type==='ITEM'||(c.tables.piece[m.pieceId].openDate||first)<=at))
  assert.deepEqual(new Set(n.members.map(m=>m.type+'_'+m.rarity)),new Set(support.members.map(m=>m.type+'_'+m.rarity)))
}
for(const [at,counter,daily] of [
  ['2018/01/22 15:59:59',false,false],['2018/01/22 16:00:00',true,false],
  ['2018/08/21 16:59:59',true,false],['2018/08/21 17:00:00',true,true]
]) {
  const pool=scope(c,at,true).ordinaryGacha.pools[1573]
  assert.equal(pool.schedule.gachaKindList.some(k=>k.beanKind==='DAILY'),daily)
  assert.equal(pool.rule.pityAt,counter?100:null)
  assert.equal(pool.probability.gachaProbabilityList.length,counter?4:3)
}
const page=()=>api.request('page/GachaTop')
const ids=top=>top.gachaScheduleList.map(s=>s.id)
function check(at,want){
  api.clock(at)
  const top=page()
  assert.equal(top.currentTime,at)
  assert.deepEqual(ids(top),want)
  return top
}
check('2019/02/16 12:00:00',[210,1573,2051])
check('2019/03/01 12:00:00',[216,1573,2051])
check('2020/01/28 12:00:00',[406,407,408])
const kuro=check('2022/07/29 16:00:00',[1062,1063,1573,2051])
assert.deepEqual(ids(api.request('page/GachaResult')),ids(kuro))
const price=top=>top.gachaScheduleList.find(s=>s.id===1573).gachaKindList.find(k=>k.beanKind==='RARE').needQuantity
assert.equal(price(kuro),25)
assert(!kuro.campaignList.some(row=>row.id===1399))
assert.equal(api.request('gacha/probability',{gachaScheduleId:1573}).gachaDrawList.length,280)
function draw(gachaScheduleId,gachaBeanKind,_offlineDrawId){
  const result=api.request('gacha/draw',{gachaScheduleId,gachaBeanKind,_offlineDrawId})
  for (const row of result.gachaAnimation.gachaResultList){
    assert.equal(typeof row.isNew,'boolean')
    assert.match(row.rarity,/^RANK_[1-6]$/)
    if(row.type==='CARD')assert(Number.isInteger(row.charaId)&&row.charaId>0)
  }
  return result
}
const quantity=k=>api.read().profile.state.userItemList.find(row=>row.itemId===k).quantity
const yell=quantity('YELL'), stones=quantity('PRESENTED_MONEY')
const free=draw(2051,'NORMAL10','support-free')
assert.equal(free.gachaAnimation.gachaResultList.length,10)
assert.equal(quantity('YELL'),yell)
assert.deepEqual(draw(2051,'NORMAL10','support-free'),free)
api=api.restart()
assert.equal(page().gameUser.freeGachaAt,'2022/07/29 00:00:00')
assert.equal(quantity('YELL'),yell)
assert.deepEqual(draw(2051,'NORMAL10','support-free'),free)
draw(2051,'NORMAL','support-one')
assert.equal(quantity('YELL'),yell-200)
draw(1573,'RARE','rare-one')
assert.equal(quantity('PRESENTED_MONEY'),stones-25)
assert.equal(api.read().profile.state.userGachaGroupList.find(x=>x.gachaGroupId===1).count,1)
const rolled=check('2017/08/22 00:00:00',[3,1573,2051])
assert.equal(rolled.gameUser.freeGachaAt,first)
draw(1573,'RARE','rare-pre-counter')
assert.equal(api.read().profile.state.userGachaGroupList.find(x=>x.gachaGroupId===1).count,1)
draw(2051,'NORMAL10','support-paid')
assert.equal(quantity('YELL'),yell-2200)
assert.equal(api.read().profile.supportGacha.receipts.length,3)
check('2022/08/10 14:59:59',[1062,1063,1573,2051])
api.clock('2022/08/10 15:00:00')
assert(!ids(page()).some(id=>id>=1062&&id<=1067))
assert.throws(()=>draw(1062,'RARE','expired-pickup'),/gacha_outside_period/)
assert.equal(quantity('PRESENTED_MONEY'),stones-50)
api.clock('2024/05/24 12:00:00')
const archived=page()
assert.equal(archived.gachaScheduleList.find(s=>s.gachaType==='NORMAL').id,2051)
assert.equal(archived.gameUser.freeGachaAt,'2024/05/24 00:00:00')
const paid=draw(2051,'NORMAL10','support-archive')
assert.deepEqual(draw(2051,'NORMAL10','support-archive'),paid)
assert.equal(quantity('YELL'),yell-4200)
assert.equal(api.read().profile.supportGacha.receipts.length,4)
const latest=check('2024/06/08 12:00:00',[1573,2052,2054])
assert.throws(()=>draw(2051,'NORMAL10','stale-2051'),/support_outside_period/)
assert.equal(quantity('YELL'),yell-4200)
assert.equal(price(latest),0)
assert.equal(latest.userGachaGroupList.find(g=>g.gachaGroupId===1).count,1)
draw(1573,'RARE','rare-free')
assert.equal(price(page()),25)
assert.equal(quantity('PRESENTED_MONEY'),stones-50)
api.edit(p=>{ delete p.contentClock })
assert.deepEqual(ids(page()),[1573,2065])
api=api.restart(86400000)
api.clock('2022/08/01 12:00:00')
api.edit(p=>{p.state.userItemList.find(item=>item.itemId==='YELL').quantity=10})
assert(!page().gameUser.freeGachaAt)
draw(2051,'NORMAL10','support-next-day')
assert.equal(quantity('YELL'),10)
assert.equal(api.read().profile.supportGacha.receipts.at(-1).free,true)
assert.throws(()=>draw(2051,'NORMAL','support-poor'),/insufficient_support_points/)
assert.equal(quantity('YELL'),10)
assert.equal(api.read().profile.supportGacha.receipts.length,5)
assert.equal(JSON.stringify([rare,support,c.supportObservedGacha.pools[2065]]),before)
console.log('V71.11 calendar:',probe.size,'historical boundaries;',original.length,'periods; real list, odds, balances, retry, rollback and pity OK')

// A paid Kuroe step is a separate schedule, but the UI must only expose
// the current one. Exercise restart and the disabled final screen too.
api=service(game,()=>0.17)
api.clock('2022/08/01 12:00:00')
api.edit(p=>{p.state.userItemList.find(item=>item.itemId==='MONEY').quantity=900})
const dailyBefore=quantity('DAILY_COIN')
let balance=900
for(const [i,cost] of [30,50,100,200,200].entries()){
  const id=1063+i
  assert.deepEqual(ids(page()),[1062,id,1573,2051])
  const result=draw(id,'RARE10','paid7111-'+id)
  const prizes=result.gachaAnimation.gachaResultList
  assert.equal(prizes.length,10)
  if(i===4)assert(prizes.some(x=>x.type==='CARD' && x.rarity==='RANK_4'))
  if(i>=3)assert.equal(result.userGiftList.find(x=>x.giftId===551).quantity,i-2)
  api=api.restart()
  balance-=cost
  assert.equal(quantity('MONEY'),balance)
  assert.equal(quantity('GACHA_FREEBIE_MEDAL_BLACK_1062'),10*(i+1))
  assert.equal(quantity('DAILY_COIN'),dailyBefore+10*Math.max(i-1,0))
}
assert.equal(page().gachaScheduleList.find(s=>s.id===1067).enable,false)
assert.throws(()=>draw(1067,'RARE10','paid7111-6'),/stepup_completed/)
assert.equal(quantity('MONEY'),320)
console.log('Kuroe paid 1063–1067: five steps, costs, rewards, restart and completion passed')

// Run the actual result controller with the final API response. A spent
// pool must not even bind a button to #onceMore. A live kind still can.
function onceMore(schedule) {
  const fs=require('node:fs'),vm=require('node:vm')
  const read=key=>fs.readFileSync(process.argv[2]+'/'+key,'utf8')
  const env=vm.createContext({})
  vm.runInContext(read('js/libs/underscore-min.js'),env)
  let binds=0,controller
  const btn={style:{}}
  const app={doc:{getElementById(){},querySelector(){return btn},createDocumentFragment(){}},
    setStyle(){},gachaDisp:schedule.id,playedGachaPrm:{gachaBeanKind:'RARE10'},
    playedGachaKindId:schedule.gachaKindList[0].gachaKindId,gachaResultJson:{gachaAnimation:{}},
    getTotalStone:()=>({userMoney:500})}
  const Backbone={Model:{extend:()=>function(){}},View:{extend:spec=>function(){
    if(spec.createView)spec.createView.call({model:{}})
  }}}
  env.define=(_,factory)=>{controller=factory(env._,Backbone,app,
    {getPageJson:()=>({gachaScheduleList:[structuredClone(schedule)]})},
    {},{createCardList(){}},'','','',function(){++binds})}
  vm.runInContext(read('js/gacha/GachaResult.js'),env)
  controller.init()
  return [binds,btn.style.display]
}
const lastStep=api.request('page/GachaResult').gachaScheduleList.find(s=>s.id===1067)
assert.equal(lastStep.enable,false)
assert.deepEqual(onceMore(lastStep),[0,undefined])
for(const enable of [false,true]){
  const kind={...lastStep.gachaKindList[0],enable}
  assert.deepEqual(onceMore({...lastStep,enable:true,gachaKindList:[kind]}),
    enable?[1,'block']:[0,undefined])
}
console.log('Completed result and disabled kind suppress the repeat draw button')
