// node tools/test_cn_replay_store60.cjs <staged www/magica> [full]
// Actual CN engine and catalog. Only the storage device, clock and the
// opaque recorder bytes are fixtures. No live game saves or native playback.
'use strict'
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=path=>fs.readFileSync(process.argv[2]+'/'+path)
let source=read('engine.js').toString()
if(!source.includes('async function saveReplay60(')){
  // Accept a clean V59 input without altering that staging directory.
  source=require('node:child_process').execFileSync('python3',['-B','-c',
    'import sys; from cn_replay60 import patch_replay60; sys.stdout.write(patch_replay60(sys.stdin.read()))'],
    {cwd:__dirname,input:source,maxBuffer:64*1024*1024,encoding:'utf8'})
}
const ctx=vm.createContext({TextEncoder,TextDecoder,console,performance,
  now:Date.UTC(2026,11,31,17),__MAGIACN_REQUIRE_TIMEOUT_WATCH__:true,
  mg97:{saved(){},failed(){},response(){}},webkit:{messageHandlers:{}},
  document:{cookie:'',getElementById(){},createElement:()=>({style:{}})},setTimeout(){}})
const api=vm.runInContext(`
  globalThis.window=globalThis; Date.now=()=>now;
  ${source.slice(0,source.indexOf('async function run(){'))}
  return {P:require('./profiles'),decode,
    start:async(c,io)=>{
      connectStorage=async()=>io
      const session=await setupGame(require('./profiles'),require('./session'),c)
      bindSession33(session)
      return {game:window.iosGame,session}
    }}
  })()`,ctx)
