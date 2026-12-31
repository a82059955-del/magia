// Run from test_cn_v482.py against the staged QuestBackground and QuestResult.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=f=>fs.readFileSync(f,'utf8')
const src=read(__dirname+'/../original/cn-offline/MagiaWebBoot.js')
const bridge=src.slice(src.indexOf('  let battle=null'),src.indexOf('  function attach()'))
const js=f=>read(process.argv[2]+'/js/'+f+'.js')
const base=js('_common/base')
const callback=base.slice(base.indexOf('nativeCallback=function('),base.indexOf(',saveDataCallback=function('))
async function play(resume,miss,timeout=false,partial=false,cacheError=false){
 const questBattleId=resume?4000711:1011011,id='run-'+questBattleId
 const row={id,questBattleId,questBattleStatus:'SUCCESSFUL',questBattle:{questBattleId}}
 const saved={resultCode:'success',userQuestBattleResultList:[row],userItemList:[{itemId:'AP',quantity:6}],
   rewards:['金','\n"\\\u2028\u2029', 'x'.repeat(resume?389873:386924)]}
 const app={ready:{hide(){}},content:{append(){}},setStyle(){}}
 let quantity=2,itemWrites=0
 app.responseSetStorage=delta=>{
   ++itemWrites
   if(cacheError)throw Error("cache unavailable")
   quantity=delta.userItemList[0].quantity
   delta.userItemList[0].quantity=-1 // a live collection must not mutate the receipt
 }
 let broadcasts=0, module,listener,requests=0,view,fetches=0
 const trace=[],acks=[],errors=[],skills=[]
 const timers=new Map()
 const c={location:{hash:'#/MyPage'},__mgQuestWK:true,cnPost(){},command(){},addEventListener(){},
   __mgStory18:(_,tag,n)=>{trace.push(tag);if(tag==='271_skillNum56')skills.push(n)},handlers:()=>({mgTrace17:{postMessage(){}}}),
   setTimeout(fn,ms){timers.set(fn,ms);return fn},clearTimeout(fn){timers.delete(fn)},
   observeV3(){errors.push('reload')},
   iosGame:{checkPreparation:()=>({userQuestBattleResultId:id,questBattleId,recoveryEpoch:3}),
     ordinaryPaid:()=>true,canCancelPreparation:()=>false,ackResult48:async id=>acks.push(id),
     questAPI:async()=>{requests++;return {status:200,body:saved}}},
   $:()=>({on(k,fn){if(k==='nativeCallback')listener=fn},trigger(k,b){broadcasts++;listener({},b)}}),
   define:(deps,factory)=>{
     const modules={backboneCommon:app,backbone:{View:{extend:o=>function(){
       Object.assign(this,o,{$el:{html(){}}});this.initialize()
     }}},underscore:{template:()=>()=>''},command:{setWebView(){}},
     ajaxControl:{getPageJson:()=>({}),pageModelGet(models,_,args){
       assert.equal(!!models.find(x=>x.id==='userItemList').refresh,cacheError)
       if(!cacheError)assert.equal(quantity,6)
       assert.equal(itemWrites,1)
       assert(models.some(m=>m.id==='userItemList'));assert.equal(args.questBattleId,String(questBattleId));fetches++
     }},'js/view/quest/QuestResultView':function(opts){view=opts.model}}
     module=factory(...deps.map(d=>modules[d]))
   }}
 c.window=c
 const run=code=>vm.runInNewContext(code,c)
 run(bridge+';window.launch=nativeQuest32')
 run(callback)
 run(base.slice(base.indexOf('window.onerror=function'),base.indexOf('})();window.app_ver')))
 const original=c.onerror
 c.__MAGIACN_JS_ERROR_ACTIVE__=true // stop the modal after observeV3
 const opaque=['Script error.','',0,0,null]
 assert.equal(c.__mgWaitResult492(opaque,original),false)
 if(resume)assert(c.__mgResumeQuest32(id))
 else {
   assert(c.launch('game:271,'+JSON.stringify({questId:id,resultUrl:'/magica/index.html#/QuestResult',
      retireUrl:'/magica/index.html#/MainQuest',questLoop:false})))
   c.location.hash='#/QuestBackground'
 }
 run(js('quest/QuestBackground'));module.init()
 const skillNum=resume?undefined:miss?0:3
 const send=()=>c.__mgBattleAPI('/magica/api/quest/native/result/send',JSON.stringify({userQuestBattleResultId:id,skillNum}))
 const [a,b]=await Promise.all([send(),send()])
 assert.equal(a,b);assert.equal(requests,1);assert.equal(c.onerror,original)
 assert.deepEqual(skills,resume?[]:[skillNum])
 const wire=JSON.parse(a).body
 assert.equal(wire.resultCode,'success');assert(JSON.stringify(wire).length<100)
 assert(trace.includes('271_compact491'))
 if(resume)assert(trace.includes('271_resume46'))
 const before=app.questNativeResponse
 if(!miss){
   run('nativeCallback('+JSON.stringify(wire)+');')
   assert(trace.includes('271_callback491'))
   run('getRetireUrlByBattle("");getRetireUrlByBattle("duplicate");')
   assert.equal(trace.filter(v=>v==='271_externEmpty521').length,1)
   assert(!trace.includes('271_externPresent521'))
   assert.equal(acks.length,0)
   assert.equal(c.location.hash,'#/QuestBackground')
   run('nativeCallback('+JSON.stringify(wire)+');')
   assert.equal(app.questNativeResponse,before)
   assert.equal(broadcasts,0)
   for(const args of [['Script error.','real.js',0,0,null],['TypeError','',0,0,null],
       ['Script error.','',0,0,new Error()],['Script error.','',1,0,null]])
     assert.equal(c.__mgWaitResult492(args,original),false)
   assert.equal(c.onerror(...opaque),true)
   assert.equal(c.__mgWaitResult492(opaque,original),false)
   assert.equal(errors.length,0)
   assert.deepEqual([...timers.values()],[5000])
   if(timeout){
     for(const fn of timers.keys())fn()
     assert.deepEqual(errors,['reload']);assert.deepEqual(acks,[]);return
   }
 }
 assert.equal(acks.length,0)
 c.location.hash='#/QuestResult';c.__mgQuestRoute481()
 if(partial)app.questNativeResponse={userQuestBattleResultList:[{id,questBattleId}]}
 run(js('quest/QuestResult'));module.fetch()
 c.__mgBindResult46(app)
 assert.equal(itemWrites,1)
 const atFetch=app.questNativeResponse
 if(!partial)assert.equal(atFetch===before,true,'receipt replaced at fetch')
 module.init()
 assert.equal(view===atFetch,true,'receipt replaced before view')
 assert.equal(fetches,1);assert.equal(JSON.stringify(view),JSON.stringify(saved))
 assert(trace.includes('271_bound491'));assert(!trace.includes('271_restore46'))
 c.__mgShown47(view);c.__mgShown47(view)
 run('getRetireUrlByBattle("late");')
 assert(!trace.includes('271_externPresent521'))
 assert.equal(c.location.hash,'#/QuestResult')
 assert.equal(timers.size,0)
 assert.equal(c.__mgWaitResult492(opaque,original),false)
 assert.deepEqual(acks,[id]);assert.equal(c.onerror,original);assert.deepEqual(errors,[])
}
Promise.all([play(false,false),play(true,false),play(true,true),play(false,false,true),play(true,false,false,true),play(false,false,false,false,true)]).then(()=>console.log('V49.3 receipt identity, inventory cache, isolated acknowledgement, error timeout + QuestResult passed'))
