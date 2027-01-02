// node tools/test_cn_special50.cjs <staged www/magica>. Uses the real offline store and transactional engine.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const path=require('node:path').resolve(process.argv[2])
const src=fs.readFileSync(path+'/engine.js','utf8')
const end=src.indexOf('async function run(){',src.indexOf('const decode=function readCompactCatalog'))
const {r,decode}=eval(src.slice(0,end)+'return {r:require,decode}})()')
const catalog=decode(new Uint8Array(fs.readFileSync(path+'/master.bin')).buffer)
const P=r('./profiles'),S=r('./session'),G=r('./group-battle'),E=r('./extermination'),clock=r('./content-clock')
const now=Date.now(),cc={...catalog,soloQuestSupport:true}
const profile=P.createInitial(cc,'progress',now)
const boot=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
function cut(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i)
 assert(i>=0&&j>i,a)
 return s.slice(i,j)
}
function testRoutes(){
 const page=Function(cut(src,'function museumRecoveryIdentity(','function paidExitProfile(')+
    cut(src,'function pageForBattle50(','function pendingRecovery(')+'return pageForBattle50')()
 const allow=Function(cut(boot,'  function ranked64','  function eventRoute50')+
    cut(boot,'  function ordinaryRoute481','  function closeSession481')+'return ordinaryRoute481')()
 const url='/magica/index.html#/'
 const route=name=>({resultUrl:url+name,retireUrl:url+'MyPage',questLoop:false})
 for(const [section,name] of [[519810,'PuellaHistoriaGroupRaid'],[521710,'EventWalpurgisRaid']]){
   for(let i=1;i<=4;i++){
     const questBattleId=section*10+i,quest=cc.tables.questBattle[questBattleId]
     const pending={quest,record:{questBattleId},native:cc.battle.quests[questBattleId].native}
     const row={questBattleId,page50:page(pending,cc)}
     const dest=name+'QuestResult'+(i===4?'MainBoss':'SubBoss')
     assert.equal(row.page50,'PUELLA_RAID')
     assert(allow(route(dest),row))
     assert(!allow(route(dest),{questBattleId}))
     assert(!allow({...route(dest),questLoop:true},row))
     assert(!allow(route('QuestResult'),row))
     assert(!page({...pending,quest:{...quest,eventId:1210}},cc))
   }
 }
 const questBattleId=4201301
 const active={quest:cc.tables.questBattle[questBattleId],record:{questBattleId,deckType:81},usedAp:0,
   museumEventId:2037,native:{scenario:{questType:'REG_ACC'},battleType:'NO_CONTINUE'}}
 const row={questBattleId,page50:page(active,cc)}
 assert.equal(row.page50,'REG_ACC')
 assert(!page({...active,usedAp:1},cc))
 assert(allow(route('RegularEventAccomplishTop/'+questBattleId),row))
 assert(!allow(route('RegularEventAccomplishTop/'+(questBattleId+1)),row))
 const past={quest:{eventId:1085,questBattleId:5085011},record:{questBattleId:5085011},native:{scenario:{questType:'ACCOMPLISH'}}}
 const legacy=route('RegularEventAccomplishTop/5085011')
 assert(allow(legacy,{questBattleId:5085011,page50:page(past,cc)}))
 assert.equal(legacy.resultUrl,url+'QuestResult')
 console.log('1198/1217 main and sub bosses, museum and historical ACCOMPLISH route checks passed')
}
async function testMenu(){
 const code=cut(fs.readFileSync(path+'/entry.js','utf8'),' function recoveryMenu32(',' function present(request,home=false)')
 for(const mode of ['cancelPreparation','abandonPaid','exitMirror32','exitSpecial50']){
   const row={userQuestBattleResultId:'pending',questBattleId:1011011,recoveryEpoch:0,
     preparationOnly:mode==='cancelPreparation',usedAp:0,usedBp:0}
   const calls=[],app={isScrolled:()=>false,PopupClass:class {
     constructor(model,a,b,close){this.model=model;this.close=close;app.g_popup_instance=this}
     remove(){app.g_popup_instance=null}
   }}
   const ctx={require:()=>app,document:{getElementById:()=>true},page:()=>'MyPage',
     setTimeout:f=>f(),iosGame:{special50:()=>mode==='exitSpecial50',checkPreparation:()=>row,
       [mode]:()=>calls.push(mode),flush:async()=>calls.push('flush')}}
   ctx.window=ctx
   vm.runInNewContext(code,ctx)
   ctx.recoveryMenu32(row,mode==='exitMirror32')
   if(mode!=='exitMirror32'){
     const popup=app.g_popup_instance
     popup.remove()
     popup.close()
   }
   await app.g_popup_instance.model.decideBtnEvent({preventDefault(){}})
   assert.deepEqual(calls,[mode,'flush'])
 }
 console.log('ordinary, mirror and event recovery menu exits passed')
}
function start(kind,template){
 const p=template==='progress'?structuredClone(profile):P.createInitial(cc,template,now),ex=kind==='extermination'
 const event=ex?cc.extermination.events[0]:cc.groupBattle.event
 p.contentClock={version:1,mode:'historical',selectedAt:now,anchor:clock.parse(event.startAt)+3600000}
 if(!ex){
   const joined=G.join({profile:p},cc,now)
   return G.start(joined,cc,{questBattleId:cc.groupBattle.boss.questBattleId,deckType:51,
     groupId:joined.body.groupId},'offline-heart-progress-1',now,kind==='simulate').profile
 }
 const d=event.regularEventExtermination.difficultyList[0]
 const selected=E.select({profile:p},cc,{difficultyId:d.difficultyId},now)
 const decks=selected.profile.state.userDeckList
 const deck=decks.find(x=>x.deckType===71)
 Object.assign(deck,decks.find(x=>x.deckType===11),{deckType:71});delete deck.questPositionHelper
 const q=Object.values(cc.extermination.tables.questBattle).find(x=>x.sectionId===d.sectionId&&x.sectionIndex===1)
 return E.start(selected,cc,{questBattleId:q.questBattleId,deckType:71},now,'offline-extermination-progress-1').profile
}
function create(initial,bank){
 const data=new Map(bank),store=P.createStore({get:k=>data.get(k)??null,set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
 if(!bank){store.save('progress',initial,0);store.select('progress')}
 const session=S.create({store,catalogs:{progress:cc},now:()=>now})
 const sent=[],app={},ctx={store,session,performance,writes57:0,blocked:false,flush:async()=>{},__mgQuestWK:true,cnPost:x=>sent.push(x),
   handlers:()=>({mgTrace17:{postMessage(){}}}),command(){},location:{hash:'#/MyPage',replace(s){throw Error(s)}},
   clearTimeout(){},setTimeout(){},addEventListener(){},prepareBattle32:async()=>{},questEffects32:d=>d,
   require:r,catalog:cc,marker48:null}
 ctx.window=ctx
 vm.runInNewContext(cut(src,' let retry48=null',' const snapshot=')+
   cut(src,' function recovery(action,params){','   support,\n   async setSupport(')+
   'checkPreparation,ordinaryPaid,canCancelPreparation,abandonPaid,flush};'+cut(boot,'  function battleText61','  async function prepareBattle32')+
   cut(boot,'  let battle=null','  function attach()'),ctx)
 return {g:ctx.iosGame,ctx,sent,app,data,snapshot:()=>store.load('progress').profile}
}
const api='/magica/api/quest/native/'
async function test(kind,template='progress'){
 const initial=start(kind,template),ex=kind==='extermination',id=initial.battleSession.id,quest=initial.battleSession.record.questBattleId
 if(!ex){
   // Even for full/new, the durable iOS ID uses the slot's progress bank.
   // A different owner, namespace or a settled encounter must remain invalid.
   for(const invalid of [
     ()=>G.recoveryState(initial,'full',1),
     ()=>G.recoveryState({...initial,state:{...initial.state,gameUser:{userId:'other'}}},'progress',1),
     ()=>G.recoveryState({...initial,battleReceipts:[{id}]},'progress',1)
   ])assert.throws(invalid,/offline_recovery_state_mismatch/)
 }
 const route='#/'+(ex?'RegularEventExterminationBattleSelect':'RegularEventGroupBattleTop')+'/'+quest
 const body=JSON.stringify({userQuestBattleResultId:id})
 const {g,ctx,sent,app,data,snapshot}=create(initial)
 const prepared=g.checkPreparation()
 assert(g.special50(prepared)&&prepared.preparationOnly)
 const req={questId:id,resultUrl:'/magica/index.html'+route,retireUrl:'/magica/index.html#/MyPage',questLoop:false}
 const cmd=options=>'game:271,'+JSON.stringify({...req,...options})
 assert(!ctx.nativeQuest32(cmd({resultUrl:req.resultUrl+'0'})))
 assert(ctx.nativeQuest32(cmd()))
 ctx.location.hash='#/QuestBackground'
 ctx.__mgBackground47(app)
 const get=async()=>JSON.parse(await ctx.__mgBattleAPI(api+'get',body))
 const [first,second]=await Promise.all([get(),get()])
 assert.deepEqual(first,second)
 assert.equal(first.status,200,first.body.errorCode)
 assert.equal(first.body.canTripleSpeed,true)
 const entered=g.checkPreparation()
 assert(entered.canResumeNative&&entered.recoveryEpoch>prepared.recoveryEpoch)
 assert.throws(()=>g.exitSpecial50(prepared,true))
 const resume=create(null,data)
 assert(resume.ctx.__mgResumeQuest32(id))
 await resume.ctx.__mgReady46()
 assert.equal(JSON.parse(resume.sent[0].slice(9)).resultUrl,req.resultUrl)
 const next=JSON.parse(await resume.ctx.__mgBattleAPI(api+'get',body))
 assert.equal(next.status,200,next.body.errorCode)
 assert.deepEqual(next.body.waveList,first.body.waveList)
 assert.equal(next.body.canTripleSpeed,true)
 resume.g.exitSpecial50(entered,true)
 assert(!resume.g.checkPreparation())
 if(ex)assert.deepEqual(resume.snapshot().exterminationEvents,initial.exterminationEvents)
 else assert.equal(resume.snapshot().groupBattle.member.remainBattleCount,
   initial.groupBattle.member.remainBattleCount-(kind==='simulate'?0:1))
 const cancel=create(initial)
 cancel.g.exitSpecial50(cancel.g.checkPreparation(),true)
 assert(!cancel.g.checkPreparation())
 if(ex)assert.deepEqual(cancel.snapshot().exterminationEvents,initial.exterminationEvents)
 else assert.equal(cancel.snapshot().groupBattle.member.remainBattleCount,initial.groupBattle.member.remainBattleCount)
 const report={userQuestBattleResultId:id,result:'SUCCESSFUL',totalWave:first.body.waveList.length,
   totalTurn:ex?1:first.body.scenario.limitTurn,continueNum:0,clearTime:5,killNum:ex?first.body.waveList.reduce((n,w)=>n+w.enemyList.length,0):0,
   deadNum:0,turnList:[],waveList:first.body.waveList.map(()=>({totalDamage:0,mostDamage:0})),
   playerList:first.body.playerList.map(p=>({...p,hpRemain:p.hp,mpRemain:0}))}
 for(const key of ['Fire','Water','Timber','Light','Dark','Void','Skill'])report['totalDamageBy'+key]=0
 const send=()=>ctx.__mgBattleAPI(api+'result/send',JSON.stringify(report))
 const [a,b]=await Promise.all([send(),send()])
 assert.equal(a,b)
 const receipt=JSON.parse(a)
 assert.equal(receipt.status,200,receipt.body.errorCode)
 assert.equal(receipt.body.resultCode,'success')
 const saved=g.readResult48()
 assert.equal(saved.id,id)
 assert.equal(saved.kind,entered.recoveryKind)
 ctx.location.hash=route
 ctx.__mgQuestRoute481()
 app.questNativeResponse=null
 ctx.__mgEventResult50(app)
 assert.equal(app.questNativeResponse.userQuestBattleResultList[0].id,id)
 ctx.nativeQuest32('game:272')
 ctx.__mgShown47(app.questNativeResponse)
 assert(!g.readResult48())
 console.log(template,kind,'cancel, native get, resume, abandon, double settlement, result view passed')
}
if(require.main===module){
 ;(async()=>{
   testRoutes();await testMenu()
   for(const kind of ['heart','simulate','extermination'])await test(kind)
   for(const template of ['full','new']){
     await test('simulate',template)
     await test('heart',template)
   }
 })()
}else module.exports={create,cut,cc,profile,now,r,boot,src,api,path}
