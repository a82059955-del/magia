const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const web=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
const slice=(a,b)=>web.slice(web.indexOf(a),web.indexOf(b,web.indexOf(a)))
const source=slice('  let battle=null','  function resultBody38')+slice('  function submit32','  window.__mgBattleAPI')+slice('  function nativeQuest32','  function attach()')
async function run(status,foreign=false){
 const row={userQuestBattleResultId:'same',questBattleId:1011011,recoveryEpoch:1}
 const sent=[],routes=[],app={},events=[]
 let calls=0
 const ctx={__mgQuestWK:true,cnPost:s=>sent.push(s),command:s=>events.push(s),
   location:{hash:'#/MyPage',replace:s=>routes.push(s)},setTimeout(){},clearTimeout(){},addEventListener(){},
   handlers:()=>({mgTrace17:{postMessage(){}}}),iosGame:{checkPreparation:()=>row,
    ordinaryPaid:()=>true,canCancelPreparation:()=>false,flush:async()=>{},
    questAPI:async()=>{calls++;return {status:200,body:{resultCode:'success',userQuestBattleResultList:[
      {id:'same',questBattleId:1011011,questBattle:{sectionId:101101},questBattleStatus:status}]}}}}}
 ctx.window=ctx
 vm.runInNewContext(source+';window.submit=body=>submit32("result",body,battle)',ctx)
 assert(!ctx.__mgResumeQuest32('wrong'))
 assert(ctx.__mgResumeQuest32('same'))
 assert.equal(ctx.location.hash,'#/QuestBackground')
 assert.equal(sent.length,0)
 ctx.__mgReady46();ctx.__mgReady46()
 assert.equal(sent.length,1)
 assert(sent[0].startsWith('game:271,'))
 await Promise.all([ctx.submit('same'),ctx.submit('same')])
 assert.equal(calls,1)
 assert.throws(()=>ctx.submit('different'))
 const other={questNativeResponse:{userQuestBattleResultList:[{id:'foreign'}]}}
 if(foreign){
   ctx.__mgBindResult46(other);ctx.__mgBindResult46(app)
   assert(!app.questNativeResponse);assert.equal(other.questNativeResponse.userQuestBattleResultList[0].id,"foreign");return
 }
 ctx.__mgBindResult46(app)
 ctx.__mgBindResult46(other)
 assert.equal(other.questNativeResponse.userQuestBattleResultList[0].id,'foreign')
 assert.equal(app.questNativeResponse.userQuestBattleResultList[0].questBattleStatus,status)
 assert.equal(app.questBattleModel.cleared,false)
 const empty={}
 ctx.__mgBindResult46(empty)
 assert(!empty.questNativeResponse)
 await ctx.__mgResultHome46()
 assert.equal(sent[1],'game:272')
 assert(routes[0].endsWith('#/MyPage'))
 assert.equal(calls,1)
}
Promise.all([run("FAILED"),run("SUCCESSFUL"),run("SUCCESSFUL",true)]).then(()=>console.log('V46 resume order, result binding, replay and return passed'))
