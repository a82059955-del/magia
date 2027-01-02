// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_tutorial68.cjs <staged www/magica>
'use strict'
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const dir=process.argv[2]
const read=name=>fs.readFileSync(dir+'/'+name,'utf8')
const engine=read('engine.js'),top=read('js/top/TopPage.js'),util=read('js/util/TutorialUtil.js')
const resultPage=read('js/quest/QuestResult.js')
const boot=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
for(const s of [engine,top,util,resultPage,boot])new Function(s)
assert(!top.includes('localStorage.clear()'))
assert(!util.includes('QuestStub'))
const cut=(s,a,b)=>{
  const i=s.indexOf(a),j=s.indexOf(b,i)
  assert(i>=0&&j>i,a)
  return s.slice(i,j)
}
const end=engine.indexOf('async function run(){',engine.indexOf('const decode=function readCompactCatalog'))
assert(end>0)
const {r,decode}=eval(engine.slice(0,end)+'return {r:require,decode}})()')
const catalog=decode(new Uint8Array(fs.readFileSync(dir+'/master.bin')).buffer)
const P=r('./profiles'),S=r('./session'),now=Date.now()
const prefix='/magica/api/',api=prefix+'quest/native/'
const banks=()=>new Map()
function open(bank=banks(),kind='new'){
  const store=P.createStore({get:k=>bank.get(k)??null,set(k,v){bank.set(k,v);return true},list:()=>JSON.stringify([...bank.keys()])})
  if(!bank.size){store.save('progress',P.createInitial(catalog,kind,now),0);store.select('progress')}
  const profile=()=>store.load('progress').profile,state=()=>profile().state
  const session=S.create({store,catalogs:{progress:catalog},now:()=>now})
  const sent=[],events={},location={hash:'#/TopPage',replace(next){this.hash=next}}
  const ctx={store,catalog,require:r,session,location,performance,writes57:0,blocked:false,flush:async()=>{},
    __mgQuestWK:true,cnPost:msg=>sent.push(msg),handlers:()=>({mgTrace17:{postMessage(){}}}),
    command(){},clearTimeout(){},setTimeout(){},addEventListener(){},prepareBattle32:async()=>{},
    questEffects32:d=>d,marker48:null,diagnostics56:false,console}
  ctx.window=ctx
  vm.runInNewContext(cut(engine,' let retry48=null',' const snapshot=')+
    cut(engine,' function recovery(action,params){','   support,\n   async setSupport(')+
    'checkPreparation,ordinaryPaid,canCancelPreparation,flush};'+cut(boot,'  let displayCount=0','  const files =')+
    cut(boot,'  function battleText61','  async function prepareBattle32')+
    cut(boot,'  let battle=null','  function attach()'),ctx)
  const post=(path,args={})=>{
    const x=session.dispatch('POST',prefix+path,JSON.stringify(args))
    assert.equal(x.status,200,path+' '+x.body.errorCode)
    assert.notEqual(x.body.resultCode,'error',path)
    return x.body
  }
  const g=ctx.iosGame
  const bindings=[]
  const app={tapBlock(){},forceTapBlock(){},ready:{target:{}},responseSetStorage(data){
    assert.equal(data.user.tutorialId,state().user.tutorialId)
  },storage:{user:{get:k=>state().user[k]}},doc:{querySelector:()=>({classList:[]})},addClass(){},removeClass(){}}
  const div={on(k,f){events[k]=f;return this},off(){for(const k of Object.keys(events))delete events[k];return this}}
  Object.assign(ctx,{a:app,b:{setWebView(){}},$:()=>div,define:(_,f)=>bindings.push(f)})
  vm.runInNewContext(util,ctx)
  ctx.B=bindings.shift()({each:()=>{}},{},app,{},{})
  vm.runInNewContext(resultPage,ctx)
  const resultView=bindings.shift()({},{},app,{pageModelGet(){}},{},{},{})
  async function opening(){
    // A new profile must launch even if there is no iOS menu bridge.
    assert(!top.includes('跳过序章'))
    assert(!engine.includes('offlineSkipOpening68'))
    vm.runInNewContext(cut(top,'async function startTutorial68()','var h,e,p=!1,q=!1,z=function()'),ctx)
    await ctx.startTutorial68()
  }
  return {ctx,store,profile,state,sent,events,location,post,g,opening,resultView,app}
}

