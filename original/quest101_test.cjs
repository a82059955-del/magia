// Against the actual master.bin, Android offline engine and iOS save queue.
const fs=require('fs'),assert=require('assert/strict'),dir=process.argv[2]
const read=n=>fs.readFileSync(dir+'/'+n)
const engine=read('engine.js').toString().split('async function run(){')[0]
const api=Function('return '+engine+'return {setupGame,decode,UI:require("./player-input-ui"),G:require("./growth"),P:require("./profiles"),S:require("./session")}})()')()
const data={},events=[]
let fail=false
global.window={webkit:{messageHandlers:{magiaSaves:{async postMessage({op,slot,value}){
 if(op==='read')return data[slot]||''
 if(fail&&slot==='auto'){fail=false;throw Error('disk full')}
 data[slot]=value;return true
}}}},mg97:{response(){},failed(){events.push(false)},saved(){events.push(true)}}}
global.document={getElementById(){},createElement(){return {style:{},remove(){}}}}
async function test(){
 const b=read('master.bin'),cat=api.decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
 const start=()=>api.setupGame(api.P,api.S,cat)
 let session=await start()
 const get=name=>session.dispatch('GET','/magica/api/page/'+name,{value:[]})
 const post=(route,p)=>session.dispatch('POST','/magica/api/'+route,JSON.stringify(p))
 const state=()=>window.iosGame.state()
 const reload=async()=>{await window.iosGame.flush();session=await start()}
 assert.equal(get('MyPage').status,200)
 const battle=1011011
 const snapshot=()=>JSON.stringify([state().userStatusList.find(x=>x.statusId==='ACP').point,state().userQuestBattleList.find(x=>x.questBattleId===battle),state().userQuestBattleResultList,state().userItemList])
 const before=snapshot()
 const reserve=()=>{
   const r=post('quest/start',{questBattleId:battle,deckType:11})
   assert.equal(r.status,200)
   return r.body.userQuestBattleResultList[0].id
 }
 const id=reserve()
 const check=()=>window.iosGame.checkPreparation()
 assert.equal(check().userQuestBattleResultId,id)
 assert.equal(check().preparationOnly,true)
 assert.equal(snapshot(),before)
 await reload()
 assert.equal(check().userQuestBattleResultId,id)
 assert.throws(()=>window.iosGame.cancelPreparation('wrong'))
 assert.equal(check().userQuestBattleResultId,id)
 await window.iosGame.flush()
 fail=true
 window.iosGame.cancelPreparation(id)
 await assert.rejects(window.iosGame.flush())
 assert.equal(events.at(-1),false)
 await reload()
 assert.equal(check(),null)
 assert.equal(snapshot(),before)
 const cancel=()=>post('quest/native/recovery/cancel',{userQuestBattleResultId:id})
 assert.equal(cancel().status,200)
 const next=reserve()
 assert.notEqual(next,id)
 assert.equal(cancel().status,200)
 assert.equal(check().userQuestBattleResultId,next)
 assert.throws(()=>window.iosGame.cancelPreparation(id))
 const ap=()=>state().userStatusList.find(x=>x.statusId==='ACP').point
 const initial=ap(),cost=check().usedAp
 const enter=()=>post('quest/native/get',{userQuestBattleResultId:next})
 assert.equal(enter().status,200)
 assert.equal(ap(),initial-cost)
 assert.equal(enter().status,200)
 assert.equal(ap(),initial-cost)
 assert.equal(window.iosGame.canCancelPreparation(check()),false)
 assert.throws(()=>window.iosGame.cancelPreparation(next))
 await reload()
 assert.equal(ap(),initial-cost)
 console.log('PASS 1011011 reserve, cold start, disk retry, duplicate and stale cancel, single AP debit and paid protection')
}
test().catch(e=>{console.error(e);process.exitCode=1})
