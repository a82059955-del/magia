// node tools/test_cn_ranking64.cjs <staged www/magica> [full]
// CN bridge and both ranking ledgers.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(process.argv[2]+'/'+file)
const source=read('engine.js').toString()
const ctx=vm.createContext({TextEncoder,TextDecoder,performance,console,document:{cookie:''},
  __MAGIACN_REQUIRE_TIMEOUT_WATCH__:true,mg97:{response(){},saved(){}}})
const prefix=source.slice(0,source.indexOf('async function run(){'))
const setup=vm.runInContext(`
  globalThis.window=globalThis;
  ${prefix}
  globalThis.make64=async (master,mode,original)=>{
    Date.now=()=>Date.UTC(2026,11,31,17)
    const catalog=decode(master),P=require('./profiles'),S=require('./session')
    const data=new Map(),bank=P.createStore({get:k=>data.get(k)??null,
      set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
    const profile=P.createInitial(catalog,mode,Date.now())
    const event=original?catalog.originalArenaRanking.event:catalog.localArenaRanking.periods[0]
    const forced=!original&&mode==='full'
    profile.contentClock={version:1,mode:'historical',selectedAt:Date.now(),
      anchor:require('./content-clock').parse((forced?catalog.originalArenaRanking.event:event).startAt)+3600000}
    profile.activityOverride={version:2,mirrorSelectionId:forced?'ranking:'+event.eventId:'auto',specialSelectionId:'auto'}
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
    ${source.slice(source.indexOf('    function mgAnswer17('),source.indexOf('    function event(type){',source.indexOf('    function mgAnswer17(')))}
    return {session,game:window.iosGame,reopen:async()=>{await setupGame(P,S,catalog);return window.iosGame},
      post:(path,params)=>mgAnswer17({kind:'api',path},'POST',JSON.stringify(params))}
  }
  })();make64
`,ctx)
const page='/magica/api/page/',start='/magica/api/arena/start',native='/magica/api/quest/native/'
function success(r){
  assert.equal(r.status,200,r.body?.errorCode)
  assert.notEqual(r.body?.resultCode,'error',r.body?.errorCode)
  return r.body
}
function score(id,payload,win){
  return {userQuestBattleResultId:id,result:win?'SUCCESSFUL':'FAILED',totalTurn:3,continueNum:0,
    clearTime:40,totalWave:payload.waveList.length,
    killNum:win?payload.waveList.reduce((n,w)=>n+w.enemyList.length,0):0,
    deadNum:win?0:payload.playerList.length,
    waveList:payload.waveList.map(()=>({totalDamage:90000,mostDamage:30000})),
    playerList:payload.playerList.map(p=>({...p,hpRemain:win?p.hp:0,mpRemain:0}))}
}
const lobby='#/EventArenaRankingTop',resultPage='#/EventArenaRankingResult'
const boot=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
const sent=[],events=[]
Object.assign(ctx,{__mgQuestWK:true,cnPost:x=>sent.push(x),command(){},clearTimeout,setTimeout,
  addEventListener(){},location:{hash:lobby,replace(s){this.hash=s}},
  handlers:()=>({mgTrace17:{postMessage:m=>events.push(m)}})})
