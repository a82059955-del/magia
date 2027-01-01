// node tools/test_cn_arena59.cjs <staged www/magica> [full]
// Real catalog, account codec, Mirrors matchmaking, BP and settlement.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(process.argv[2]+'/'+file)
const source=read('engine.js').toString()
const ctx=vm.createContext({TextEncoder,TextDecoder,performance,console,document:{cookie:''},
  __MAGIACN_REQUIRE_TIMEOUT_WATCH__:true,mg97:{response(){},saved(){}}})
const prefix=source.slice(0,source.indexOf('async function run(){'))
const setup=vm.runInContext(`
  globalThis.window=globalThis
  Date.now=()=>Date.UTC(2026,11,31,17);
  ${prefix}
  globalThis.make59=async (master,mode)=>{
    const catalog=decode(master),P=require('./profiles'),S=require('./session')
    const data=new Map(),bank=P.createStore({get:k=>data.get(k)??null,
      set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
    // One defeat leaves this account one point short of the next layer.
    const profile=P.createInitial(catalog,mode,Date.now()),s=profile.state
    const rank=require('./arena-progress').project(s,catalog,Date.now())
    rank.freeRankArenaPoint=rank.currentFreeRankClass.requiredPoint-4
    s.userArenaBattle=rank
    s.gameUser.freeRankArenaPoint=rank.freeRankArenaPoint
    bank.save('progress',profile,0)
    bank.select('progress')
    let slot=JSON.stringify({format:1,at:Date.now(),records:[...data]})
    // Both Web46 and Web48 now enter through the selected iOS slot.
    window.__mgIO33=async(op,key,v)=>op==='write'?(slot=v):slot
    const session=await setupGame(P,S,catalog)
    const root=window,options={session},stats={api:0}
    ${source.slice(source.indexOf('    function mgAnswer17('),source.indexOf('    function event(type){',source.indexOf('    function mgAnswer17(')))}
    return {session,game:window.iosGame,reopen:async()=>{await setupGame(P,S,catalog);return window.iosGame},
      post:(path,params)=>mgAnswer17({kind:'api',path},'POST',JSON.stringify(params))}
  }
  })();make59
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
async function run(){
  const {game:g,session,post,reopen}=await setup(new Uint8Array(read('master.bin')).buffer,process.argv[3]||'progress')
  const dictionary=read('js/libs/jquery-3.7.1.min.js').toString()
  if(dictionary.includes('window.mgBattleText61=')){
    const start=dictionary.indexOf('(function(){\n    var cn = ')
    const end=dictionary.indexOf('/* cn-title-fit-',start)
    assert(start>=0&&end>start)
    vm.runInContext(dictionary.slice(start,end),ctx)
    assert.equal(typeof ctx.mgBattleText61,'function')
  }
  const gems=()=>g.state().userItemList.find(x=>x.itemId==='PRESENTED_MONEY')?.quantity||0
  const beforeGems=gems()
  function balance(){
    const s=g.state()
    return {bp:s.userStatusList.find(x=>x.statusId==='BTP').point,ap:s.userStatusList.find(x=>x.statusId==='ACP').point,
      coins:s.userItemList.find(x=>x.itemId==='ARENA_COIN')?.quantity||0,points:s.userArenaBattle?.freeRankArenaPoint||0}
  }
  const pageGet=name=>success(session.dispatch('GET',page+name+'?value='))
  function begin(practice=false){
    const match=pageGet(practice?'ArenaSimulate':'ArenaFreeRank').userArenaBattleMatch
    const opponent=practice?match.opponentUserArenaBattleInfoList[0]:match.opponentUserArenaBattleInfo1
    const params={opponentUserId:match.opponentUserIdList[0],arenaBattleType:match.arenaBattleType,
      arenaBattleOpponentTeamType:opponent.arenaBattleOpponentTeamType}
    const q=success(post(start,params)).userQuestBattleResultList[0],row=g.checkPreparation()
    assert(g.arena59(row)&&row.preparationOnly)
    assert.equal(q.id,row.userQuestBattleResultId)
    assert.equal(q.replayId,row.replayId)
    assert.equal(row.opponentUserId,params.opponentUserId)
    assert.equal(row.arenaBattleType,params.arenaBattleType)
    return {row,params,id:q.id,key:JSON.stringify({userQuestBattleResultId:q.id})}
  }
  const get=(key,row)=>g.questAPI(native+'get',key,row)
  const send=(params,row)=>g.questAPI(native+'result/send',JSON.stringify(params),row)
  const initial=balance()
  assert.equal(post(start,{arenaBattleType:'FREE_RANK'}).body.errorCode,'offline_arena_unavailable')
  // Run the shipping 271/272 bridge, substituting only the WK transport.
  const sent=[],events=[]
  Object.assign(ctx,{__mgQuestWK:true,cnPost:x=>sent.push(x),command(){},clearTimeout,setTimeout,
    addEventListener(){},location:{hash:'#/ArenaFreeRank',replace(s){this.hash=s}},
    handlers:()=>({mgTrace17:{postMessage:m=>events.push(m)}})})
  const boot=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
  vm.runInContext(boot.slice(boot.indexOf('  const suspect32='),boot.indexOf('  function attach()')),ctx)
  for(const type of ['RANKING','CODE_MATCH','EVENT',null])
    assert.equal(post(start,{arenaBattleType:type}).body.errorCode,'offline_arena_unavailable')
  assert.equal(post('/magica/api/event/arenaMission/start?x=1',{arenaBattleType:'FREE_RANK'}).body.errorCode,'offline_arena_unavailable')
  const a=begin()
  assert.equal(success(post(start,{...a.params,timeStamp:42})).userQuestBattleResultList[0].id,a.id)
  assert.deepEqual(balance(),initial)
  await assert.rejects(get(a.key,{...a.row,replayId:'P111111111'}))
  assert.throws(()=>g.exitMirror32({...a.row,opponentUserId:'offline-another'},true))
  await assert.rejects(send(JSON.parse(a.key),a.row))
  const original=g.questAPI,notify=g.notice
  g.questAPI=async()=>{throw Error('test load failure')}
  let notices=0
  g.notice=()=>notices++
  assert(ctx.__mgNativeQuest482('game:271,'+JSON.stringify({questId:a.id,replayId:a.row.replayId,
    questLoop:false,resultUrl:'/magica/index.html#/ArenaResult',retireUrl:'/magica/index.html#/ArenaFreeRank'})))
  await assert.rejects(ctx.__mgBattleAPI(native+'get','{}'),/foreign arena/)
  assert.equal(notices,0)
  await assert.rejects(ctx.__mgBattleAPI(native+'get',a.key),/test load failure/)
  assert.equal(notices,1)
  assert.equal(sent.at(-1),'game:272')
  assert.equal(ctx.location.hash,'#/MyPage')
  g.questAPI=original
  g.notice=notify
  g.exitMirror32(a.row,true)
  await g.flush()
  assert.deepEqual(balance(),initial)
  assert(!g.checkPreparation())
  const b=begin()
  assert.notEqual(a.id,b.id)
  await assert.rejects(get(a.key,a.row))
  const paid=success(await get(b.key,b.row)),pending=g.checkPreparation()
  assert.equal(pending.usedBp,1)
  assert.equal(success(await get(b.key,pending)).webData.userQuestBattleResultList[0].id,b.id)
  assert.equal(paid.battleType,'ARENA')
  assert.throws(()=>g.exitMirror32(b.row,true))
  g.exitMirror32(pending,true)
  await g.flush()
  assert(!g.checkPreparation())
  assert.deepEqual(balance(),{...initial,bp:initial.bp-1})
  for(const practice of [true,false])for(const win of [false,true]){
    const lobby=practice?'#/ArenaSimulate':'#/ArenaFreeRank',app={}
    ctx.location.hash=lobby
    const before=balance(),{row,id,key}=begin(practice)
    const req={questId:id,replayId:row.replayId,questLoop:false,resultUrl:'/magica/index.html#/ArenaResult',
      retireUrl:'/magica/index.html'+lobby}
    const launch=opts=>ctx.__mgNativeQuest482('game:271,'+JSON.stringify({...req,...opts}))
    const count=sent.length
    assert(!ctx.__mgResumeQuest32(id))
    for(const invalid of [{questLoop:true},{replayId:'wrong'},{retireUrl:'/magica/index.html#/MyPage'},
        {resultUrl:'/magica/index.html#/QuestResult'}])assert(!launch(invalid))
    assert.equal(sent.length,count)
    assert(launch()&&launch())
    assert.equal(sent.length,count+1)
    assert.equal(sent.at(-1),'game:271,'+JSON.stringify(req))
    await assert.rejects(ctx.__mgBattleAPI(native+'result/send',key),/not started/)
    const reads=await Promise.all([1,2].map(()=>ctx.__mgBattleAPI(native+'get',key,true,{})))
    assert.equal(reads[0],reads[1])
    const payload=success(JSON.parse(reads[0])),active=g.checkPreparation()
    assert(g.arena59(active)&&!active.preparationOnly)
    if(ctx.mgBattleText61){
      for(const player of payload.playerList){
        assert.doesNotMatch(player.name,/[ぁ-ゖァ-ヶ]/)
        assert.doesNotMatch(player.endMessage,/[ぁ-ゖァ-ヶ]/)
      }
    }
    assert.deepEqual(balance(),{...before,bp:before.bp-1})
    assert(!ctx.__mgCallback48({webData:{userQuestBattleResultList:[{id}]}}))
    assert(ctx.__mgCallback48({webData:payload.webData}))
    ctx.location.hash='#/QuestBackground'
    ctx.__mgQuestRoute481()
    ctx.__mgBackground47(app)
    const data=score(id,payload,win)
    const submit=opts=>ctx.__mgBattleAPI(native+'result/send',
      JSON.stringify({param:JSON.stringify({...data,userQuestBattleResultId:'',...opts})}))
    await assert.rejects(submit({userQuestBattleResultId:a.id}),/foreign/)
    await assert.rejects(submit({playerList:[]}),/unbound/)
    const [first,duplicate]=await Promise.all([submit(),submit()])
    assert.equal(first,duplicate)
    const result=success(JSON.parse(first)),detail=result.userArenaBattleResultList[0]
    assert.equal(detail.arenaBattleStatus,win?'WIN':'LOSE')
    assert.equal(result.oldArenaBattle.freeRankArenaPoint,before.points)
    const after=balance()
    assert.deepEqual(after,{bp:before.bp-(practice?0:1),ap:before.ap,coins:before.coins+(practice?0:win?3:1),
      points:before.points+(practice?0:detail.point)})
    assert(!g.checkPreparation())
    assert.equal(g.readResult48().id,id)
    const retry=success(session.dispatch('POST',native+'result/send',JSON.stringify(data)))
    assert.equal(retry.userArenaBattleResultList[0].userQuestBattleResultId,id)
    const conflict=session.dispatch('POST',native+'result/send',JSON.stringify({...data,totalTurn:8}))
    assert.notEqual(conflict.body.resultCode,'success')
    assert.deepEqual(balance(),after)
    assert.equal(pageGet('ArenaResult').userProfile.userId,row.opponentUserId)
    const saved=g.readResult48()
    assert.equal(saved.kind,'ARENA')
    const restored=JSON.parse(saved.body)
    assert.equal(restored.oldArenaBattle.currentFreeRankClassType,result.oldArenaBattle.currentFreeRankClassType)
    assert(restored.oldArenaBattle.currentFreeRankClass)
    assert.equal(restored.userArenaBattleResultList[0].replayId,row.replayId)
    if(practice&&!win){
      const exit=events.find(x=>x.kind==='questExitCheck481'&&x.id===id)
      assert(exit)
      assert(!await ctx.__mgRetired481(id,exit.epoch-1))
      ctx.location.hash=lobby
      ctx.__mgQuestRoute481()
      assert(await ctx.__mgRetired481(id,exit.epoch))
      assert(!await ctx.__mgRetired481(id,exit.epoch))
      assert.equal(sent.length,count+1)
      assert(!g.readResult48())
      continue
    }
    ctx.location.hash='#/ArenaResult'
    ctx.__mgQuestRoute481()
    ctx.__mgEventResult50(app)
    ctx.__mgBeforeView47(app)
    assert.equal(app.questNativeResponse.userArenaBattleResultList[0].arenaBattleStatus,detail.arenaBattleStatus)
    assert.equal(ctx.__mgArenaExit62(app.questNativeResponse),false)
    if(practice||!win){
      ctx.__mgShown47(app.questNativeResponse)
      assert.equal(ctx.__mgArenaExit62(app.questNativeResponse),true)
      assert.equal(ctx.__mgArenaExit62({userQuestBattleResultList:[{id:'wrong'}]}),false)
      if(g.saveReplay60){
        await assert.rejects(ctx.__mgSaveReplay60({...app.questNativeResponse,userArenaBattleResultList:[]}))
        const replayId=row.replayId,bytes=Buffer.from(id).toString('base64')
        let pops=0,writes=0,state='done',reply=reads[0],opens=0
        const mock=async m=>{
          if(m.key==='22')return 1
          assert.equal(m.key,'60')
          assert.equal(m.id,id)
          switch(m.op){
            case 'save': ++writes;assert.equal(m.outcome,detail.arenaBattleStatus);return bytes
            case 'open': ++opens;assert.equal(m.data,bytes);assert.equal(m.outcome,detail.arenaBattleStatus);return reply
            case 'popped':
              assert.equal(sent.at(-1),'game:272')
              assert.equal(events.filter(x=>x.kind==='questSession').at(-1).replay60,true)
              return ++pops%2===0
            case 'cancel': return 1
            case 'state':
              assert.equal(await ctx.__mgBattleAPI(native+'get',key,true,{}),reads[0])
              if(state==='write'||state==='foreign'){
                await assert.rejects(ctx.__mgBattleAPI(native+(state==='write'?'result/send':'get'),'{}'),/read-only/)
                return 'done'
              }
              return state
            default: assert.fail(m.op)
          }
        }
        ctx.handlers=()=>({mgTrace17:{postMessage:m=>events.push(m)},magiaPacks:{postMessage:mock}})
        const saves=await Promise.all([1,2].map(()=>ctx.__mgSaveReplay60(app.questNativeResponse)))
        assert.equal(saves[0].resultCode,'success')
        assert.equal(writes,1)
        assert.equal(saves[0].expiresAt,saves[1].expiresAt)
        assert.equal((await g.loadReplay60(replayId)).replayData,bytes)
        assert(ctx.nativeQuest32('game:272'))
        const sentOnce=sent.length
        assert(ctx.nativeQuest32('game:272'))
        assert.equal(sent.length,sentOnce)
        assert.equal(ctx.__mgArenaExit62(app.questNativeResponse),false)
        await g.flush()
        assert(!g.readResult48())
        ctx.location.hash='#/ArenaHistory/replay'
        ctx.__mgQuestRoute481()
        const current=sent.length,load=g.loadReplay60
        const play=()=>ctx.__mgPlayReplay60(replayId)
        await assert.rejects(ctx.__mgSaveReplay60(app.questNativeResponse))
        g.loadReplay60=async key=>({...await load(key),replayVersion:'older'})
        await assert.rejects(play(),/版本/)
        assert.equal(opens,0)
        g.loadReplay60=load
        reply='{}'
        await assert.rejects(play(),/不完整/)
        assert.equal(sent.length,current)
        reply=reads[0]
        let fallthrough=0
        g.questAPI=()=>{++fallthrough;throw Error('live quest touched')}
        for(state of ['done','cancel','diverged','write','foreign']){
          const beforePlay=sent.length
          const viewing=play()
          await assert.rejects(play(),/请先结束/)
          if(['done','cancel'].includes(state))await viewing
          else await assert.rejects(viewing,/不一致/)
          assert.equal(sent.length,beforePlay+2)
          assert.equal(JSON.parse(sent[beforePlay].slice('game:271,'.length)).replayId,replayId)
          assert.equal(sent.at(-1),'game:272')
          assert.equal(events.filter(x=>x.kind==='questSession').at(-1).id,'')
          assert.deepEqual(balance(),after)
          assert(!g.checkPreparation()&&!g.readResult48())
        }
        g.questAPI=original
        assert.equal(fallthrough,0)
        assert.equal(pops,10)
        console.log('V60 native bridge fixture',practice?'SIMULATE':'FREE_RANK',detail.arenaBattleStatus)
        continue
      }
      assert(ctx.nativeQuest32('game:272'))
      await g.flush()
      assert(!g.readResult48())
      assert.equal(sent.at(-1),'game:272')
    }
  }
  const promoted=JSON.parse(g.readResult48().body)
  assert.equal(promoted.oldArenaBattle.currentFreeRankClassType,'FREE_RANK_1')
  assert.equal(promoted.userArenaBattle.currentFreeRankClassType,'FREE_RANK_2')
  assert.equal(gems(),beforeGems+25)
  const recovered=await reopen()
  assert.equal(recovered.readResult48().id,g.readResult48().id)
  const app={isScrolled:()=>false,PopupClass:class{
    constructor(options){app.g_popup_instance=this;this.options=options}
    remove(){app.g_popup_instance=null}
  }}
  const cold=vm.createContext({iosGame:recovered,require:()=>app,location:{hash:'#/MyPage'},
    document:{getElementById:()=>true},cnPost:()=>assert.fail('unexpected native pop'),__mgQuestWK:true,
    addEventListener(){},setTimeout,clearTimeout})
  cold.window=cold
  vm.runInContext(boot.slice(boot.indexOf('  let battle=null'),boot.indexOf('  function attach()')),cold)
  assert(cold.__mgOfferResult48())
  app.g_popup_instance.options.decideBtnEvent()
  assert.equal(cold.location.hash,'#/ArenaResult')
  cold.__mgQuestRoute481()
  cold.__mgEventResult50(app)
  cold.__mgBeforeView47(app)
  assert.equal(app.questNativeResponse.userArenaBattleResultList[0].replayId,promoted.userArenaBattleResultList[0].replayId)
  cold.__mgShown47(app.questNativeResponse)
  assert.equal(cold.__mgArenaExit62(app.questNativeResponse),true)
  assert(cold.nativeQuest32('game:272'))
  await recovered.flush()
  assert(!(await reopen()).readResult48())
  console.log('V59 Mirrors matchmaking, BP, cancellation, abandonment, WIN/LOSE, promotion, duplicate and cold receipt passed')
}
run().catch(e=>{console.error(e.stack);process.exitCode=1})