const bytes=v=>Buffer.byteLength(JSON.stringify(v))
function ok(r){
  assert.equal(r.status,200,r.body?.errorCode)
  assert.notEqual(r.body.resultCode,'error',r.body.errorCode)
  return r.body
}
const native='/magica/api/quest/native/',save=native+'save/replay'
const list='/magica/api/arena/getSaveReplayList'
const fail=code=>e=>e.code===code
function device(initial){
  const d={raw:initial,writes:0}
  d.io=async(op,key,v)=>{
    if(key==='profiles'&&op==='read')return ''
    assert.equal(key,'auto')
    if(op==='read')return d.raw
    assert.equal(op,'write')
    d.writes++
    if(d.before){
      const hook=d.before
      d.before=null
      await hook()
    }
    if(d.drop){d.drop=false;return}
    d.raw=v
  }
  d.hold=()=>{
    let begin,finish
    const entered=new Promise(resolve=>begin=resolve)
    d.before=()=>new Promise(resolve=>{finish=resolve;begin()}).then(failed=>{
      if(failed)throw Error('write failure')
    })
    return {entered,release:failed=>finish(failed)}
  }
  return d
}
async function match({game,session},practice,win){
  const lobby=practice?'ArenaSimulate':'ArenaFreeRank'
  const m=ok(session.dispatch('GET','/magica/api/page/'+lobby+'?value=')).userArenaBattleMatch
  const other=practice?m.opponentUserArenaBattleInfoList[0]:m.opponentUserArenaBattleInfo1
  const start=ok(session.dispatch('POST','/magica/api/arena/start',JSON.stringify({
    opponentUserId:m.opponentUserIdList[0],arenaBattleType:m.arenaBattleType,
    arenaBattleOpponentTeamType:other.arenaBattleOpponentTeamType})))
  const {id,replayId}=start.userQuestBattleResultList[0]
  const record={userQuestBattleResultId:id,replayId,replayVersion:'1.0.0',
    replayData:Buffer.from('test payload '+replayId).toString('base64')}
  const get=ok(await game.questAPI(native+'get',JSON.stringify({userQuestBattleResultId:id}),game.checkPreparation()))
  const score={userQuestBattleResultId:id,result:win?'SUCCESSFUL':'FAILED',totalTurn:3,continueNum:0,
    clearTime:40,totalWave:get.waveList.length,killNum:win?get.waveList.reduce((n,w)=>n+w.enemyList.length,0):0,
    deadNum:win?0:get.playerList.length,waveList:get.waveList.map(()=>({totalDamage:90000,mostDamage:30000})),
    playerList:get.playerList.map(p=>({...p,hpRemain:win?p.hp:0,mpRemain:0}))}
  const result=ok(await game.questAPI(native+'result/send',JSON.stringify(score),game.checkPreparation()))
  const r=result.userArenaBattleResultList[0]
  assert.equal(r.arenaBattleStatus,win?'WIN':'LOSE')
  assert.equal(r.arenaBattleType,practice?'SIMULATE':'FREE_RANK')
  assert.equal(r.opponentUserId,m.opponentUserIdList[0])
  await game.ackResult48(id)
  console.log(lobby,'UTF-8 bytes',JSON.stringify({start:bytes(start),get:bytes(get),
    getWithoutWebData:bytes({...get,webData:undefined}),score:bytes(score),result:bytes(result)}))
  return {...record,userId:r.userId,opponentUserId:r.opponentUserId,
    arenaBattleType:r.arenaBattleType,arenaBattleStatus:r.arenaBattleStatus}
}
async function run(){
  const c=api.decode(new Uint8Array(read('master.bin')).buffer),data=new Map()
  const bank=api.P.createStore({get:k=>data.get(k)??null,set(k,v){data.set(k,v);return true},
    list:()=>JSON.stringify([...data.keys()])})
  bank.save('progress',api.P.createInitial(c,process.argv[3]||'progress',ctx.now),0)
  bank.select('progress')
  const disk=device(JSON.stringify({format:1,records:[...data]}))
  const initial=await api.start(c,disk.io),g=initial.game
  const first=await match(initial,false,true),second=await match(initial,true,false)
  const other=device(disk.raw)
  const rows=()=>ok(initial.session.dispatch('POST',list,'null')).savedResultList
  const progress=d=>JSON.parse(d.raw).records.filter(([k])=>!k.startsWith('off3_replay_'))
  const library=d=>JSON.parse(d.raw).records.find(([k])=>k.startsWith('off3_replay_'))?.[1]
  assert.equal(rows().length,0)
  await assert.rejects(g.saveReplay60({...first,replayData:'not base64'}),fail('invalid_native_replay'))
  await assert.rejects(g.saveReplay60({...first,replayData:'A'.repeat(512*1024)}),fail('replay_too_large'))
  // The whole serialized per-slot library, including metadata, is bounded.
  await assert.rejects(g.saveReplay60({...first,replayData:'A'.repeat(512*1024-4)}),fail('bridge_size_limit'))
  await assert.rejects(g.saveReplay60({...first,replayId:second.replayId}),fail('unknown_completed_arena_replay'))
  assert.equal(disk.raw,other.raw)
  disk.drop=true
  await assert.rejects(g.saveReplay60(first),fail('replay_write_failed'))
  assert.equal(library(disk),undefined)
  const failed=disk.hold(),attempt=g.saveReplay60(first)
  await failed.entered
  assert.equal(rows().length,0)
  const cursor=g.saveReading({step:1})
  failed.release(true)
  await assert.rejects(attempt,fail('replay_write_failed'))
  await cursor
  assert.equal(JSON.parse(disk.raw).reading.step,1)
  assert.equal(library(disk),undefined)
  await assert.rejects(g.loadReplay60(first.replayId),fail('missing_or_expired_native_replay'))
  // Recorder-supplied identities must never override the original result.
  const good=disk.hold(),copy={...first,arenaBattleStatus:'LOSE',userId:'foreign'},write=g.saveReplay60(copy)
  copy.replayData=second.replayData
  await good.entered
  const cursor2=g.saveReading({step:2}),parallel=g.saveReplay60(second)
  const readBack=g.loadReplay60(second.replayId)
  assert.equal(rows().length,0)
  good.release(false)
  for(const result of await Promise.all([write,parallel])){
    assert.equal(result.resultCode,'success')
    assert.equal(result.expiresAt,ctx.now+30*86400000)
  }
  await cursor2
  assert.equal((await readBack).replayData,second.replayData)
  assert.equal(JSON.parse(disk.raw).reading.step,2)
  assert.equal(rows().length,2)
  assert.equal(JSON.parse(library(disk)).revision,2)
  assert.deepEqual(progress(disk),progress(other))
  const count=disk.writes
  await Promise.all([g.saveReplay60(first),g.saveReplay60(first)])
  await assert.rejects(g.saveReplay60({...first,replayData:second.replayData}),fail('conflicting_native_replay'))
  assert.equal(disk.writes,count)
  // A separate device/slot may have the same progress, owner and battle IDs.
  const isolated=await api.start(c,other.io)
  await assert.rejects(g.saveReplay60(first),fail('replay_slot_changed'))
  await assert.rejects(isolated.game.loadReplay60(first.replayId),fail('missing_or_expired_native_replay'))
  ok(JSON.parse(await ctx.__mgSlotAPI33('POST',save,JSON.stringify(second))))
  assert.equal(JSON.parse(library(other)).entries.length,1)
  assert.equal(JSON.parse(library(disk)).entries.length,2)
  const changed=JSON.parse(disk.raw),pair=changed.records.find(([k])=>k.startsWith('off3_replay_'))
  const lib=JSON.parse(pair[1])
  lib.entries[0].result.userQuestBattleResultId=second.userQuestBattleResultId
  lib.entries[1].result.opponentUserId='offline-other'
  pair[1]=JSON.stringify(lib)
  const edited=await api.start(c,device(JSON.stringify(changed)).io)
  for(const rec of [first,second])
    await assert.rejects(edited.game.loadReplay60(rec.replayId),fail('replay_identity_mismatch'))
  const cold=await api.start(c,disk.io)
  for(const record of [first,second]){
    const data=await cold.game.loadReplay60(record.replayId)
    assert(data.createdAt)
    for(const key of Object.keys(record))assert.equal(data[key],record[key])
  }
  ctx.now+=30*86400000-1
  assert.equal((await cold.game.saveReplay60(first)).expiresAt,ctx.now+1)
  ctx.now++
  await assert.rejects(cold.game.loadReplay60(first.replayId),fail('missing_or_expired_native_replay'))
  await assert.rejects(cold.game.saveReplay60(first),fail('native_replay_expired'))
  assert.equal(ok(cold.session.dispatch('POST',list,'null')).savedResultList.length,0)
  assert.equal(disk.writes,count)
  assert.deepEqual(progress(disk),progress(other))
  console.log('V60 Mirrors storage passed: independent writes, readback, retry, limits, conflicts, slot isolation, reopen, expiry')
}
run().catch(e=>{console.error(e.stack);process.exitCode=1})