vm.runInContext(boot.slice(boot.indexOf('  const suspect32='),boot.indexOf('  function attach()')),ctx)
async function run(original){
  const account=process.argv[3]||'progress'
  const {session,post,reopen,game:g}=await setup(new Uint8Array(read('master.bin')).buffer,account,original)
  const kind=(original?'ORIGINAL':'LOCAL')+'_ARENA_RANKING'
  const readTop=()=>success(session.dispatch('GET',page+'EventArenaRankingTop?value='))
  const balance=()=>{
    const s=g.state()
    return {bp:s.userStatusList.find(x=>x.statusId==='BTP').point,
      coins:s.userItemList.find(x=>x.itemId==='ARENA_COIN')?.quantity||0,
      floor:s.userArenaBattle?.freeRankArenaPoint||0}
  }
  function begin(){
    ctx.location.hash=lobby
    const match=readTop().userArenaBattleMatch,op=match.opponentUserArenaBattleInfo1
    const params={opponentUserId:op.userId,arenaBattleType:'RANKING',arenaBattleOpponentTeamType:op.arenaBattleOpponentTeamType}
    const q=success(post(start,params)).userQuestBattleResultList[0],row=g.checkPreparation()
    assert(g.rank64(row)&&g.mirror32(row)&&row.preparationOnly&&!g.arena59(row))
    assert.equal(row.recoveryKind,kind)
    assert.equal(row.eventId,original?1220:9000316)
    assert.equal(row.opponentUserId,op.userId)
    assert.equal(row.replayId,q.replayId)
    assert.equal(success(post(start,{...params,timeStamp:1})).userQuestBattleResultList[0].id,q.id)
    return {row,id:q.id,key:JSON.stringify({userQuestBattleResultId:q.id})}
  }
  const get=(key,row)=>g.questAPI(native+'get',key,row)
  const entrance=success(session.dispatch('GET',page+'ArenaTop?value=gameUser%2CuserArenaBattle'))
  assert.equal(entrance.eventArenaRanking.eventId,original?1220:9000316)
  const initial=balance(),remaining=readTop().gameUser.remainBattleCountOfRanking
  assert.equal(entrance.gameUser.remainBattleCountOfRanking,remaining)
  const a=begin()
  await assert.rejects(get(a.key,{...a.row,eventId:0}))
  assert.throws(()=>g.exitMirror32({...a.row,opponentUserId:'offline-other'},true))
  g.exitMirror32(a.row,true)
  await g.flush()
  assert(!g.checkPreparation())
  assert.deepEqual(balance(),initial)
  assert.equal(readTop().gameUser.remainBattleCountOfRanking,remaining)
  const b=begin(),paid=success(await get(b.key,b.row)),pending=g.checkPreparation()
  assert(g.rank64(pending)&&!pending.preparationOnly)
  assert.equal(pending.usedBp,original?0:1)
  assert.deepEqual(success(await get(b.key,pending)),paid)
  assert.throws(()=>g.exitMirror32(b.row,true))
  g.exitMirror32(pending,true)
  await g.flush()
  assert(!g.checkPreparation())
  assert.deepEqual(balance(),{...initial,bp:original?initial.bp:initial.bp-1})
  assert.equal(readTop().gameUser.remainBattleCountOfRanking,remaining-1)
  const again=success(session.dispatch('POST',native+'recovery/abandon',
    JSON.stringify({userQuestBattleResultId:b.id,confirm:true})))
  assert.equal(again.abandonedBattle.id,b.id)
  const app={}
  for(const win of [false,true]){
    const before=balance(),{row,id,key}=begin()
    const req={questId:id,replayId:row.replayId,questLoop:false,resultUrl:'/magica/index.html'+resultPage,
      retireUrl:'/magica/index.html'+lobby}
    const launch=opts=>ctx.__mgNativeQuest482('game:271,'+JSON.stringify({...req,...opts}))
    for(const invalid of [{questLoop:true},{replayId:'wrong'},{retireUrl:'/magica/index.html#/ArenaFreeRank'},
        {resultUrl:'/magica/index.html#/ArenaResult'}])assert(!launch(invalid))
    assert(launch()&&launch())
    const opened=events.filter(x=>x.kind==='questSession'&&x.id===id)
    assert.equal(opened.length,1)
    assert(opened[0].menu62&&!opened[0].mirror60)
    await assert.rejects(ctx.__mgBattleAPI(native+'result/send',key),/not started/)
    const reads=await Promise.all([1,2].map(()=>ctx.__mgBattleAPI(native+'get',key,true,{})))
    assert.equal(reads[0],reads[1])
    const payload=success(JSON.parse(reads[0])),active=g.checkPreparation()
    assert(g.rank64(active)&&!active.preparationOnly)
    assert.equal(active.usedBp,original?0:1)
    assert.equal(payload.webData.gameUser.remainBattleCountOfRanking,remaining-(win?3:2))
    assert(ctx.__mgCallback48({webData:payload.webData}))
    ctx.location.hash='#/QuestBackground'
    ctx.__mgQuestRoute481()
    ctx.__mgBackground47(app)
    const data=score(id,payload,win)
    const submit=()=>ctx.__mgBattleAPI(native+'result/send',
      JSON.stringify({param:JSON.stringify({...data,userQuestBattleResultId:''})}))
    const [first,duplicate]=await Promise.all([submit(),submit()])
    assert.equal(first,duplicate)
    const result=success(JSON.parse(first)),detail=result.userArenaBattleResultList[0]
    assert.equal(detail.arenaBattleStatus,win?'WIN':'LOSE')
    // A full-health third battle with all players alive has a 2.25 battle
    // bonus and the x1.5 break bonus. Match rotation can change the power.
    const power={A:120,B:120,C:120,D:115,E:110,F:100,G:100,H:100,I:100}[detail.arenaBattleOpponentTeamType]
    const expected=win?Math.floor(1000*power*225*150/1000000):300
    assert.equal(detail.point,original?expected:(win?100:0))
    assert.deepEqual(balance(),{bp:before.bp-(original?0:1),floor:before.floor,
      coins:before.coins+(original?result.eventArenaRanking[win?'winArenaItemCount':'loseArenaItemCount']:0)})
    assert(!g.checkPreparation())
    const saved=g.readResult48()
    assert.equal(saved.id,id)
    assert.equal(saved.kind,kind)
    const restored=JSON.parse(saved.body)
    assert.equal(restored.userProfile.userId,row.opponentUserId)
    const readReceipt=()=>success(session.dispatch('POST',page+'EventArenaRankingResult',JSON.stringify({strUserId:row.opponentUserId})))
    const pageData=readReceipt()
    assert.equal(pageData.cnCanRematch64,true)
    assert.equal(pageData.userQuestBattleResultList[0].id,id)
    assert.equal(pageData.userProfile.userId,row.opponentUserId)
    ctx.location.hash=resultPage
    ctx.__mgQuestRoute481()
    ctx.__mgEventResult50(app)
    ctx.__mgBeforeView47(app)
    assert.equal(app.questNativeResponse.userArenaBattleResultList[0].arenaBattleStatus,detail.arenaBattleStatus)
    assert(!ctx.__mgArenaExit62(app.questNativeResponse))
    if(win){
      vm.runInContext('Date.now=()=>Date.UTC(2027,1,15)',ctx)
      const late=readReceipt()
      assert.equal(late.cnCanRematch64,!original&&account==='full')
      assert.equal(late.userArenaBattleResultList[0].point,detail.point)
      const reloaded=await reopen()
      assert.equal(reloaded.readResult48().id,id)
    }
    ctx.__mgShown47(app.questNativeResponse)
    assert(ctx.__mgArenaExit62(app.questNativeResponse))
    assert(!ctx.__mgArenaExit62({userQuestBattleResultList:[{id:'stale'}]}))
    assert(ctx.nativeQuest32('game:272'))
    await ctx.iosGame.flush()
    assert(!ctx.iosGame.readResult48())
    delete app.questNativeResponse
  }
  console.log('PASS',kind,account,'cancel, debit/abandon, win, loss, duplicate get/send, cold receipt and native bridge')
}
run(true).then(()=>run(false)).catch(error=>{console.error(error.stack);process.exitCode=1})
