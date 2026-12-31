// node tools/test_cn_quest57.cjs <staged www/magica>
// Exercise the actual staged engine with a fresh full roster and RAM-only slot I/O.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict')
const read=file=>fs.readFileSync(process.argv[2]+'/'+file,'utf8')
const checksum=x=>require('node:crypto').createHash('sha256').update(JSON.stringify(x)).digest('hex')
const engine=read('engine.js')
function cut(s,a,b){
  const start=s.indexOf(a),end=s.indexOf(b,start)
  assert(start>=0&&end>start,a)
  return s.slice(start,end)
}

function merge(){
  const sandbox=vm.createContext({})
  sandbox.self=sandbox
  for(const file of ['underscore-min.js','backbone-min.js'])
    vm.runInContext(read('js/libs/'+file),sandbox)
  const merge=cut(read('js/_common/backboneCommon.js'),'function questLookup57','a.refreshStorage=')
  // Use the same realm for the arrays passed through instanceof Array.
  const result=vm.runInContext(`
    (function(a,q,x){
      ${merge}
      const key='userQuestBattleList'
      const initial=Array.from({length:10000},(_,i)=>({questBattleId:i+1,cleared:false}))
      const list=a.storage[key]=new x.Collection(initial)
      const first=list.at(0)
      let calls=0
      const find=list.findWhere.bind(list)
      list.findWhere=query=>{calls++;return find(query)}
      const updates=initial.map(row=>({...row,cleared:true})).reverse()
      updates.push({questBattleId:11000,maxDamage:5},{questBattleId:11000,maxDamage:10})
      a.responseSetStorage({[key]:updates})
      if(first!==list.at(0)||!first.get('cleared')||list.length!==10001||
         list.at(10000).get('maxDamage')!==10)throw Error('invalid warm merge')
      const fast=calls
      a.responseSetStorage({[key]:[{questBattleId:1,clearCount:3}]})
      return [fast,calls,first.get('clearCount')]
    })({storage:{},hasModel:()=>true},_,Backbone)
  `,sandbox)
  assert.deepEqual([...result],[0,1,3])
}

async function run(){
  merge()
  const sandbox=vm.createContext({console,TextDecoder,TextEncoder,performance,
    document:{cookie:'mgSupport_progress=solo'},mg97:{response(){},saved(){}},
    __MAGIACN_REQUIRE_TIMEOUT_WATCH__:true})
  const init=engine.slice(0,engine.indexOf('async function run(){'))
  const make=vm.runInContext(`
    globalThis.window=globalThis
    Date.now=()=>Date.UTC(2026,11,31,17)
    Math.random=()=>0.42682;
    ${init}
    globalThis.setup57=async master=>{
      const catalog=decode(master),P=require('./profiles'),S=require('./session')
      const data=new Map(), store=P.createStore({get:k=>data.get(k)??null,
        set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
      store.save('progress',P.createInitial(catalog,'full',Date.now()),0)
      store.select('progress')
      let slot=JSON.stringify({format:1,at:Date.now(),records:[...data]})
      profileStore=async()=>({gameIO:async(op,key,v)=>op==='write'?(slot=v):slot})
      connectStorage=async()=>null
      const session=await setupGame(P,S,catalog)
      return {session,game:window.iosGame,slot:()=>slot}
    }
    })();setup57
  `,sandbox)
  const file=fs.readFileSync(process.argv[2]+'/master.bin')
  const {session,game,slot}=await make(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength))
  const jquery=read('js/libs/jquery-3.7.1.min.js')
  vm.runInContext(cut(jquery,'(function(){\n    var cn = ','/* cn-title-fit-20261003'),sandbox)
  const show=vm.runInContext('(function(root){'+cut(engine,'    function pageObject40(','    function answer(info,method,body)')+'return displayBody485})(window)',sandbox)
  const path='/magica/api/page/QuestBattleSelect?value=&timeStamp=1733255000000'
  const original=session.dispatch('GET',path).body
  assert(original.userQuestBattleList.length>9000)
  const display=()=>show({kind:'api',path},original,true)
  const one=display(),before=checksum(one)
  one.userQuestBattleList[0].questBattle.bgm='unrelated UI edit'
  assert.equal(checksum(display()),before)
  assert.equal(checksum(show({kind:'api',path},original,false)),before)
  const ap=()=>game.state().userStatusList.find(r=>r.statusId==='ACP').point
  const balance=ap()
  const start=session.dispatch('POST','/magica/api/quest/start',JSON.stringify({questBattleId:4000711,deckType:11}))
  assert.equal(start.status,200)
  const id=start.body.userQuestBattleResultList[0].id
  const first=game.checkPreparation()
  assert(first.preparationOnly)
  const get=await game.questAPI('/magica/api/quest/native/get',JSON.stringify({userQuestBattleResultId:id}),first)
  assert.equal(get.status,200)
  const row=game.checkPreparation()
  assert(game.ordinaryPaid(row))
  game.checkPreparation().recoveryEpoch=123
  assert.equal(game.checkPreparation().recoveryEpoch,row.recoveryEpoch)
  const resumed=await game.restartQuest483(row)
  assert.equal(resumed.reply.body.webData.gameUser.userQuestBattleResultId,id)
  assert.equal(game.checkPreparation().recoveryEpoch,row.recoveryEpoch+1)
  const saved=slot()
  await assert.rejects(game.restartQuest483(row))
  assert.equal(slot(),saved)
  assert.equal(ap(),balance-row.usedAp)
  console.log('V57 quest merge, translation isolation and paid restart OK',before,checksum(resumed))
}
run().catch(e=>{console.error(e.stack);process.exitCode=1})
