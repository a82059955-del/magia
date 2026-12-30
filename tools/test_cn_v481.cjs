// node tools/test_cn_v481.cjs [www/magica] — optionally run the real CN formation and command functions.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const read=path=>fs.readFileSync(path,'utf8')
const source=read(__dirname+'/../original/cn-offline/MagiaWebBoot.js')
function cut(s,a,b){
 const start=s.indexOf(a),end=s.indexOf(b,start)
 assert(start>=0&&end>start,a)
 return s.slice(start,end)
}
const code=cut(source,'  let battle=null','  function resultBody38')+
 cut(source,'  function submit32','  window.__mgBattleAPI')+
 cut(source,'  function nativeQuest32','  function attach()')
const prefix='/magica/index.html#/'
const cases=[
 ['MAIN',1021011,'MainQuest'],['SUB',2060011,'SubQuest'],['CHARA',3100111,'CharaQuest'],
 ['COSTUME',3100111,'CharaQuest'],['COMPOSE',4000711,'EventQuest'],['MATERIAL',4000711,'EventQuest'],
 ['ENHANCEMENT_AROUSAL',4000711,'EventQuest'],['EVENT_S',4000711,'EventTrainingTop'],
 ['TOWER',4000711,'EventTowerTop'],['BRANCH',4000711,'EventBranchTop'],
 ['DAILYTOWER',4000711,'EventDailyTowerTop/normal/4000711'],['SINGLERAID',4000711,'EventSingleRaidTop/4000711'],
 ['STORYRAID',4000711,'EventStoryRaidTop/4000711'],['SUB',2060011,'SearchQuest/2060011']
]
function launch(type,questBattleId,route){
 const questId='battle-'+questBattleId
 const fallback={questId,resultUrl:prefix+'QuestResult',retireUrl:prefix+route,questLoop:false}
 if(!process.argv[2])return fallback
 const dir=process.argv[2]+'/js/'
 const formation=cut(read(dir+'formation/DeckFormationUtil.js'),',I=function(c){a.acpTimeCure',';t.prototype.dungeonMapStartFunc')
 const native=cut(read(dir+'_common/nativeCommand.js'),'b.startQuest=function',';b.endQuest=')
 const env={a:{storage:{userSectionList:{findWhere:()=>({toJSON:()=>({section:{questType:type,parameter:'type=NORMAL'}})})}},
   questBattleModel:{questType:type},searchQuestGiftId:route.startsWith('SearchQuest')?1:null},
   b:{SCENE_PUSH_QUEST:'game:271',tipsObj:['tip'],setWebView(){},sendCommand:s=>{env.command=s}},
   B:{getIsPuellaHistoriaInfo:()=>({})},y:{getIsScene0Info:()=>({})},z:{getAfterBattleUrl:()=>({})},u:{getPageJson:()=>({})},
   window:{},input:{userQuestBattleResultList:[{id:questId,questBattleId,questBattle:{sectionId:1}}]}}
 vm.runInNewContext(native+';const h=b;let unused'+formation+';I(input)',env)
 const parsed=JSON.parse(env.command.slice(9))
 assert.deepEqual(parsed,{...fallback,tips:'tip'})
 return parsed
}
function fixture(id,questBattleId,status='FAILED'){
 const row={userQuestBattleResultId:id,questBattleId,recoveryEpoch:0}
 const events=[],sent=[],acks=[],routes=[],app={}
 let calls=0
 const ctx={__mgQuestWK:true,handlers:()=>({mgTrace17:{postMessage:m=>events.push(m)}}),
   cnPost:x=>sent.push(x),command(){},setTimeout(){},clearTimeout(){},addEventListener(){},
   location:{hash:'#/QuestBackground',replace:s=>routes.push(s)},iosGame:{
    checkPreparation:()=>row,canCancelPreparation:()=>true,flush:async()=>{},ackResult48:async x=>acks.push(x),
    questAPI:async()=>{calls++;return {status:200,body:{resultCode:'success',userQuestBattleResultList:[
     {id,questBattleId,questBattle:{questBattleId},questBattleStatus:status}]}}}}}
 ctx.window=ctx
 vm.runInNewContext(code+';window.send=()=>submit32("result","report",battle)',ctx)
 ctx.__mgBackground47(app)
 return {ctx,sent,events,acks,routes,app,row,count:()=>calls}
}
const command=req=>'game:271,'+JSON.stringify(req)
;(async()=>{
 for(const item of cases){
   const req=launch(...item),{ctx,sent,events,acks,routes,count}=fixture(req.questId,item[1])
   const c=command(req)
   assert(ctx.nativeQuest32(c));assert(ctx.nativeQuest32(c))
   assert.deepEqual(sent,[command({...req,retireUrl:prefix+'MyPage'})])
   await ctx.send()
   const {id,epoch}=events.find(x=>x.kind==='questExitCheck481')
   assert.equal(await ctx.__mgRetired481('wrong',epoch),false)
   assert.equal(await ctx.__mgRetired481(id,epoch-1),false)
   if(item[0]==='SUB'){ctx.location.hash='#/MyPage';ctx.__mgQuestRoute481()}
   assert.deepEqual(acks,[])
   assert.deepEqual(await Promise.all([ctx.__mgRetired481(id,epoch),ctx.__mgRetired481(id,epoch)]),[true,false])
   assert.equal(sent.length,1)
   assert.equal(events.filter(x=>x.kind==='questSession'&&!x.id).length,1)
   assert.equal(count(),1);assert.deepEqual(acks,[id]);assert.equal(routes.length,1)
   assert(routes[0].endsWith('#/MyPage'))
   assert.equal(await ctx.__mgRetired481(id,epoch),false)
 }
 const req=launch(...cases[1])
 for(const status of ['FAILED','SUCCESSFUL']){
   const {ctx,app,events,routes}=fixture(req.questId,2060011,status)
   assert(ctx.nativeQuest32(command(req)))
   await ctx.send()
   const check=events.find(x=>x.kind==='questExitCheck481')
   assert.equal(!!check,status==='FAILED')
   ctx.location.hash='#/QuestResult'
   ctx.__mgQuestRoute481()
   ctx.__mgBindResult46(app)
   assert.equal(await ctx.__mgRetired481(req.questId,1),false)
   assert.equal(app.questNativeResponse.userQuestBattleResultList[0].questBattleStatus,status)
   ctx.__mgShown47(app.questNativeResponse)
   assert.deepEqual(routes,[])
 }
 {
   const {ctx,routes,sent,events}=fixture(req.questId,2060011)
   ctx.location.hash='#/MyPage'
   assert(ctx.__mgResumeQuest32(req.questId))
   ctx.__mgReady46()
   await ctx.send()
   const {id,epoch}=events.find(x=>x.kind==='questExitCheck481')
   const ack=ctx.iosGame.ackResult48
   ctx.iosGame.ackResult48=async()=>{throw Error('disk')}
   assert.equal(await ctx.__mgRetired481(id,epoch),false)
   assert.deepEqual(routes,[])
   ctx.iosGame.ackResult48=ack
   assert(await ctx.__mgRetired481(id,epoch))
   assert.equal(sent.length,1)
   assert.equal(routes.length,1)
 }
 if(process.argv[2]){
   const entry=read(process.argv[2]+'/entry.js')
   if(entry.includes('__mgNativeQuest482')){
     const {ctx,sent}=fixture(req.questId,2060011)
     const section=entry.slice(entry.indexOf('function recoveryMenu32('))
     const direct=cut(section,' function command(c){',' function bind(){')
     const blocked=[]
     ctx.present=r=>blocked.push(r)
     vm.runInNewContext(direct+';window.direct=command',ctx)
     assert(ctx.direct(command(req)))
     assert.equal(sent.length,1)
     assert.equal(blocked.length,0)
     ctx.direct(command({...req,questId:'foreign'}))
     assert.equal(sent.length,1)
     assert.equal(blocked.length,1)
   }
 }
 // Consecutive autoQuest starts a fresh reservation without a JS endQuest.
 {
   const {ctx,app,row,sent,events}=fixture(req.questId,2060011,'SUCCESSFUL')
   const next={...req,questLoop:true,questId:'next',retireUrl:prefix+'AdditionalQuest/12'}
   assert(ctx.__mgNativeQuest482(command(req)))
   await ctx.send()
   ctx.location.hash='#/QuestResult'
   ctx.__mgQuestRoute481()
   ctx.__mgBindResult46(app)
   row.userQuestBattleResultId=next.questId
   assert.equal(ctx.__mgNativeQuest482(command(next)),false)
   ctx.__mgShown47(app.questNativeResponse)
   assert(ctx.__mgNativeQuest482(command(next)))
   assert(ctx.__mgNativeQuest482(command(next)))
   assert.deepEqual(sent,[req,next].map(item=>command({...item,retireUrl:prefix+'MyPage'})))
   assert.deepEqual(events.filter(x=>x.kind==='questSession').map(x=>x.id),[req.questId,'',next.questId])
   assert.equal(ctx.__mgCallback48(app.questNativeResponse),false)
   assert.equal(await ctx.__mgRetired481(req.questId,1),false)
 }
 const {ctx,row,sent}=fixture(req.questId,2060011)
 for(const extra of [{questId:'other'},{resultUrl:prefix+'ArenaResult'},{retireUrl:'https://example.com'},{retireUrl:prefix+'SearchQuest/../1'}])
   assert.equal(ctx.nativeQuest32(command({...req,...extra})),false)
 row.recoveryKind='ARENA'
 assert.equal(ctx.nativeQuest32(command(req)),false)
 assert.deepEqual(sent,[])
 console.log('V48.2 passed: '+cases.length+' formation cases, normal loss, win, retire, autoQuest, stale and duplicate callbacks')
})()
