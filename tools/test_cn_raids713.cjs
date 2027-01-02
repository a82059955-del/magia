// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_raids713.cjs <staged www/magica>
'use strict'
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const {create,cut,cc,profile,now,r,src,api,path}=require('./test_cn_special50.cjs')
const read=rel=>fs.readFileSync(path+'/js/'+rel+'.js','utf8')
const P=r('./profiles')
const periods=Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(cc)
const dates=Function('require',cut(src,'function activityDates7112(','async function activity71(')+'return activityDates7112')(r)
const formation=read('formation/FormationQuest'),deck=read('formation/DeckFormationUtil')
const common=read('_common/backboneCommon'),top=read('event/singleraid/EventSingleRaidTop')
const howa=read('event/accomplish/EventAccomplishTop')
for(const page of [formation,deck,common,top,howa])new Function(page)
const cases=[
  [1008,'offlineDaze1008'],[1015,'offlineBell1015'],[1023,'offlineCross1023'],
  [1061,'offlineBell1061'],[1063,'offlineNanohaFirst'],[1065,'offlineRebel1065'],
  [1072,'offlineCross1072'],[1075,'offlineRumorsFirst'],[1096,'offlineNanohaRerun'],
  [1101,'offlineRebel1101'],[1102,'offlineLegendFirst'],[1109,'offlineDaze1109'],
  [1122,'offlineRumorsReplay'],[1123,'offlineMemorableFlower'],
  [1129,'offlineDependenceBlue'],[1158,'offlineLegendRerun']
]
assert.deepEqual(periods.filter(x=>x.kind==='单人讨伐').map(x=>x.id).sort(),cases.map(x=>x[0]))
const adventure='userQuestAdventure/regist'
// The small special50 harness uses a plain Map. Match the production
// store's write counter so a paid restart invalidates the one-second cache.
function game(...args){
  const x=create(...args),dispatch=x.ctx.session.dispatch.bind(x.ctx.session)
  x.ctx.session.dispatch=(...params)=>{
    const head=x.data.get('off3_progress_head'),reply=dispatch(...params)
    if(head!==x.data.get('off3_progress_head'))x.ctx.writes57++
    return reply
  }
  return x
}
function slot(id,kind='progress',when='first'){
  const e=periods.find(x=>x.id===id),p=kind==='progress'?structuredClone(profile):P.createInitial(cc,kind,now)
  if(kind==='new'){delete p.nativePrologue;p.state.user.tutorialId='TU997'}
  p.contentClock={version:1,mode:'historical',anchor:e[when],selectedAt:now-46000}
  const x=game(p)
  x.request=(url,args,status=200)=>{
    const reply=x.ctx.session.dispatch(args?'POST':'GET','/magica/api/'+url,JSON.stringify(args||{}))
    assert.equal(reply.status,status,id+' '+url+' '+reply.body.errorCode)
    return reply.body
  }
  return Object.assign(x,{p})
}
// Merge exactly as the shipped Backbone common code does, including missing
// rows. Both quest pages below dereference the section via findWhere().
function collection(){
  const models=[]
  return {models,findWhere:query=>models.find(m=>Object.keys(query).every(k=>m.get(k)===query[k])),
    add(data){models.push({get:k=>data[k],toJSON:()=>data,clear(){data={}},set(v){data=v}})}}
}
function model(uid,q,ctx){
  const app={questBattleModel:{questType:'SINGLERAID',eventId:q.eventId,questBattle:q},hasModel:()=>true,
    storage:{gameUser:{get:()=>uid},userSectionList:collection(),userQuestBattleList:collection()}}
  vm.runInNewContext('(function(a,q){'+cut(common,'a.responseSetStorage=function(b){','a.refreshStorage=function()')+'})',ctx)(app,{each:(arr,cb)=>arr.forEach(cb)})
  return app
}
function route(x,app,reply,legacy){
  let called=false
  const command={setWebView(){},startQuest(questId,urls){
    called=true
    assert.equal(urls.retireUrl,'/magica/index.html#/EventSingleRaidTop/'+app.questBattleModel.questBattle.questBattleId)
    assert.equal(urls.resultUrl,'/magica/index.html#/QuestResult')
    assert(x.ctx.nativeQuest32('game:271,'+JSON.stringify({...urls,questId,questLoop:false})))
  }}
  const code=legacy?cut(formation,'K=function(b){a.acpTimeCure',',S=function(b,c,d,h)'):
    cut(deck,'I=function(c){a.acpTimeCure',';t.prototype.dungeonMapStartFunc=')
  const send=Function('window','a','g','h','B','y','z','u','return '+code)(x.ctx,app,command,command,
    {getIsPuellaHistoriaInfo:()=>({})},{getIsScene0Info:()=>({})},{getAfterBattleUrl:()=>({})},{getPageJson:()=>({})})
  const ajax=(legacy?formation:deck).match(/a\.linkList\.questStart,d,(function\(reply\)\{[^}]+\})/)[1]
  Function('window','a','l','r','return '+ajax)(x.ctx,app,send,send)(reply)
  assert(called)
}
function reports(id,ref,payload,damage=1000){
  const waves=payload.waveList
  // Jeanne's nine linked cells are one boss. This fixture survives the
  // third round and credits 1000 damage without declaring a boss kill.
  const kills=[1102,1158].includes(id)?0:waves.reduce((n,w)=>n+w.enemyList.filter(x=>!x.posBody).length,0)
  const report={...ref,result:'SUCCESSFUL',rateHp:100,totalTurn:3,totalWave:waves.length,killNum:kills,
    continueNum:0,clearTime:5,deadNum:0,turnList:[],waveList:waves.map(()=>({totalDamage:damage,mostDamage:damage})),
    playerList:payload.playerList.map(player=>({...player,hpRemain:player.hp,mpRemain:0}))}
  for(const kind of ['Fire','Water','Timber','Light','Dark','Void','Skill'])report['totalDamageBy'+kind]=0
  report.totalDamageByFire=damage*waves.length
  return JSON.stringify(report)
}
function pointStory(request,{adventureId,sectionId,ticket}){
  for(const offlineNanohaStoryAction of ['prepare','played']){
    const reply=request(adventure,{adventureId,sectionId,offlineNanohaStoryTicket:ticket,offlineNanohaStoryAction})
    assert(reply.offlineNanohaStoryPrepared||reply.offlineNanohaStoryPlayed)
  }
}
function firstOffer(id,key,page,request){
  const map=page[key]
  if(id===1096)pointStory(request,map.points[0].startStory)
  let seq=map.localSequence
  for(let n=0;seq&&n<3;n++){
    const reply=request(adventure,{adventureId:seq.story,offlineRumorsTicket:seq.ticket})
    assert.equal(reply.offlineRumorsPlayed,seq.story)
    seq=reply.offlineRumorsReady?null:request('page/EventSingleRaidTop')[key].localSequence
  }
  assert(!seq)
  const next=v=>v.offlineLegendAction||v.offlineFlowerAction||v.offlineBlueFirstAction
  let action=next(page)
  for(let n=0;action&&action.stage!=='formation'&&n<3;n++){
    const ticket=id===1129?(action.stage==='opening'?'offlinePlaybackTicket':'offlineBluePointTicket'):
      id===1123?'offlineFlowerTicket':'offlineLegendTicket'
    const args={adventureId:action.storyId,[ticket]:action.ticket}
    action=next(request(adventure,args))
    assert(action)
  }
  if(action)assert.equal(action.stage,'formation')
  return map.firstFormationQuest||map.openingFormation||map.firstSupportPreview?.questBattle||
    page.offlineDazeFirstHelpers?.quest||map.firstHelpers?.quest||action?.quest||action?.ranks?.[0]
}
async function run(id,key){
  const x=slot(id),{request,p,g,ctx}=x
  const home=request('page/MyPage')
  assert.equal(home.cnHistoricalSelectionWindow.eventId,id)
  const page=request('page/EventSingleRaidTop')
  assert.equal(page[key].eventId,id)
  assert(top.includes(key))
  if(id===1015){
    assert.equal(page[key].readOnly,true)
    assert(!page[key].firstFormationQuest)
    assert(!x.snapshot().battleSession)
    return
  }
  const q=firstOffer(id,key,page,request)
  assert(q&&q.eventId===id,'missing offer '+id)
  const supportArgs={_offlineSupportQuestId:q.questBattleId,value:[],strUserIds:null}
  if(q.npcHelpId)supportArgs.strNpcHelpIds=String(q.npcHelpId)
  const support=request('page/SupportSelect',supportArgs)
  // 1061 includes the section on quest/start only. The CN ajaxPost
  // callback does not merge it as pageModelGet would.
  assert.equal(!!support.userSectionList?.some(v=>v.sectionId===q.sectionId&&v.section?.eventId===id),id!==1061,id)
  assert(!support.userQuestBattleList?.some(v=>v.questBattleId===q.questBattleId))
  const before=x.snapshot(),st=before.state
  assert(!st.userSectionList.some(v=>v.sectionId===q.sectionId))
  assert(!st.userQuestBattleList.some(v=>v.questBattleId===q.questBattleId))
  const helper=Object.values(cc.battle.localHelpers).find(h=>P.localSupportAccess(st,cc,h,page.currentTime))
  assert(support.supportUserList.some(v=>v.userId===helper.userId))
  const args={questBattleId:q.questBattleId,deckType:11,helperUserId:helper.userId,helperUserCardId:helper.userCardId}
  const reply=request('quest/start',args),rec=reply.userQuestBattleResultList[0]
  if(id===1061)assert(reply.userSectionList.some(v=>v.sectionId===q.sectionId))
  assert(reply.section713)
  assert.equal(rec.questBattleId,q.questBattleId)
  const app=model(p.state.gameUser.userId,q,ctx)
  if(id%2===0){
    // Warm path retains the read-only section from SupportSelect. The
    // transition must also work after dropping that transient projection.
    ctx.warm=JSON.stringify({userSectionList:support.userSectionList})
    app.responseSetStorage(vm.runInNewContext('JSON.parse(warm)',ctx))
  }
  const initialSize=app.storage.userSectionList.models.length
  assert.equal(g.bindRaid713(app,{...reply,userQuestBattleResultList:[{...rec,id:'stale'}]}),false)
  assert.equal(app.storage.userSectionList.models.length,initialSize)
  assert(!x.snapshot().battleSession.startResponse.section713)
  route(x,app,reply,id===1008)
  assert.equal(app.storage.userSectionList.models[0].get('section').questType,'SINGLERAID')
  assert.equal(app.storage.userQuestBattleList.models[0].get('cleared'),false)
  ctx.location.hash='#/QuestBackground'
  ctx.__mgBackground47(app)
  const ref={userQuestBattleResultId:rec.id}
  const read=y=>y.ctx.__mgBattleAPI(api+'get',JSON.stringify(ref))
  const native=JSON.parse(await read(x))
  assert.equal(native.status,200,native.body.errorCode)
  assert.equal(native.body.scenario.questType,'SINGLERAID')
  assert.equal(g.checkPreparation().canAbandon,true)
  assert.equal(g.bindRaid713(app,reply),false)
  const report=reports(id,ref,native.body)
  // Real CN92 envelopes have no failedType or explicit battle ID.
  // Branch from the paid snapshot so no test can consume the next attempt.
  for(const wipe of [false,true]){
    const exit=game(null,x.data),early=exit.ctx,markers=[]
    early.__mgStory18=(phase,name)=>markers.push(name)
    early.location.hash='#/QuestBackground'
    assert(early.__mgResumeQuest32(rec.id))
    early.__mgBackground47(model(rec.userId,q,early))
    await early.__mgReady46()
    assert.equal(JSON.parse(await read(exit)).status,200)
    const failed={...JSON.parse(reports(id,ref,native.body,0)),userQuestBattleResultId:'',
      result:'FAILED',totalTurn:1,totalWave:1,killNum:0,waveList:[{totalDamage:0,mostDamage:0}]}
    // The Nanoha objective additionally requires a per-instance ledger.
    if(id===1096)failed.enemyList=native.body.waveList[0].enemyList.map(
      ({enemyKey,hpStart})=>({enemyKey,hpRemain:hpStart}))
    if(wipe){
      failed.deadNum=failed.playerList.length
      failed.rateHp=0
      for(const row of failed.playerList)row.hpRemain=0
    }
    const submit=body=>early.__mgBattleAPI(api+'result/send',JSON.stringify({param:JSON.stringify(body)}))
    if(id===1122&&!wipe){
      assert.equal(JSON.parse(await submit({...failed,failedType:'INVALID'})).status,409)
      assert(exit.snapshot().battleSession)
    }
    const [one,two]=await Promise.all([submit(failed),submit(failed)])
    assert.equal(one,two)
    const reply=JSON.parse(one)
    assert.equal(reply.status,200,id+' FAILED '+reply.body.errorCode)
    assert(markers.includes('271_failed7118_'+(wipe?'GAMEOVER':'RETIRE')))
    assert.equal(reply.body.userQuestBattleResultList[0].questBattleStatus,'FAILED')
    assert(!exit.snapshot().battleSession)
    assert(!exit.snapshot().state.userQuestBattleList.some(v=>v.questBattleId===q.questBattleId&&v.cleared))
  }
  // Recreate the WK context and both empty Backbone collections. The
  // service alone returning the same waves missed the cold-start defect.
  {
    const resume=game(null,x.data),cold=model(rec.userId,q,resume.ctx)
    delete cold.questBattleModel
    assert(resume.ctx.__mgResumeQuest32(rec.id))
    resume.ctx.__mgBackground47(cold)
    await resume.ctx.__mgReady46()
    assert.equal(resume.sent.length,1,id+' must start once')
    assert.equal(cold.questBattleModel.questType,'SINGLERAID',id)
    assert.equal(cold.storage.userSectionList.findWhere({sectionId:q.sectionId}).get('section').eventId,id)
    assert.equal(cold.storage.userQuestBattleList.findWhere({questBattleId:q.questBattleId}).get('userId'),rec.userId)
    assert.equal(resume.g.bindRaid713(cold,reply,0),false)
    assert.deepEqual(JSON.parse(await read(resume)).body,native.body)
    assert.deepEqual(resume.snapshot().state.userStatusList,x.snapshot().state.userStatusList)
    assert(!resume.snapshot().battleSession.startResponse.section713)
    if(id===1075||id===1122){
      const result=JSON.parse(await resume.ctx.__mgBattleAPI(api+'result/send',report))
      assert.equal(result.status,200,id+' resumed '+result.body.errorCode)
      assert(!resume.snapshot().battleSession)
      assert.equal(resume.snapshot().state.userQuestBattleList.find(v=>v.questBattleId===q.questBattleId).clearCount,1)
    }
  }
  const send=()=>ctx.__mgBattleAPI(api+'result/send',report)
  const [a,b]=await Promise.all([send(),send()])
  assert.equal(a,b)
  const res=JSON.parse(a)
  assert.equal(res.status,200,id+' '+res.body.errorCode)
  assert.equal(res.body.resultCode,'success')
  ctx.location.hash='#/QuestResult'
  ctx.__mgQuestRoute481()
  ctx.__mgBindResult46(app)
  assert.equal(app.questNativeResponse.userQuestBattleResultList[0].questBattleStatus,'SUCCESSFUL')
  assert.equal(app.questNativeResponse.userSectionList.find(v=>v.sectionId===q.sectionId).section.questType,'SINGLERAID')
  assert.equal(x.snapshot().state.userQuestBattleList.find(v=>v.questBattleId===q.questBattleId).clearCount,1)
  assert(!x.snapshot().battleSession)
  assert(!g.checkPreparation())
  const back=request('page/EventSingleRaidTop')
  assert.equal(back[key].eventId,id)
  if(id===1075||id===1122){
    const first=page[key].localSequence.story,after=back[key].localSequence
    assert.equal(after.stage,'after')
    const archive=()=>request('page/StoryCollection').eventStoryList.find(e=>e.eventId===id)
    const opened=()=>archive().storyList.filter(s=>s.isOpen).map(s=>s.storyIds)
    assert.deepEqual(opened(),[first])
    request(adventure,{adventureId:after.story,offlineRumorsTicket:after.ticket})
    const before=x.snapshot().state.userQuestAdventureList
    assert.deepEqual(opened(),[first,after.story])
    assert.equal(archive().storyList.length,48)
    assert.deepEqual(x.snapshot().state.userQuestAdventureList,before)
  }
  const period=periods.find(row=>row.id===id),profileAfter=x.snapshot()
  const times=dates(period,profileAfter)
  assert.equal(times.first,period.first+46000,id+' activity clock')
  assert(times.last<=period.to&&times.last>=times.first)
  if(id===1075||id===1122){
    const edition=id===1075?1122:1075,other=periods.find(row=>row.id===edition)
    assert.equal(dates(other,profileAfter).first,other.first)
    const before=structuredClone(profileAfter)
    const at=ms=>{
      const state=structuredClone(profileAfter)
      state.contentClock={version:1,mode:'historical',anchor:ms,selectedAt:now}
      return game(state).ctx.session.dispatch('GET','/magica/api/page/EventSingleRaidTop','{}').body[key]
    }
    assert(!at(period.first).firstFormationQuest)
    assert.equal(at(times.first).firstFormationQuest.questBattleId,q.questBattleId)
    assert.deepEqual(profileAfter,before)
  }
  if(id===1096)continue1096(x,app,args)
  console.log('raid',id,q.questBattleId,'passed')
}
function continue1096({ctx,g,request},app,args){
  const map=()=>request('page/EventSingleRaidTop').offlineNanohaRerun
  for(const [questBattleId,count] of [[5096021,32000],[5096041,5],[5096042,13],[5096043,20]]){
    const point=map().points.find(v=>v.sectionId===Math.trunc(questBattleId/10))
    const story=point.afterStory||point.startStory
    if(story)pointStory(request,story)
    const cap=map(),offers=[cap.secondFormation,cap.area21Formation,...(cap.area21Upper||[])]
    const q=offers.find(v=>v?.questBattleId===questBattleId)
    assert(q,'missing 1096 formation '+questBattleId)
    app.questBattleModel.questBattle=q
    const start=request('quest/start',{...args,questBattleId})
    assert(start.section713&&g.bindRaid713(app,start))
    const ref={userQuestBattleResultId:start.userQuestBattleResultList[0].id}
    const payload=request('quest/native/get',ref)
    const result=request('quest/native/result/send',JSON.parse(reports(1096,ref,payload,32000)))
    assert.equal(result.offlineNanoha1096Result.count,count)
    ctx.change=JSON.stringify({userQuestBattleList:result.userQuestBattleList})
    app.responseSetStorage(vm.runInNewContext('JSON.parse(change)',ctx))
  }
  const rows=app.storage.userQuestBattleList.models.filter(v=>v.get('sectionId')===509604)
  assert.deepEqual(rows.map(v=>v.get('questBattleId')),[5096041,5096042,5096043])
  assert(rows.every(v=>v.get('clearCount')===1))
}
function intro(){
  assert(howa.includes('offlineHowaTicket'))
  const page='page/EventAccomplishTop'
  assert(!slot(1019).request(page).offlineHowahowa.entry)
  for(const when of ['first','last']){
    const {request,snapshot}=slot(1019,'new',when)
    const cap=request(page).offlineHowahowa
    assert(cap.readOnly&&cap.normal===50&&cap.challenge===(when==='first'?100:110))
    const before=snapshot(),key=cap.entry.ticket
    const send=(offlineHowaAction,status)=>request(adventure,{adventureId:'501901-0',offlineHowaAction,offlineHowaTicket:key},status)
    send('played',409)
    send('prepare')
    assert.deepEqual(snapshot(),before)
    send('played')
    send('played',409)
    const after=snapshot()
    assert.equal(after.state.userQuestAdventureList.filter(v=>v.adventureId==='501901-0').length,1)
    assert.deepEqual(after.state.userSectionList,before.state.userSectionList)
    assert.deepEqual(after.state.userQuestBattleList,before.state.userQuestBattleList)
    assert(!request(page).offlineHowahowa.entry)
  }
}
;(async()=>{
  for(const pair of cases)await run(...pair)
  intro()
  console.log('V71.3 16 raid maps, 15 first battles, all 5 raids for 1096, 1019 intro and read-only phases passed')
})().catch(e=>{console.error(e);process.exitCode=1})
