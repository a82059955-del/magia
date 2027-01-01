// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_finale712.cjs <staged www/magica>
// Exercise the staged session, catalog and save bank. The mock surface
// supplies frame times and pointer events, never a glass battle result.
const {r,cc,profile,now,src,path,cut}=require('./test_cn_special50.cjs')
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(path+'/'+name,'utf8')
const P=r('./profiles'),S=r('./session'),stamp='2026/01/01 00:00:00',base=1033050
const config={game_clear:6,game_over:6,success_hp:3,failure_hp:1,bgm:'bgm22_battle01',voice_rate:100,
 voice_list:Array.from({length:13},(_,i)=>'fullvoice/section_103305/vo_full_103305-2-'+(i+1))}
const cmd={stopBgm(){},startBgm(n){assert.equal(n,config.bgm)},startVoice(v){assert(config.voice_list.includes(v))},stopVoice(){},endQuest(){},setWebView(){}}
function sample(){
 const p=structuredClone(profile),st=p.state,userId=st.gameUser.userId
 st.userSectionList.push({sectionId:103305,userId,canPlay:true,cleared:false,createdAt:stamp})
 for(let i=1;i<=6;i++)st.userQuestBattleList.push({questBattleId:base+i,userId,cleared:false,clearCount:0,rewardDone:false,maxDamage:0,
    missionStatus1:'NON_CLEAR',missionStatus2:'NON_CLEAR',missionStatus3:'NON_CLEAR',createdAt:stamp})
 return p
}
function bank(p){
 const map=new Map,store=P.createStore({get:k=>map.get(k)??null,set(k,v){map.set(k,v);return true},list:()=>JSON.stringify([...map.keys()])})
 store.save('progress',p,0);store.select('progress')
 const session=S.create({store,catalogs:{progress:cc},now:()=>now,random:()=>.1})
 const call=(path,body={},method='POST',expected=200)=>{
  const res=session.dispatch(method,'/magica/api/'+path,JSON.stringify(body))
  assert.equal(res.status,expected,path+' '+res.body.errorCode)
  return res.body
 }
 const glass=cut(src,'   async glass712(practice,cmd){','   special50,')
 const service=Function('session','flush','const blocked=false,staged60=false,writing60=false;return ({'+glass+'})')(session,async()=>{})
 return {service,call,snapshot:()=>store.load('progress').profile}
}
function surface(){
 let update,ts=performance.now(),points=[],listeners={},dom={}
 global.window=globalThis
 global.location={hash:'#/SecondPartLastRouter'}
 global.Image=class{}
 global.fetch=async name=>{
   assert.equal(name,'/magica/resource/image_native/scene/quest/chapter2_battle.json')
   return {ok:true,json:async()=>config}
 }
 global.addEventListener=(k,f)=>listeners[k]=f
 global.removeEventListener=k=>delete listeners[k]
 global.requestAnimationFrame=f=>{update=f;return 1}
 global.cancelAnimationFrame=()=>{update=null}
 global.document={hidden:false,body:{appendChild(el){el.isConnected=true}},
  createElement(){return {style:{},querySelector(k){return dom[k]||(dom[k]={})},remove(){this.isConnected=false}}}}
 dom.canvas={getBoundingClientRect:()=>({left:0,top:0,width:1024,height:576}),addEventListener(k,fn){this[k]=fn},
   getContext:()=>new Proxy({translate(x,y){this.x=x;this.y=y},arc(x,y,r){if(r===49)points.push({clientX:this.x+x,clientY:this.y+y})}},
     {get:(obj,k)=>obj[k]||(()=>{})})}
 return {dom,tick(count,play=false){
    for(let i=0;i<count&&update;i++){
      points=[];update(ts+=75)
      if(play)for(const pt of points)dom.canvas.pointerdown({...pt,button:0,preventDefault(){},isTrusted:play===true})
    }
 },async run(service,practice=false){
   const result=service.glass712(practice,cmd)
   await new Promise(resolve=>setImmediate(resolve))
   return {result}
 }}
}
function report(payload){
 const data={userQuestBattleResultId:payload.webData.userQuestBattleResultList[0].id,result:'SUCCESSFUL',totalWave:payload.waveList.length,
   totalTurn:3,continueNum:0,clearTime:5,killNum:payload.waveList.reduce((n,w)=>n+w.enemyList.length,0),deadNum:0,turnList:[],
   waveList:payload.waveList.map(()=>({totalDamage:0,mostDamage:0})),playerList:payload.playerList.map(p=>({...p,hpRemain:p.hp,mpRemain:0}))}
 for(const key of ['Fire','Water','Timber','Light','Dark','Void','Skill'])data['totalDamageBy'+key]=0
 return data
}
function route(json,condition,questBattleId,expect){
 const prefix='js/quest/secondPartLast/'
 if(!fs.existsSync(path+'/'+prefix+'Router.js'))return
 const _=require(path+'/js/libs/underscore-min.js'),seen=[]
 const common={ready:{hide(){}},tapBlock(){},playStory({storyId,callback}){seen.push(storyId);callback()}}
 const loc={hash:'#/SecondPartLastRouter'}
 const amd=(name,...args)=>{
   let result
   vm.runInNewContext(read(prefix+name+'.js'),{location:loc,window:{mgParseDisplay485:JSON.parse,iosGame:{notice:assert.fail}},
      define:(_,fn)=>{result=fn(...args)}})
   return result
 }
 const convert=amd('ConvertModel',_,{},common,read('resource/image_web/_json/SecondPartLastInfo.json'))
 const router=amd('Router',_,{},common,{pageModelGet(){},getPageJson:()=>json},cmd,{},{},convert)
 router.fetch({conditionType:condition,questBattleId})
 router.init()
 assert.equal(loc.href,expect)
 return seen
}
async function run(){
 const p=sample(),{call,snapshot,service}=bank(p),ui=surface()
 global.iosGame=service
 const page=()=>call('page/SecondPartLastRouter',{value:'gameUser,userQuestBattleList,userSectionList,userQuestAdventureList'},'GET')
 const save=i=>({deckType:100+i,formationSheetId:111,userCardIds:[p.state.userCardList.filter(u=>u.enabled===true&&p.state.userCharaList.some(ch=>ch.userCardId===u.id))[i-1].id],questPositionIds:[1],userPieceIdLists:[[]]})
 const adventure=n=>call('userQuestAdventure/regist',{adventureId:'103305-'+n+'_eP5wU'})
 const clear='quest/secondPartLast/whcmClear'
 page()
 assert.equal(call(clear,{},'POST',409).errorCode,'second_part_mirror_opening_not_read')
 adventure(1)
 assert.equal(call(clear,{},'POST',409).errorCode,'second_part_mirror_unfinished')
 const exit=await ui.run(service)
 ui.dom['header button'].onclick()
 assert.equal(await exit.result,null)
 assert(!snapshot().state.gameUser.isWhcmClear)
 const glass=await ui.run(service)
 const begin=()=>ui.dom['section button'].onclick({isTrusted:true})
 begin()
 ui.tick(200,'synthetic')
 assert.match(ui.dom.output.textContent,/命中 0 .*漏掉 7 /)
 assert.equal(ui.dom.h2.textContent,'挑战失败')
 assert.equal(call(clear,{},'POST',409).errorCode,'second_part_mirror_unfinished')
 assert(!snapshot().state.gameUser.isWhcmClear)
 begin()
 ui.tick(12,true)
 assert(!snapshot().state.gameUser.isWhcmClear)
 ui.tick(400,true)
 assert.match(ui.dom.output.textContent,/命中 21 .*漏掉 0 /)
 assert.equal((await glass.result).gameUser.isWhcmClear,true)
 assert(snapshot().state.gameUser.isWhcmClear)
 console.log('Glass precondition, exit, synthetic touches, loss, retry, 21 hits and persisted outcome passed')
 const opening=route(page(),null,null,'#/SecondPartLastTop')
 if(opening)assert.deepEqual(opening,['103305-3_eP5wU'])
 adventure(3)
 call('userDeck/bulkSave',{userDeckList:[1,2,3,4,5].map(save)})
 const special='quest/secondPartLast/battle/start',regular='quest/start'
 assert.equal(call(special,{deckType:105,questBattleId:base+5},'POST',409).errorCode,'mirror_fifth_stage_locked')
 assert.equal(call(regular,{deckType:11,questBattleId:base+6},'POST',409).errorCode,'mirror_fifth_stage_locked')
 for(const i of [1,1,3,2,4,5,6]){
   const questBattleId=base+i,deckType=i===6?11:100+i,q=cc.tables.questBattle[questBattleId]
   const args={questBattleId,deckType}
   if(i===6){
     const helperUserId=cc.battle.quests[questBattleId].localSupportIds?.[0]
     if(helperUserId)Object.assign(args,{helperUserId,helperUserCardId:cc.battle.localHelpers[helperUserId].userCardId})
   }
   const prep=call(i===6?regular:special,args)
   if(q.startStory)adventure(q.startStory.split('-')[1])
   const entered=call('quest/native/get',{userQuestBattleResultId:prep.userQuestBattleResultList[0].id})
   if(i===6)assert.deepEqual(entered.waveList[0].enemyList.flatMap(e=>e.hpRateGimmickList||[]).map(e=>e.storyId).filter(Boolean).sort(),
        [16,17,18].map(n=>'103305-'+n+'_eP5wU'))
   const done=call('quest/native/result/send',report(entered))
   assert.equal(done.userQuestBattleResultList[0].questBattleStatus,'SUCCESSFUL')
   if(i<6){
     const info=page(),routeTo=i===5?'#/SecondPartLastBoss':'#/SecondPartLastTop/'+questBattleId
     const ids=route(info,'battleWin',questBattleId,routeTo)
     if(ids&&i===4)assert.deepEqual(ids,['103305-9_eP5wU','103305-12_eP5wU'])
     if(ids&&i===5)assert.deepEqual(ids,['103305-13_eP5wU'])
   }
   if(q.endStory)adventure(q.endStory.split('-')[1])
   if(i===4)adventure(12)
   if(i===1){
     const current=snapshot().state.userQuestBattleList.find(q=>q.questBattleId===questBattleId)
     assert.equal(current.genericValue,'CONQUERED')
     call('userDeck/save',save(2))
     if(current.clearCount===1){
       const released=call('quest/secondPartLast/unconquered',{questBattleId})
       assert.equal(released.userQuestBattleList[0].clearCount,1)
       assert.equal(released.userQuestBattleList[1].genericValue,'LOCK')
       call('userDeck/save',save(1))
     }else assert.equal(current.clearCount,2)
   }
 }
 const finished=snapshot()
 assert(finished.state.userSectionList.some(s=>s.sectionId===103305&&s.cleared))
 assert(finished.state.userSectionList.some(s=>s.sectionId===103306&&s.canPlay))
 console.log('Return after story, five teams, release/reoccupy, sixth boss, 103306 unlock passed')
 global.location.hash='#/StoryCollection'
 const replay=await ui.run(service,true)
 begin();ui.tick(400,true)
 assert.equal(await replay.result,null)
 assert.deepEqual(snapshot(),finished)
 console.log('Gallery practice leaves the active save unchanged')
}
run().catch(e=>{console.error(e);process.exitCode=1})
