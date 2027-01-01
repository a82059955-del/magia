// node tools/test_cn_mission64.cjs <staged www/magica> [progress|full]
// Exercise the shipped Android service, CN transport, account codec and receipt.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const missionUI=require('./test_cn_mission64_ui.cjs')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name)
const source=read('engine.js').toString()
const start=source.indexOf('    function mgAnswer17(')
const guard=source.slice(start,source.indexOf('    function event(type){',start))
const prefix=source.slice(0,source.indexOf('async function run(){'))
globalThis.window=globalThis
globalThis.document={cookie:''}
globalThis.__MAGIACN_REQUIRE_TIMEOUT_WATCH__=true
globalThis.mg97={response(){},saved(){}}
Date.now=()=>Date.UTC(2026,11,31,17)
const setup=eval(prefix+`
  return async (master,mode)=>{
    const catalog=decode(master),P=require('./profiles'),S=require('./session')
    const data=new Map(),bank=P.createStore({get:k=>data.get(k)??null,
      set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
    const profile=P.createInitial(catalog,mode,Date.now())
    profile.activityOverride={version:2,mirrorSelectionId:'arena-mission:1006',ordinarySelectionId:'auto',
      specialSelectionId:'group:default',shopSelectionId:'auto'}
    bank.save('progress',profile,0)
    bank.select('progress')
    let slot=JSON.stringify({format:1,at:Date.now(),records:[...data]})
    // Both Web 46 and 48 use the bound slot bridge. Only 48 has profileStore.
    window.__mgIO33=async(op,key,value)=>{
      if(key==='auto'&&op==='read')return slot
      if(key!=='auto'||op!=='write'||!value)throw Error('unexpected slot request '+op+' '+key)
      slot=value
      return ''
    }
    const session=await setupGame(P,S,catalog)
    const root=window,options={session},stats={api:0}
    ${guard}
    return {session,game:window.iosGame,reopen:async()=>{await setupGame(P,S,catalog);return window.iosGame},
      post:(path,params)=>mgAnswer17({kind:'api',path},'POST',JSON.stringify(params))}
  }
})()`)
function success(r){
  assert.equal(r.status,200,r.body?.errorCode)
  assert.notEqual(r.body?.resultCode,'error',r.body?.errorCode)
  return r.body
}
async function run(){
  const {game:g,session,post,reopen}=await setup(new Uint8Array(read('master.bin')).buffer,process.argv[3]||'progress')
  const page='/magica/api/page/EventArenaMission',start='/magica/api/event/arenaMission/start'
  const native='/magica/api/quest/native/'
  const call=(url,x={})=>success(session.dispatch('POST',url,JSON.stringify(x)))
  assert.equal(call('/magica/api/page/ArenaTop').missionEntry64,'万圣节剧场')
  const top=call(page+'Top')
  assert.equal(top.userEventArenaMissionStageList.length,13)
  assert(top.userDeckList.some(x=>x.deckType===22))
  const event=top.eventList.find(x=>x.eventId===1006)
  call('/magica/api/userQuestAdventure/regist',{adventureId:event.startStoryId})
  const item=event.parameterMap.ATKUP_ITEM_ID
  const balance=()=>{const s=g.state();return {bp:s.userStatusList.find(x=>x.statusId==='BTP').point,
    candy:s.userItemList.find(x=>x.itemId===item)?.quantity,point:s.gameUser.eventArenaMissionPoint||0}}
  const initial=balance()
  assert(initial.candy>0)
  assert.equal(post(start,{}).body.errorCode,'offline_arena_unavailable')
  globalThis.__mgNativeQuest482=()=>true
  function begin(candy=0){
    const view=call(page+'Stage',{stageId:'1'}),stage=view.userArenaMissionStageMatch
    const req={opponentUserId:stage.opponentUserId1,stageId:'1',hpUpItemNum:0,defenseUpItemNum:0,attackUpItemNum:candy}
    const response=success(post(start,req)),q=response.userQuestBattleResultList[0],row=g.checkPreparation()
    assert(g.mission64(row)&&row.preparationOnly&&!g.arena59(row))
    assert.equal(row.replayId,q.replayId)
    assert.equal(row.stageId,1)
    assert.equal(row.opponentUserId,req.opponentUserId)
    assert.equal(row.userQuestBattleResultId,q.id)
    assert.equal(success(post(start,{...req,timeStamp:1})).userQuestBattleResultList[0].id,q.id)
    return {view,start:response,row,key:JSON.stringify({userQuestBattleResultId:q.id}),id:q.id}
  }
  const get=(key,row)=>g.questAPI(native+'get',key,row)
  const a=begin(1)
  assert.deepEqual(balance(),initial)
  await assert.rejects(get(a.key,{...a.row,stageId:2}))
  assert.throws(()=>g.exitMirror32({...a.row,replayId:'invalid'},true))
  g.exitMirror32(a.row,true)
  await g.flush()
  assert.deepEqual(balance(),initial)
  assert(!g.checkPreparation())
  const b=begin(1)
  const paid=success(await get(b.key,b.row)),pending=g.checkPreparation()
  assert.equal(paid.battleType,'ARENA_EVENT')
  assert(g.mission64(pending)&&!pending.preparationOnly)
  assert.deepEqual(success(await get(b.key,pending)),paid)
  assert.deepEqual(balance(),{bp:initial.bp-1,candy:initial.candy-1,point:0})
  assert.throws(()=>g.exitMirror32({...pending,stageId:2},true))
  g.exitMirror32(pending,true)
  await g.flush()
  assert(!g.checkPreparation())
  assert.deepEqual(balance(),{bp:initial.bp-1,candy:initial.candy-1,point:0})
  const boot=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
  const sessions=[]
  const ctx=vm.createContext({__mgQuestWK:true,cnPost(){},command(){},clearTimeout,setTimeout,iosGame:g,
    addEventListener(){},location:{hash:'#/EventArenaMissionStage/1',replace(s){this.hash=s}},
    handlers:()=>({mgTrace17:{postMessage(m){if(m.kind==='questSession')sessions.push(m)}}})})
  ctx.window=ctx
  vm.runInContext(boot.slice(boot.indexOf('  const suspect32='),boot.indexOf('  function attach()')),ctx)
  globalThis.__mgNativeQuest482=ctx.__mgNativeQuest482
  for(const win of [false,true]){
    const {id,view,start,key}=begin(),app={}
    const ui=await missionUI(view,start,g.state(),!win)
    const launch=opts=>ctx.__mgNativeQuest482('game:271,'+JSON.stringify({...ui.req,...opts}))
    ctx.location.hash='#/EventArenaMissionStage/2'
    assert(!launch())
    ctx.location.hash='#/EventArenaMissionStage/1'
    assert(!launch({replayId:'invalid'}))
    assert(launch())
    const opened=sessions.filter(x=>x.id===id)
    assert.equal(opened.length,1)
    assert(opened[0].menu62&&!opened[0].mirror60)
    const n=success(JSON.parse(await ctx.__mgBattleAPI(native+'get',key,true,{}))),ticket=g.checkPreparation()
    assert(ctx.__mgCallback48({webData:n.webData}))
    ctx.location.hash='#/QuestBackground'
    ctx.__mgQuestRoute481()
    ctx.__mgBackground47(app)
    const result={userQuestBattleResultId:id,result:win?'SUCCESSFUL':'FAILED',totalTurn:3,totalWave:n.waveList.length,
      continueNum:0,clearTime:41,killNum:win?n.waveList.reduce((v,w)=>v+w.enemyList.length,0):0,deadNum:win?0:n.playerList.length,
      finishType:'BLAST',totalDamageByLight:90000,totalDamageByTimber:0,totalDamageByFire:0,totalDamageByWater:0,
      totalDamageByVoid:0,totalDamageByDark:0,totalDamageBySkill:0,waveList:n.waveList.map(()=>({totalDamage:90000,mostDamage:30000})),
      playerList:n.playerList.map(p=>({...p,hpRemain:win?p.hp:0,mpRemain:0}))}
    const send=p=>g.questAPI(native+'result/send',JSON.stringify(result),p)
    await assert.rejects(send({...ticket,opponentUserId:'offline-am1006-other'}))
    const submit=()=>ctx.__mgBattleAPI(native+'result/send',
      JSON.stringify({param:JSON.stringify({...result,userQuestBattleResultId:''})}))
    const [first,duplicate]=await Promise.all([submit(),submit()])
    assert.equal(first,duplicate)
    const response=success(JSON.parse(first))
    assert(!g.checkPreparation())
    const body=JSON.parse(g.readResult48().body)
    assert.equal(body.userArenaBattleResultList[0].point,win?100:0)
    assert.equal(body.userArenaBattleResultList[0].arenaBattleStatus,win?'WIN':'LOSE')
    assert.equal(body.userEventArenaMissionBattleResultList[0].stageId,1)
    assert.equal(body.userArenaBattleResultList[0].userQuestBattleResultId,id)
    const got=call(page+'Result',{strUserId:ticket.opponentUserId})
    assert.equal(got.cnOfflineMissionResult.id,id)
    assert.equal(got.cnOfflineMissionResult.beforeStage.rewardDone,false)
    assert.equal(got.userEventArenaMissionStageList[0].rewardDone,win)
    assert.deepEqual(got.userEventArenaMission,response.userEventArenaMission)
    const after=balance()
    assert.equal(after.point,win?100:0)
    assert.equal(after.bp,initial.bp-(win?3:2))
    assert.equal(call(native+'result/send',result).userEventArenaMission.eventPoint,after.point)
    assert.deepEqual(balance(),after)
    ctx.location.hash='#/EventArenaMissionResult'
    ctx.__mgQuestRoute481()
    ctx.__mgEventResult50(app)
    ctx.__mgBeforeView47(app)
    assert.equal(app.questNativeResponse.userQuestBattleResultList[0].id,id)
    assert(!ctx.__mgArenaExit62(app.questNativeResponse))
    await ui.show(got,JSON.parse(JSON.stringify(app.questNativeResponse)),win)
    if(win){
      const fresh=await reopen()
      assert.deepEqual(JSON.parse(fresh.readResult48().body),body)
      await fresh.ackResult48(id)
      assert.equal((await reopen()).readResult48(),null)
    }else{
      ctx.__mgShown47(app.questNativeResponse)
      assert(ctx.__mgArenaExit62(app.questNativeResponse))
      assert(ctx.nativeQuest32('game:272'))
      await g.flush()
    }
  }
  console.log('V64 mission 1006 reservation, paid exit, BP, candy, stage progress, retry and cold result passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
