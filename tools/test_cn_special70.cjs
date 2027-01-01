// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_special70.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {create,cut,cc,profile,now,r,boot,src,api,path}=require('./test_cn_special50.cjs')
const read=file=>fs.readFileSync(path+'/'+file,'utf8')
const B=r('./battle'),F=r('./mirror-finale'),settle=r('./settlement')
const page=Function(cut(src,'function museumRecoveryIdentity(','function paidExitProfile(')+
    cut(src,'function pageForBattle50(','function pendingRecovery(')+'return pageForBattle50')()
const id='offline-progress-1',stamp='2023/01/01 00:00:00'
function makeProfile(){
 const p=structuredClone(profile),userId=p.state.gameUser.userId
 for(const sectionId of [103304,103305]){
   p.state.userSectionList.push({sectionId,userId,cleared:false,canPlay:true,createdAt:stamp})
   for(const q of Object.values(cc.tables.questBattle).filter(x=>x.sectionId===sectionId&&x.questBattleType==='NORMAL')){
     const cleared=q.questBattleId<1033044
     p.state.userQuestBattleList.push({questBattleId:q.questBattleId,userId,cleared,clearCount:+cleared,
       rewardDone:cleared,maxDamage:0,createdAt:stamp,missionStatus1:'NON_CLEAR',missionStatus2:'NON_CLEAR',missionStatus3:'NON_CLEAR'})
   }
 }
 for(let deckType=101;deckType<=105;deckType++){
   const deck={...p.state.userDeckList.find(x=>x.deckType===11),deckType}
   delete deck.questPositionHelper
   p.state.userDeckList.push(deck)
 }
 return p
}
function start(p,questBattleId,deckType=11){
 const d=cc.battle.quests[questBattleId],args={questBattleId,deckType}
 if(d.localSupportIds){
   const helperUserId=d.localSupportIds[0],helper=cc.battle.localHelpers[helperUserId]
   Object.assign(args,{helperUserId,helperUserCardId:helper.userCardId})
 }
 return B.start({profile:p},cc,args,stamp,id,now,()=>.1)
}
function teams(){
 const p=makeProfile(),admit=(i,deckType=i===6?11:100+i)=>
   F.admit(p,cc,{questBattleId:1033050+i,deckType},i!==6)
 assert.throws(()=>admit(1),/not_available/)
 p.state.gameUser.isWhcmClear=true // previously cleared save fixture
 const q=F.context(p.state,cc,false)
 assert.throws(()=>admit(1,102),/wrong_deck/)
 assert.throws(()=>admit(5),/locked/)
 assert.throws(()=>admit(6),/locked/)
 const a=start(p,1033051,101).profile.battleSession
 assert.equal(page(a,cc),'SECONDPARTLAST')
 assert(!page({...a,usedAp:1},cc))
 assert(!page({...a,record:{...a.record,deckType:102}},cc))
 Object.assign(q[0],{cleared:true,clearCount:1,genericValue:'CONQUERED'})
 assert.throws(()=>admit(2),/occupied_member/)
 const release=()=>F.release(p,cc,{questBattleId:1033051},(_,rows)=>rows)
 assert(release().changed)
 assert(!release().changed)
 assert(q[0].cleared&&q[0].clearCount===1&&q[4].genericValue==='LOCK')
 admit(2)
 for(const row of q.slice(0,5))Object.assign(row,{cleared:true,clearCount:1,genericValue:'CONQUERED'})
 assert.throws(release,/not_occupied/)
 admit(6)
 assert(!page(start(p,1033056).profile.battleSession,cc))
 console.log('five-team lock, release, card occupancy and final quest routing passed')
}
function report(payload){
 const data={userQuestBattleResultId:id,result:'SUCCESSFUL',totalWave:payload.waveList.length,
   totalTurn:3,continueNum:0,clearTime:5,killNum:0,deadNum:0,turnList:[],
   waveList:payload.waveList.map(()=>({totalDamage:0,mostDamage:0})),
   playerList:payload.playerList.map(p=>({...p,hpRemain:p.hp,mpRemain:0}))}
 for(const key of ['Fire','Water','Timber','Light','Dark','Void','Skill'])data['totalDamageBy'+key]=0
 return data
}
async function survival(){
 const tx=start(makeProfile(),1033044),a=tx.profile.battleSession
 assert.equal(page(a,cc),'SECONDPARTLAST')
 assert(!page({...a,rewardPlan:{}},cc))
 assert(!page({...a,native:{...a.native,battleType:'QUEST'}},cc))
 const {g,ctx,app,data,snapshot}=create(tx.profile)
 const prepared=g.checkPreparation()
 assert.equal(prepared.page50,'SECONDPARTLAST')
 const req={questId:id,retireUrl:'/magica/index.html#/MainQuest',questLoop:false,resultUrl:'/magica/index.html#/QuestResult'}
 const row=a.startResponse.userQuestBattleResultList[0]
 ctx.__mgFormation70({...row,id:'wrong'},req)
 assert(!ctx.nativeQuest32('game:271,'+JSON.stringify(req)))
 ctx.__mgFormation70(row,req)
 assert.equal(req.resultUrl,'/magica/index.html#/SecondPartLastRouter/forceLoseBattle/1033044')
 assert(ctx.nativeQuest32('game:271,'+JSON.stringify(req)))
 ctx.location.hash='#/QuestBackground'
 ctx.__mgBackground47(app)
 const body=JSON.stringify({userQuestBattleResultId:id})
 const first=JSON.parse(await ctx.__mgBattleAPI(api+'get',body))
 assert.equal(first.status,200,first.body.errorCode)
 assert.equal(first.body.battleType,'NO_WIN_ACTION')
 const entered=g.checkPreparation()
 assert(entered.canAbandon&&!entered.preparationOnly)
 assert.equal(entered.page50,'SECONDPARTLAST')
 const active=snapshot().battleSession,goal=report(first.body)
 assert.throws(()=>settle.validateResult(active,{...goal,totalTurn:2}),/incomplete_victory/)
 assert.throws(()=>settle.validateResult(active,{...goal,totalTurn:4}),/survival_turn/)
 settle.validateResult(active,goal)
 const resume=create(null,data)
 assert(resume.ctx.__mgResumeQuest32(id))
 await resume.ctx.__mgReady46()
 assert.equal(JSON.parse(resume.sent[0].slice(9)).resultUrl,req.resultUrl)
 const next=JSON.parse(await resume.ctx.__mgBattleAPI(api+'get',body))
 assert.equal(next.status,200,next.body.errorCode)
 assert.deepEqual(next.body.waveList,first.body.waveList)
 const restored=resume.g.checkPreparation()
 assert.throws(()=>resume.g.abandonPaid(id,1033044,entered.recoveryEpoch,true))
 resume.g.abandonPaid(id,1033044,restored.recoveryEpoch,true)
 assert(!resume.g.checkPreparation())
 assert.deepEqual(resume.snapshot().state.userStatusList,snapshot().state.userStatusList)
 const send=()=>ctx.__mgBattleAPI(api+'result/send',JSON.stringify(goal))
 const [one,two]=await Promise.all([send(),send()])
 assert.equal(one,two)
 const reply=JSON.parse(one)
 assert.equal(reply.status,200,reply.body.errorCode)
 assert.equal(reply.body.resultCode,'success')
 assert.equal(g.readResult48().kind,'SECONDPARTLAST')
 console.log('three-turn survival, paid resume, exit and duplicate settlement passed')
}
function maps(){
 const sent=[],listeners={},ctx={location:{hash:'#/EventStoryRaidTop'},diagnostics56:false,cnPost:c=>sent.push(c),
   addEventListener:(name,f)=>listeners[name]=f,document:{head:{append(){}},createElement(){return {isConnected:true,remove(){}}}}}
 ctx.window=ctx
 vm.runInNewContext(cut(boot,'  let displayCount=0','  const files =')+
   cut(read('entry.js'),'const mgDisplay20=','function mgImage20(')+'window.display=mgDisplay20',ctx)
 const cmd=(op,arg)=>ctx.display('game:'+op+(arg?','+JSON.stringify(arg):''))
 const grid={mapWidth:900,mapHeight:850,pointList:[{pointId:1}]}
 for(const op of [386,394,398,1005,1006,1007,1008,1009])assert(!ctx.__mgDisplay20('game:'+op+',{}'))
 cmd(381,{...grid,pointList:12})
 cmd(371,{questList:[]})
 cmd(385,{enable:true})
 assert.equal(sent.length,0)
 cmd(381,grid)
 cmd(382)
 cmd(395,{hp:50,hpStart:70,state:'ALIVE'})
 cmd(5,[{identifier:0,clientX:24,clientY:80}])
 ctx.location.hash='#/MyPage'
 listeners.hashchange()
 cmd(385,{enable:true})
 cmd(384)
 assert.deepEqual(sent.map(c=>Number(c.split(',')[0].slice(5))),[381,382,395,5,396,384])
 for(const [route,op,payload,pop] of [['EventRaidTop',363,{...grid,enemyList:[],bossList:[]},364],
   ['EventDungeonMap',391,grid,392],['EventBranchTop',371,{questList:[]},373],['EventSingleRaidTop',381,grid,384]]){
   ctx.location.hash='#/'+route
   cmd(op,payload)
   assert(sent.at(-1).startsWith('game:'+op+','))
   cmd(pop)
   assert.equal(sent.at(-1),'game:'+pop)
 }
 console.log('raid, Last Magia, dungeon, branch map ownership and CN command checks passed')
}
function raidExit(){
 for(const [sectionId,bank] of [[519810,'historicalPillar1198'],[521710,'walpurgis1217']]){
   const questBattleId=sectionId*10+4,p=structuredClone(profile),userId=p.state.gameUser.userId
   p.state.userSectionList.push({sectionId,userId,cleared:false,canPlay:true,createdAt:stamp})
   p.state.userQuestBattleList.push({questBattleId,userId,cleared:false,clearCount:0,rewardDone:false,maxDamage:0,
      createdAt:stamp,missionStatus1:'NON_CLEAR',missionStatus2:'NON_CLEAR',missionStatus3:'NON_CLEAR'})
   const deck={...p.state.userDeckList.find(x=>x.deckType===11),deckType:111}
   delete deck.questPositionHelper
   p.state.userDeckList.push(deck)
   const tx=start(p,questBattleId,111)
   const paid=B.get(tx,cc,{userQuestBattleResultId:id},now).profile
   const raid={eventId:paid.battleSession.quest.eventId,userId,totalDevotionPoint:120,bossDamage:27,
      beatFollowerNum1:0,beatFollowerNum2:0,beatFollowerNum3:0,useBreakPointCount:1,isUseBreak:true,createdAt:stamp}
   paid[bank]={version:1,userId,stamps:[],stampList:[],raid}
   const {g,ctx,snapshot}=create(paid),row=g.checkPreparation(),urls={resultUrl:'/magica/index.html#/QuestResult'}
   assert.equal(row.page50,'PUELLA_RAID')
   ctx.__mgFormation70({id,questBattleId},urls)
   assert.equal(urls.resultUrl,'/magica/index.html#/'+(sectionId===519810?'PuellaHistoriaGroup':'EventWalpurgis')+'RaidQuestResultMainBoss')
   g.abandonPaid(id,questBattleId,row.recoveryEpoch,true)
   assert.deepEqual(snapshot()[bank].raid,{...raid,isUseBreak:false})
 }
 console.log('1198/1217 main boss routes, raid boost consumption and paid exit passed')
}
function views(){
 if(!fs.existsSync(path+'/js/quest/puellaHistoria/MirrorPartsView.js'))return
 const _=require(path+'/js/libs/underscore-min.js')
 const app={cgti:'tap',isScrolled:()=>false,displayWidth:1024,ua:{}}
 const command={changeBg(){},startSe(){}},backbone={View:{extend:x=>x}}
 function open(file,...args){
   let view
   vm.runInNewContext(read('js/'+file+'.js'),{define:(_,fn)=>{view=fn(...args)},localStorage:{getItem:()=>null}})
   return view
 }
 const mirror='quest/puellaHistoria/',tap=(method,ctx,dataset)=>method.call(ctx,{preventDefault(){},currentTarget:{dataset}})
 const view=open(mirror+'MirrorPartsView',_,backbone,app,{},command,read('template/'+mirror+'MirrorParts.html'))
 view.model={mirrorInfoList:[{id:1,overview:{title:'<era>'},sectionId:55,isClear:true},
                            {id:2,overview:{title:'none'},sectionId:0}],soulInfo:{openNum:2}}
 let html,clicked
 view.$el={html:s=>html=s}
 view.initialize({commonStoryInfo:{sectionInfoList:[]},CreateModel:{isCommonStoryLastAlreadyWatch:()=>false}})
 view.render()
 assert(html.includes('&lt;era&gt;')&&html.includes('disabled')&&!html.includes('<era>'))
 view.tapMirror=o=>clicked=o.id
 tap(view.events()['tap .mgMirror70'],view,{id:'1'})
 assert.equal(clicked,1)
 let unlocked=0
 view.setOpenStoryPopup=()=>++unlocked
 view.open70()
 view.open70()
 assert.equal(unlocked,1)
 for(const name of [mirror+'lastBattle/','event/EventWalpurgis/']){
   const popups={},report={},model={questInfo:{questInfoList:{subBossList:[{}],boss:{questBattle:{}}}},
     nativeModel:{hp:30},bossUseItem:{item:{name:'x'},quantity:25}}
   class Popup{constructor({model}){this.model=model}}
   const service={getStampList:({callback})=>callback({res:{stampList:[]}}),
     getAttackInfoList:({callback})=>callback({res:{damageList:[{userName:'A',damage:30}]}})}
   const raid=open(name+'parts/GroupRaid/NativeMain',_,backbone,app,{},command,service,
     read('template/'+name+'GroupRaidNativeParts.html'),Popup,Popup)
   raid.$el=view.$el
   raid.el={querySelector:()=>report}
   raid.initialize({model,_views:popups,getIsStampDisp:()=>false})
   raid.render()
   for(const action of ['boss','normal','reload']){
     assert(html.includes('data-action="'+action+'"'))
     tap(raid.events()['tap .mgRaid70'],raid,{action})
   }
   assert.equal(popups.MainBossPopup.model.questInfo,model.questInfo.questInfoList.boss)
   assert.equal(popups.SubBossPopup.model,model.questInfo.questInfoList.subBossList)
   assert(report.textContent.includes('30'))
 }
 assert(!read('js/quest/secondPartLast/Router.js').includes('.startMirrorBattle('))
 assert(!read('js/collection/StoryCollection.js').includes('.startMirrorBattle('))
 console.log('Historia era cards, notices, both raid boss popups and report refresh passed')
}
;(async()=>{views();maps();teams();await survival();raidExit()})()