async function play(){
  for(const name of ['full','progress']){
    const old=open(banks(),name)
    assert.equal(old.g.tutorialId68(),null)
    await assert.rejects(old.g.register68('prologue',true))
    assert.equal(old.g.tutorialId68(),null)
  }
  const legacy=open()
  for(const id of ['OP010','OP020','OP030','OP040','OP050','OP060','OP070','OP080','OP999'])
    await legacy.g.register68(id)
  await legacy.opening()
  assert.equal(legacy.state().user.tutorialId,'TU010')
  assert.equal(legacy.sent.length,0)
  assert.equal(legacy.profile().tutorialGacha,undefined)
  const bank=banks()
  let run=open(bank)
  assert.equal(run.state().user.tutorialId,'OP000')
  assert.equal(run.post('page/TopPage',{value:['user','gameUser']}).gameUser,undefined)
  await assert.rejects(run.g.register68('OP020'))
  await assert.rejects(run.g.register68('prologue'))
  await run.opening()
  assert.deepEqual(run.sent,['game:331,{"beginningId":"OP020"}'])
  assert(!run.ctx.__mgDisplay20('game:331,{"beginningId":"OP080"}'))
  await assert.rejects(run.g.register68('prologue',true))
  const checkpoints68=[]
  run.ctx.__mgStory18=(phase,id)=>checkpoints68.push([phase,id])
  for(const t of ['OP020','OP030'])run.events['nativeCallback.opening68'](null,t)
  await new Promise(done=>setImmediate(done))
  assert.deepEqual(checkpoints68,[['finish','331_saved_OP020'],['finish','331_saved_OP030']])
  run=open(bank)
  await run.opening()
  assert.deepEqual(run.sent,['game:331,{"beginningId":"OP030"}'])
  for(const t of ['ignored','OP030','OP040','OP050','OP060','OP070'])run.events['nativeCallback.opening68'](null,t)
  await new Promise(done=>setImmediate(done))
  run=open(bank)
  assert.equal(run.state().user.tutorialId,'OP070')
  run.ctx.__mgStory18=(phase,id)=>checkpoints68.push([phase,id])
  await run.opening()
  assert.deepEqual(run.sent,['game:331,{"beginningId":"OP070"}'])
  assert.deepEqual(checkpoints68.at(-1),['requested','331_begin_OP070'])
  const callback=run.events['nativeCallback.opening68']
  // The bundled-content completion follows OP999 on the very next native
  // frame. Both notifications may arrive before the first save has flushed.
  for(const t of ['OP070','OP080','OP999','prologue','prologue'])callback(null,t)
  await new Promise(done=>setImmediate(done))
  assert.deepEqual(checkpoints68.slice(-3),[['finish','331_saved_OP080'],['finish','331_saved_OP999'],['finish','331_saved_prologue']])
  assert.equal(run.location.href,'#/QuestBattleSelect/101101/TU010')
  assert.deepEqual(run.state().userCardList.map(c=>c.cardId),legacy.state().userCardList.map(c=>c.cardId))
  assert.equal(run.state().userCardList.length,1)
  const checkpoints=[
    [1011011,'TU020','TU030','TU040','TU110'],
    [1011012,'TU130','TU140','TU150','TU210'],
    [1011013,'TU220','TU230','TU240','TU310'],
    [1011021,'TU340','TU350','TU360','TU410'],
    [1011022,'TU430','TU440','TU450','TU510']
  ]
  function checkMainQuest(){
    const page=run.post('page/MainQuest',{value:['userChapterList','userSectionList','userQuestBattleList']})
    assert(page.userChapterList.some(row=>row.chapterId===11&&!row.cleared))
    const sections=page.userSectionList.filter(row=>row.section?.questType==='MAIN'&&row.section.genericId===11&&row.canPlay)
    for(const id of [101101,101102]){
      assert(sections.some(row=>row.sectionId===id))
      assert(page.userQuestBattleList.some(row=>row.questBattle?.sectionId===id&&row.questBattle.questBattleType==='NORMAL'))
    }
  }
  for(const [questBattleId,story,battle,result,next] of checkpoints){
    if(questBattleId===1011012)await run.g.register68('TU120')
    if(questBattleId===1011021){await run.g.register68('TU320');await run.g.register68('TU330')}
    if(questBattleId===1011022)await run.g.register68('TU420')
    const deck=run.state().userDeckList.find(x=>x.deckType===11)
    const request={questBattleId,deckType:11,userCardId1:deck.userCardId1,questPositionId1:deck.questPositionId1}
    if([1011012,1011021,1011022].includes(questBattleId))request.npcHelpId=catalog.tables.questBattle[questBattleId].npcHelpId
    const id=run.post('quest/start',request).userQuestBattleResultList[0].id
    await run.g.register68(story)
    run=open(bank)
    assert.equal(run.post('quest/start',request).userQuestBattleResultList[0].id,id)
    await run.g.register68(battle)
    const prepared=run.g.checkPreparation()
    assert(run.g.tutorial68(prepared)&&prepared.preparationOnly)
    assert(!run.g.canCancelPreparation(prepared)&&!run.g.ordinaryPaid(prepared))
    const cmd={questId:id,retireUrl:'/magica/index.html',resultUrl:'/magica/index.html#/QuestResult/'+result,questLoop:false}
    const start=(h,extra={})=>h.ctx.__mgNativeQuest482('game:271,'+JSON.stringify({...cmd,...extra}))
    assert(!start(run,{questLoop:true}))
    assert(!start(run,{resultUrl:'/magica/index.html#/QuestResult'}))
    assert(!start(run,{questId:'other'}))
    assert(!run.ctx.__mgResumeQuest32(id))
    assert(start(run))
    const body=JSON.stringify({userQuestBattleResultId:id})
    await assert.rejects(run.g.questAPI(api+'result/send',body,prepared))
    if(questBattleId===1011011){
      const interrupted=open(new Map(bank))
      assert(start(interrupted))
      interrupted.g.questAPI=async()=>{throw Error('lost native/get')}
      await assert.rejects(interrupted.ctx.__mgBattleAPI(api+'get',body),/lost native/)
      assert.equal(interrupted.location.hash,'#/TopPage')
      assert.equal(interrupted.sent.at(-1),'game:272')
      assert(interrupted.g.checkPreparation().preparationOnly)
      await interrupted.opening()
      assert.equal(interrupted.location.href,'#/QuestBattleSelect/101101/TU010')
    }
    const get=()=>run.ctx.__mgBattleAPI(api+'get',body)
    const [one,two]=await Promise.all([get(),get()])
    assert.equal(one,two)
    const first=JSON.parse(one)
    assert.equal(first.body.battleType,'TUTORIAL')
    run=open(bank)
    const paid=run.g.checkPreparation()
    assert(run.g.tutorial68(paid)&&!paid.preparationOnly)
    assert(!run.g.ordinaryPaid(paid))
    assert.equal(run.post('quest/start',request).userQuestBattleResultList[0].id,id)
    assert(start(run))
    const native=JSON.parse(await run.ctx.__mgBattleAPI(api+'get',body)).body
    assert.deepEqual(native.waveList,first.body.waveList)
    const report={userQuestBattleResultId:id,result:'SUCCESSFUL',totalWave:native.waveList.length,totalTurn:4,continueNum:0,
      clearTime:5,killNum:native.waveList.reduce((n,w)=>n+w.enemyList.filter(x=>!x.posBody).length,0),deadNum:0,turnList:[],
      waveList:native.waveList.map(()=>({totalDamage:0,mostDamage:0})),
      playerList:native.playerList.map(p=>({...p,hpRemain:p.hp,mpRemain:0}))}
    for(const key of ['Fire','Water','Timber','Light','Dark','Void','Skill'])report['totalDamageBy'+key]=0
    if(questBattleId===1011011){
      const failed=open(new Map(bank))
      assert(start(failed))
      await failed.ctx.__mgBattleAPI(api+'get',body)
      failed.location.hash='#/QuestBackground'
      failed.ctx.__mgBackground47(failed.app)
      const fail=JSON.parse(await failed.ctx.__mgBattleAPI(api+'result/send',JSON.stringify({
        ...report,result:'FAILED',failedType:'RETIRE',killNum:0
      })))
      assert.equal(fail.body.userQuestBattleResultList[0].questBattleStatus,'FAILED')
      failed.location.hash='#/QuestResult/'+result
      failed.resultView.fetch(result)
      await failed.resultView.init()
      assert.equal(failed.location.hash,'#/TopPage')
      assert.equal(failed.g.tutorialId68(),battle)
      assert(!failed.state().userQuestBattleList.find(x=>x.questBattleId===questBattleId).cleared)
      assert.notEqual(failed.post('quest/start',request).userQuestBattleResultList[0].id,id)
    }
    run.location.hash='#/QuestBackground'
    const app={}
    run.ctx.__mgBackground47(app)
    const send=()=>run.ctx.__mgBattleAPI(api+'result/send',JSON.stringify(report))
    const replies=await Promise.all([send(),send()])
    assert.equal(replies[0],replies[1])
    assert.equal(JSON.parse(replies[0]).status,200)
    run.location.hash='#/QuestResult/'+result
    run.ctx.__mgQuestRoute481()
    run.ctx.__mgBindResult46(app)
    assert.equal(app.questNativeResponse.userQuestBattleResultList[0].questBattleStatus,'SUCCESSFUL')
    run.ctx.__mgShown47(app.questNativeResponse)
    run=open(bank)
    assert.equal(run.g.tutorialId68(),result)
    assert.equal(run.g.checkPreparation(),null)
    assert(run.state().userQuestBattleList.find(x=>x.questBattleId===questBattleId).cleared)
    await run.g.register68(next)
    if(next==='TU310')checkMainQuest()
  }
  await run.g.register68('TU520')
  const cardId=catalog.gacha.schedule.selectableCharaList[0].defaultCardId
  const choose={gachaScheduleId:98,gachaBeanKind:'SELECTABLE_TUTORIAL',cardId}
  const stones=()=>run.state().userItemList.find(x=>x.itemId==='PRESENTED_MONEY').quantity
  const before=stones()
  const first=run.post('gacha/draw',choose)
  run=open(bank)
  assert.equal(run.g.tutorialId68(),'TU550')
  assert.deepEqual(run.post('gacha/draw',choose),first)
  assert.equal(stones(),before-25)
  await run.g.register68('TU560')
  await assert.rejects(run.g.register68('TU997'))
  const deck=run.state().userDeckList.find(x=>x.deckType===11),card=run.state().userCardList.find(x=>x.cardId===cardId)
  run.post('userDeck/save',{deckType:11,formationSheetId:deck.formationSheetId,userCardIds:[deck.userCardId1,card.id],
    questPositionIds:[5,4],questPositionHelper:3,episodeUserCardId:deck.userCardId1})
  await run.g.register68('TU997')
  run=open(bank)
  assert.equal(run.g.tutorialId68(),null)
  checkMainQuest()
  assert.equal(run.post('page/MyPage',{value:['user','gameUser']}).user.tutorialId,'TU997')
  console.log('V68 new slot, direct opening/resume, 5 CN tutorial battles, receipts, draw, formation and home passed')
}
play().catch(e=>{console.error(e);process.exitCode=1})
