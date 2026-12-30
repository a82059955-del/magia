// Exercise normal game:271 without going through __mgResumeQuest32.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)))
const code=part('  let battle=null','  function resultBody38')+part('  function submit32','  window.__mgBattleAPI')+part('  function nativeQuest32','  function attach()')
async function run(status,mode){
 const id='normal',questBattleId=1011011,app={},timers=new Map(),failures=[]
 const row={id,questBattleId,questBattle:{questBattleId},questBattleStatus:status}
 const body={resultCode:'success',userQuestBattleResultList:[row],payload:'x'.repeat(290768)}
 let calls=0
 const original=(...args)=>failures.push(args)
 const c={__mgQuestWK:true,cnPost(){},handlers:()=>({mgTrace17:{postMessage(){}}}),
  location:{hash:'#/DeckFormation'},addEventListener(){},onerror:original,
  setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)},
  iosGame:{checkPreparation:()=>({userQuestBattleResultId:id,questBattleId,recoveryEpoch:0}),
    canCancelPreparation:()=>true,questAPI:async()=>{calls++;return {status:mode==='reject'?409:200,body}}}}
 c.window=c
 vm.runInNewContext(code+';window.send=()=>submit32("result","report",battle)',c)
 assert(c.nativeQuest32('game:271,'+JSON.stringify({questId:id,resultUrl:'/magica/index.html#/QuestResult',retireUrl:'/magica/index.html#/MainQuest',questLoop:false})))
 c.location.hash='#/QuestBackground'
 c.__mgBackground47(app)
 const [first,second]=await Promise.all([c.send(),c.send()])
 assert.equal(first,second)
 assert.equal(c.onerror,original)
 assert.equal(calls,1)
 if(mode==='reject'){assert(!app.questNativeResponse);assert.equal(JSON.parse(first).status,409);return}
 const wire=JSON.parse(first).body
 assert.equal(app.questNativeResponse.payload.length,290768)
 if(status==='SUCCESSFUL'){
   assert(first.length<128)
   assert.equal(wire.resultCode,'success')
   assert.equal(c.__mgCallback48(wire),false)
   assert.equal(c.__mgCallback48(wire),false)
   assert.equal(c.__mgCallback48({...wire,mgReceipt491:-1}),false)
 }else assert.deepEqual(wire,body)
 c.onerror('TypeError','game.js',1,1,new TypeError())
 c.onerror('Script error.','',0,0,null)
 assert.equal(failures.length,2)
 assert.equal(timers.size,0)
 if(mode==='missing')return
 c.location.hash='#/QuestResult'
 c.__mgBindResult46(app)
 app.questNativeResponse=null
 c.__mgBeforeView47(app)
 assert.equal(app.questNativeResponse.userQuestBattleResultList[0].questBattleStatus,status)
 c.__mgShown47(app.questNativeResponse)
 assert.equal(c.onerror,original);assert.equal(timers.size,0);assert.equal(failures.length,2)
}
Promise.all([run('SUCCESSFUL'),run('FAILED'),run('SUCCESSFUL','missing'),run('FAILED','reject')])
 .then(()=>console.log('V47 normal battle, missing callback, compact reply, unfiltered exceptions and 409 checks passed'))
