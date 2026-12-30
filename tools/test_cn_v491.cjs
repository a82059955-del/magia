// Run from test_cn_v482.py against the staged QuestBackground and QuestResult.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=f=>fs.readFileSync(f,'utf8')
const src=read(__dirname+'/../original/cn-offline/MagiaWebBoot.js')
const bridge=src.slice(src.indexOf('  let battle=null'),src.indexOf('  function attach()'))
const js=f=>read(process.argv[2]+'/js/'+f+'.js')
const base=js('_common/base')
const callback=base.slice(base.indexOf('nativeCallback=function('),base.indexOf(',saveDataCallback=function('))
async function play(resume,miss){
 const questBattleId=resume?4000711:1011011,id='run-'+questBattleId
 const row={id,questBattleId,questBattleStatus:'SUCCESSFUL',questBattle:{questBattleId}}
 const saved={resultCode:'success',userQuestBattleResultList:[row],userItemList:[{itemId:'AP',quantity:6}],
   rewards:['金','\n"\\\u2028\u2029', 'x'.repeat(resume?389873:386924)]}
 const app={ready:{hide(){}},content:{append(){}},setStyle(){}}
 let module,listener,requests=0,view,fetches=0
 const trace=[],acks=[],errors=[]
 const original=(...xs)=>errors.push(xs)
 const c={location:{hash:'#/MyPage'},__mgQuestWK:true,cnPost(){},command(){},addEventListener(){},
   __mgStory18:(_,tag)=>trace.push(tag),handlers:()=>({mgTrace17:{postMessage(){}}}),
   setTimeout(){},clearTimeout(){},onerror:original,
   iosGame:{checkPreparation:()=>({userQuestBattleResultId:id,questBattleId,recoveryEpoch:3}),
     ordinaryPaid:()=>true,canCancelPreparation:()=>false,ackResult48:async id=>acks.push(id),
     questAPI:async()=>{requests++;return {status:200,body:saved}}},
   $:()=>({on(k,fn){if(k==='nativeCallback')listener=fn},trigger(k,b){listener({},b)}}),
   define:(deps,factory)=>{
     const modules={backboneCommon:app,backbone:{View:{extend:o=>function(){
       Object.assign(this,o,{$el:{html(){}}});this.initialize()
     }}},underscore:{template:()=>()=>''},command:{setWebView(){}},
     ajaxControl:{getPageJson:()=>({}),pageModelGet(models,_,args){
       assert(models.some(m=>m.id==='userItemList'));assert.equal(args.questBattleId,String(questBattleId));fetches++
     }},'js/view/quest/QuestResultView':function(opts){view=opts.model}}
     module=factory(...deps.map(d=>modules[d]))
   }}
 c.window=c
 const run=code=>vm.runInNewContext(code,c)
 run(bridge+';window.launch=nativeQuest32')
 run(callback)
 if(resume)assert(c.__mgResumeQuest32(id))
 else {
   assert(c.launch('game:271,'+JSON.stringify({questId:id,resultUrl:'/magica/index.html#/QuestResult',
      retireUrl:'/magica/index.html#/MainQuest',questLoop:false})))
   c.location.hash='#/QuestBackground'
 }
 run(js('quest/QuestBackground'));module.init()
 const send=()=>c.__mgBattleAPI('/magica/api/quest/native/result/send',JSON.stringify({userQuestBattleResultId:id}))
 const [a,b]=await Promise.all([send(),send()])
 assert.equal(a,b);assert.equal(requests,1);assert.equal(c.onerror,original)
 const wire=JSON.parse(a).body
 assert.equal(wire.resultCode,'success');assert(JSON.stringify(wire).length<100)
 assert(trace.includes('271_compact491'))
 if(resume)assert(trace.includes('271_resume46'))
 const before=app.questNativeResponse
 if(!miss){
   run('nativeCallback('+JSON.stringify(wire)+');')
   assert(trace.includes('271_callback491'))
   run('nativeCallback('+JSON.stringify(wire)+');')
   assert.equal(app.questNativeResponse,before)
 }
 assert.equal(acks.length,0)
 c.location.hash='#/QuestResult';c.__mgQuestRoute481()
 run(js('quest/QuestResult'));module.fetch();module.init()
 assert.equal(fetches,1);assert.equal(JSON.stringify(view),JSON.stringify(saved))
 assert(trace.includes('271_bound491'));assert(!trace.includes('271_restore46'))
 c.__mgShown47(view);c.__mgShown47(view)
 assert.deepEqual(acks,[id]);assert.equal(c.onerror,original);assert.deepEqual(errors,[])
}
Promise.all([play(false,false),play(true,false),play(true,true)]).then(()=>console.log('V49.1 CN callback + QuestResult passed'))
