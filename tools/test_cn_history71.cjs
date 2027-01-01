// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_history71.cjs <staged www/magica>
// Use the real CN bank, event catalog, UI functions and transaction processor.
// Only the device bridge and wall clock are replaced.
'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name)
const prefix=read('engine.js').toString().split('async function run(){')[0]
global.window=globalThis
global.document={cookie:''}
global.__MAGIACN_REQUIRE_TIMEOUT_WATCH__=true
global.mg97={response(){},saved(){},failed(){}}
Date.now=()=>Date.UTC(2027,0,1,10)
const {P,S,decode,slots33,setupGame,chooseHistory71,periods71,activityDates7112,clock}=Function('return '+prefix+
  'return {P:require("./profiles"),S:require("./session"),decode,slots33,setupGame,chooseHistory71,periods71,activityDates7112,clock:require("./content-clock")}})()')()
const c=decode(new Uint8Array(read('master.bin')).buffer)
const periods=periods71(c)
assert.equal(new Set(periods.map(r=>r.id)).size,168)
for(const r of periods){
  assert(r.first>=r.from&&r.last<=r.to&&r.last>=r.first,r.name)
  assert(r.name.trim()&&r.kind)
}
assert.equal(clock.format(periods.find(r=>r.id===1035).from),'2018/09/10 16:00:00')
assert.equal(clock.format(periods.find(r=>r.id===1096).from),'2020/04/22 17:00:00')
// Only the active owner's current edition should move the suggested date.
for(const row of periods){
  const userId='test',eventId=row.id,at=clock.format(row.first+1000)
  const p={kind:'progress',state:{gameUser:{userId},userQuestBattleList:[
    {userId,eventId,lastClearedAt:at},
    {userId:'other',eventId,lastClearedAt:clock.format(row.to)},
    {userId,eventId:eventId+1,createdAt:clock.format(row.to)},
    {userId,eventId,firstClearedAt:clock.format(row.to+1000),completedAt:'bad date'}]}}
  const result=activityDates7112(row,p)
  assert.equal(result.first,row.first+1000)
  assert.equal(result.last,row.last)
  assert.equal(activityDates7112(row,{...p,kind:'full-unlock'}).first,row.first)
}
const db=new Map()
let rev='',pack,blocked=false
async function send(op,b){
  if(op==='rev')return rev
  if(op==='get')return db.get(b.slot)||''
  if(op==='legacy')return {}
  if(op==='export'){pack=b;return true}
  if(op==='import')return pack
  if(op!=='commit'||b.rev!==rev||blocked)throw Error('conflict')
  for(const [k,v] of Object.entries(b.values))db.set(k,v)
  return rev=String(+rev+1)
}
const boot=()=>slots33(P,c,send,async()=>({}))
let h
const view=()=>h.manage('activity71')
async function set(arg,v){
  const {slot,bank,version71,revision}=v||await view()
  return h.manage('activity71',{slot,bank,version71,revision,...arg})
}
const change=(eventId,when='first')=>set({axis:'period',eventId,when})
async function rejects(fn){
  const previous=new Map(db),r=rev
  await assert.rejects(fn())
  assert.equal(rev,r)
  assert.deepEqual(db,previous)
}
async function menu(...steps){
  await chooseHistory71(h,(title,msg,choices)=>{
    const [label,text]=steps.shift()
    const index=choices.findIndex(s=>s.startsWith(label))
    assert(index>=0,title+' missing '+label+' in '+choices)
    return {index,text}
  },c,await h.profile())
  assert.equal(steps.length,0)
}
async function launch(){
  window.__mgIO33=h.bind()
  const session=await setupGame(P,S,c)
  return (route,body,status=200)=>{
    const reply=session.dispatch(body?'POST':'GET','/magica/api/'+route,JSON.stringify(body||{}))
    assert.equal(reply.status,status,route+' '+reply.body.errorCode)
    return reply.body
  }
}
async function exchange(){
  const pay='EVENT_DAILYTOWER_1218_EXCHANGE_1',ticket='EVENT_DAILYTOWER_1218_EXCHANGE_2'
  // Give this disposable test profile exactly one purchase in event currency.
  const saved=JSON.parse(await h.bind()('read','auto')),m=new Map(saved.records)
  const store=P.createStore({get:k=>m.get(k)??null,set(k,v){m.set(k,v);return true},list:()=>JSON.stringify([...m.keys()])})
  const {profile,revision}=store.load('progress'),s=profile.state
  function qty(id){return s.userItemList.find(x=>x.itemId===id)?.quantity||0}
  const initial=qty(ticket)
  s.userItemList=s.userItemList.filter(x=>x.itemId!==pay)
  s.userItemList.push({itemId:pay,quantity:20,userId:s.gameUser.userId})
  store.save('progress',profile,revision)
  await h.bind()('write','auto',JSON.stringify({...saved,records:[...m]}))
  const api=await launch(),page=api('page/ShopTop',{})
  const offer=page.shopList.find(x=>x.shopId===794).shopItemList.find(o=>o.id===33778)
  assert.equal(offer.needNumber,20)
  const stock=page.userShopItemList.find(x=>x.shopItemId===offer.id)?.num||0
  const req={shopId:794,shopItemId:offer.id,num:1,_offlineShopFrom:stock,_offlineShopPeriod:offer.offlineShopPeriod}
  const received=api('shop/buy',req)
  assert.equal(received.resultCode,'success')
  assert.equal(received.userShopItemList.find(r=>r.shopItemId===offer.id).num,stock+1)
  assert.equal(api('shop/buy',req).resultCode,'success')
  await iosGame.flush()
  await change(1217)
  await change(1218,'last')
  const next=await launch()
  const reloaded=next('page/ShopTop',{})
  // 1.8.9 gives repeatable limited offers a fresh visit counter on
  // ShopTop entry. A stale receipt must not buy from the new visit.
  const live=reloaded.shopList.find(x=>x.shopId===794).shopItemList.find(o=>o.id===offer.id)
  assert.notEqual(live.offlineShopPeriod,req._offlineShopPeriod)
  assert.equal(next('shop/buy',req,409).errorCode,'stale_shop_period')
  assert.equal(reloaded.userShopItemList.find(x=>x.shopItemId===offer.id).num,0)
  assert.equal(next('shop/buy',{...req,_offlineShopPeriod:live.offlineShopPeriod},409).errorCode,'insufficient_shop_currency')
  await iosGame.flush()
  const rows=(await h.profile()).state.userItemList
  const owned=id=>rows.find(x=>x.itemId===id)?.quantity||0
  assert.equal(owned(pay),0)
  assert.equal(owned(ticket),initial+1)
}
async function main(){
  h=await boot()
  const base=h.list().active
  await h.manage('copy',{name:'历史档'})
  const original=await view(),before=rev
  assert.equal(original.shop.options.length,295)
  assert.equal(original.special.options.length,39)
  await menu(['按日期选活动'],['下一页'],['上一页'],['搜索'],['查找','1218'],['1218 ·'],['取消'])
  assert.equal(rev,before)
  await rejects(()=>change(99999))
  await rejects(()=>change(1218,'other'))
  await rejects(()=>set({axis:'mirror',selectionId:'auto'}))
  await rejects(()=>set({axis:'shop',selectionId:'shop:0'}))
  await rejects(()=>set({axis:'special',selectionId:'group:2001'}))
  await set({axis:'ordinary',selectionId:'none'})
  await rejects(()=>set({axis:'ordinary',selectionId:'auto'},original))
  blocked=true
  await rejects(()=>change(1218))
  blocked=false
  assert.equal((await view()).ordinary.selectionId,'none')
  await menu(['按日期选活动'],['搜索'],['查找','1218'],['1218 ·'],['2024/06/12'])
  h=await boot()
  assert.equal((await view()).ordinary.selectionId,'auto')
  assert.equal(clock.format((await h.profile()).contentClock.anchor),'2024/06/12 20:00:00')
  await exchange()
  const at=(await h.profile()).contentClock
  await menu(['特殊活动'],['搜索'],['查找','2039'],['心魔战'],['应用'])
  await menu(['活动商店'],['搜索'],['查找','794'],['794 ·'],['应用'])
  assert.deepEqual((await h.profile()).contentClock,at)
  await h.manage('export')
  await h.manage('import')
  assert.equal((await view()).special.selectionId,'group:2039')
  assert.equal((await view()).shop.selectionId,'shop:794')
  let get=await launch()
  const home=get('page/MyPage')
  assert(home.regularEventList.some(r=>r.regularEventId===2039))
  assert(home.eventList.some(r=>r.eventId===1218))
  await iosGame.flush()
  await change(1035)
  get=await launch()
  assert(get('page/ShopTop',{}).shopList.some(r=>r.shopId===794))
  await iosGame.flush()
  await set({axis:'shop',selectionId:'auto'})
  await set({axis:'special',selectionId:'auto'})
  const pages=[[1035,'EventTowerTop'],[1218,'EventDailyTowerTop'],[1032,'EventBranchTop'],
    [1217,'EventWalpurgisRaidTop'],[1053,'EventStoryRaidTop'],[1198,'EventPuellaRaidTop'],
    [1042,'EventAccomplishTop'],[1096,'EventSingleRaidTop'],[1219,'EventWitchTopPage']]
  for(const [id,page] of pages){
    await change(id)
    const api=await launch(),home=api('page/MyPage')
    assert(home.eventList.some(r=>r.eventId===id)||home.cnHistoricalSelectionWindow?.eventId===id,id+' missing at home')
    const model=api('page/'+page)
    if(id!==1096)assert(model.eventList.some(e=>e.eventId===id),page)
    else {
      const raid=model.offlineNanohaRerun
      assert.equal(raid.eventId,1096)
      assert(raid.points.some(r=>r.pointId===11&&r.sectionId===509601))
    }
    assert.equal(api('page/MissionTop').resultCode,'success')
    await iosGame.flush()
  }
  const v=await view()
  await h.manage('select',{id:base})
  assert.deepEqual(await view().then(r=>[r.shop.selectionId,r.special.selectionId]),['auto','group:default'])
  assert.equal((await h.profile()).contentClock,undefined)
  await rejects(()=>set({axis:'shop',selectionId:'shop:794'},v))
  await h.manage('new',{template:'new',name:'开场档'})
  await rejects(()=>change(1218))
  console.log('V71 launch, date filtering, 9 event pages, mission, exchange retry, stock, switches, conflicts and Android transfer passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
