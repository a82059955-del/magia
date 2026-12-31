// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_mirror_selector64.cjs <staged www/magica>
// Exercise the shipped launcher, storage and session with a memory-backed WK bridge.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name)
const prefix=read('engine.js').toString().split('async function run(){')[0]
assert(prefix.includes(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaSlots.js','utf8')),
       'restage engine.js with the current slot manager')
globalThis.window=globalThis
globalThis.document={cookie:''}
globalThis.__MAGIACN_REQUIRE_TIMEOUT_WATCH__=true
globalThis.mg97={response(){},saved(){},failed(){}}
Date.now=()=>Date.UTC(2026,11,31,17)
const {P,S,A,decode,slots33,setupGame,launchSlots33}=Function('return '+prefix+`
  return {P:require('./profiles'),S:require('./session'),A:require('./activity-override'),
          decode,slots33,setupGame,launchSlots33}
})()`)()
const catalog=decode(new Uint8Array(read('master.bin')).buffer)
const free='arena:free',mission='arena-mission:1006',rank='ranking:9000316'
const db=new Map()
let rev='',pack,menu
async function send(op,b={}){
  if(op==='rev')return rev
  if(op==='get')return db.get(b.slot)||''
  if(op==='legacy')return {}
  if(op==='commit'){
    if(b.rev!==rev)throw Error('conflict')
    for(const [k,v] of Object.entries(b.values))db.set(k,v)
    return rev=String(+rev+1)
  }
  if(op==='export'){pack=b;return true}
  if(op==='import')return pack
  if(op==='menu')return menu(b)
  throw Error(op)
}
const boot=()=>slots33(P,catalog,send,async()=>({}))
const readSlot=h=>h.bind()('read','auto')
const get=h=>h.manage('mirror64')
const set=async(h,selectionId,revision)=>h.manage('mirror64',{selectionId,revision:revision??(await get(h)).revision})
const current=async h=>(await get(h)).mirror.selectionId
const onboard=async h=>{
  window.__mgIO33=h.bind()
  const session=await setupGame(P,S,catalog)
  return (path,body)=>{
    const r=session.dispatch(body?'POST':'GET','/magica/api/'+path,JSON.stringify(body||{}))
    assert.equal(r.status,200,path+' '+r.body?.errorCode)
    assert.equal(r.body.resultCode,'success')
    return r.body
  }
}
async function launch(...steps){
  const storage=new Map()
  globalThis.location={search:'',hash:'#/MyPage'}
  globalThis.sessionStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}
  globalThis.webkit={messageHandlers:{magiaPacks:{postMessage(b){
    assert.equal(b.key,'33')
    return send(b.op,b)
  }}}}
  menu=({title,choices,message})=>{
    const [expected,choice,note]=steps.shift()
    assert.equal(title,expected)
    if(note)assert.match(message,note)
    const index=choices.indexOf(choice)
    assert(index>=0,title+' lacks '+choice)
    return {index}
  }
  await launchSlots33(P,catalog)
  assert.equal(steps.length,0)
  assert.equal(storage.get('mgStarted33'),'1')
  return boot()
}
const open=['本地游玩','镜界活动'],enter=['本地游玩','进入游戏']
const ranks=['镜界活动','历史镜界排名']
const pick=['历史镜界排名','第1回镜界排名']
const missionChoice=['镜界活动','镜界任务 · 魔法万圣节剧场']
async function rejectWithoutWrite(p){
  const previous=rev,copy=new Map(db)
  await assert.rejects(p)
  assert.equal(rev,previous)
  assert.deepEqual(db,copy)
}
async function play(){
  let h=await boot()
  const original=h.list().active,initial=await readSlot(h),options=(await get(h)).mirror.options
  assert.equal(await current(h),free)
  assert.deepEqual(options.filter(r=>r.id.startsWith('ranking:')).map(r=>r.eventId),
                   catalog.localArenaRanking.periods.map(e=>e.eventId))
  assert.equal(options.length,22)
  h=await launch(open,ranks,['历史镜界排名','返回'],open,['镜界活动','✓ 镜层（常驻）'],enter)
  assert.equal(await readSlot(h),initial)
  h=await launch(open,missionChoice,enter)
  assert.equal(await current(h),mission)
  const saved=JSON.parse(await readSlot(h))
  assert.deepEqual(saved.records.filter(([k])=>!k.startsWith('off3_activity_')),JSON.parse(initial).records)
  let api=await onboard(h)
  assert(api('page/MyPage').eventList.some(e=>e.eventId===1006))
  assert(api('page/ArenaTop').missionEntry64)
  const story=api('page/EventArenaMissionTop').eventList.find(e=>e.eventId===1006).startStoryId
  api('userQuestAdventure/regist',{adventureId:story})
  await iosGame.flush()
  const progress=await h.profile()
  assert(progress.state.userQuestAdventureList.some(r=>r.adventureId===story))
  assert.equal(progress.activityOverride,undefined)
  h=await launch(open,ranks,pick,enter)
  assert.equal(await current(h),rank)
  assert.deepEqual(await h.profile(),progress)
  api=await onboard(h)
  const top=api('page/ArenaTop')
  assert.equal(top.eventArenaRanking.eventId,9000316)
  assert(!top.missionEntry64)
  const op=api('page/EventArenaRankingTop').userArenaBattleMatch.opponentUserArenaBattleInfo1
  api('arena/start',{opponentUserId:op.userId,arenaBattleType:'RANKING',
    arenaBattleOpponentTeamType:op.arenaBattleOpponentTeamType})
  await iosGame.flush()
  const pending=iosGame.checkPreparation()
  assert.equal(pending.recoveryKind,'LOCAL_ARENA_RANKING')
  await rejectWithoutWrite(set(h,mission,2))
  await launch(open,['本地游玩','进入游戏',/未完成/])
  iosGame.exitMirror32(pending,true)
  await iosGame.flush()
  h=await boot()
  const settled=await readSlot(h)
  await h.bind()('write','auto',JSON.stringify({...JSON.parse(settled),result48:{id:'pending'}}))
  await rejectWithoutWrite(set(h,mission,2))
  await h.bind()('write','auto',settled)
  await h.manage('clock',{input:'2024-07-08T17:00:00'})
  for(const [selection,eventId] of [[free,undefined],['auto',1220],[rank,9000316]]){
    await set(h,selection)
    api=await onboard(h)
    const body=api('page/ArenaTop')
    // Free Mirrors reports wall time for BP. Its selection must not change
    // the profile's content clock or leak a ranking period into the lobby.
    assert.equal(api('page/MyPage').currentTime,'2024/07/08 17:00:00')
    assert.equal(body.eventArenaRanking?.eventId,eventId)
    await iosGame.flush()
  }
  assert((await h.profile()).state.userQuestAdventureList.some(x=>x.adventureId===story))
  const before=await readSlot(h)
  await h.manage('copy',{name:'副本'})
  await set(h,mission)
  assert.equal(await current(h),mission)
  await h.manage('select',{id:original})
  assert.equal(await readSlot(h),before)
  await rejectWithoutWrite(set(h,'ranking:1220'))
  await rejectWithoutWrite(set(h,mission,0))
  const stale=await boot(),r=(await get(h)).revision
  await h.manage('rename',{name:'原档'})
  await rejectWithoutWrite(set(stale,mission,r))
  const results=await Promise.allSettled([set(h,free,r),set(h,mission,r)])
  assert.equal(results.filter(x=>x.status==='fulfilled').length,1)
  assert.equal((await get(h)).revision,r+1)
  await h.manage('new',{name:'新号',template:'new'})
  for(const row of (await get(h)).mirror.options.filter(r=>r.eventId)){
    assert(row.disabled&&!row.selectable)
  }
  await rejectWithoutWrite(set(h,rank))
  await rejectWithoutWrite(set(h,mission))
  h=await launch(open,missionChoice,['本地游玩','进入游戏',/第2章/])
  api=await onboard(h)
  assert(api('page/MyPage').gameUser.closeFunctions.split(',').includes('ARENA'))
  await iosGame.flush()
}
function bridge(rows){
  return {get:k=>rows.get(k)??null,set(k,v){rows.set(k,v);return true},list:()=>JSON.stringify([...rows.keys()])}
}
async function android(){
  const h=await boot(),preset='full',rows=new Map(),io=bridge(rows),store=P.createStore(io)
  const owner={template:preset,slotId:preset,generation:'legacy'}
  const profile=P.createInitial(catalog,preset,Date.now())
  const cold=A.createControl(io,store,catalog,preset,Date.now(),false,()=>profile,owner)
  // Android allows a choice before creating the profile. The committed draft
  // and the subsequent activity preference each retain their own revision.
  assert.equal(cold.request('set',{axis:'mirror',selectionId:rank,expectedRevision:0}).status,200)
  store.save(preset,A.prepareInitial(io,store,catalog,preset,profile,owner),0)
  store.select(preset)
  const control=A.createControl(io,store,catalog,preset,Date.now(),true)
  assert.equal(control.request('set',{axis:'ordinary',selectionId:'none',expectedRevision:1}).status,200)
  const files={'preferences.json':JSON.stringify({calendar:null,draft:null})}
  for(const [key,value] of rows)files['state/'+key+'.json']=value
  pack={files,preset}
  await h.manage('import')
  assert.equal(await current(h),rank)
  assert.equal((await get(h)).ordinary.selectionId,'none')
  await set(h,mission,2)
  const api=await onboard(h)
  assert(api('page/ArenaTop').missionEntry64)
  await iosGame.flush()
  await h.manage('export')
  assert.equal(pack.preset,preset)
  const exported=new Map(Object.entries(pack.files).filter(([k])=>k.startsWith('state/')).map(([k,v])=>[k.slice(6,-5),v]))
  const out=bridge(exported),bank=P.createStore(out)
  assert.equal(bank.selected(),preset)
  const back=A.createControl(out,bank,catalog,preset,Date.now(),true).request('get')
  assert.equal(back.status,200,back.body.errorCode)
  assert.equal(back.body.revision,3)
  assert.equal(back.body.mirror.selectionId,mission)
  assert.equal(back.body.ordinary.selectionId,'none')
  assert.deepEqual(bank.load(preset).profile.activityOverrideInitial,profile.activityOverrideInitial)
  const key='state/off3_activity_full.json'
  pack.files[key]=JSON.stringify({...JSON.parse(pack.files[key]),userId:'foreign'})
  await rejectWithoutWrite(h.manage('import'))
}
play().then(android).then(()=>console.log('V64 mirror selector: menu, admission, profile isolation, progress, pending, CAS and Android round trip passed'))
  .catch(e=>{console.error(e);process.exitCode=1})
