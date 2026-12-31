// node tools/test_cn_arena_ui59.cjs <staged www/magica>
// Exercise the staged AMD views, templates and native command encoder offline.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
const tap={preventDefault(){}}
function fixture(mode='FREE_RANK'){
 const practice=mode==='SIMULATE',route=practice?'#/ArenaSimulate':'#/ArenaFreeRank'
 const timers=[],handlers=new Map(),commands=[],calls=[],popups=[],nodes=new Map()
 const location={hash:route,replace(v){this.hash=v},set href(v){this.hash=v}}
 function element(id){
   if(!nodes.has(id))nodes.set(id,{id,style:{setProperty(key,value){this[key]=value}},appendChild(){},
     addEventListener(key,fn){this[key]=fn},removeEventListener(key,fn){if(this[key]===fn)delete this[key]},
     getAnimations(){return this.motions||[]},
     getElementsByClassName:name=>[element(name)]})
   return nodes.get(id)
 }
 function $(el){
   if(!handlers.has(el))handlers.set(el,new Map())
   const list=handlers.get(el)
   return {on:(k,fn)=>list.set(k,fn),off:k=>{
     for(const key of list.keys())if(!k||key===k||key.endsWith(k))list.delete(key)
   },emit:(k,value)=>{for(const [key,fn] of [...list])if(key.split('.')[0]===k)fn(tap,value)}}
 }
 const timer=(fn,ms)=>{const t={fn,ms};timers.push(t);return t}
 const run=ms=>{for(const t of timers.splice(0))if(!t.stop&&t.ms===ms){
   t.fn();if(t.repeat&&!t.stop)timers.push(t)
 }else if(!t.stop)timers.push(t)}
 const ctx=vm.createContext({console:{log(){}},$,location,webkit:{},document:{getElementById:element},
   gameCommand:c=>commands.push(c),__mgNativeQuest482:()=>true,setTimeout:timer,clearTimeout:t=>t.stop=true,
   setInterval:(fn,ms)=>Object.assign(timer(fn,ms),{repeat:true}),clearInterval:t=>t.stop=true})
 ctx.window=ctx;ctx.self=ctx
 vm.runInContext(fs.readFileSync(__dirname+'/result_motion62.js','utf8'),ctx)
 vm.runInContext(read('js/libs/underscore-min.js'),ctx)
 const card={id:'mine',displayCardId:100101,card:{charaNo:1001}}
 const deck={deckType:21,userCardId1:'mine',questEpisodeUserCardId:'mine',formationSheet:{}}
 const opponent={userId:'offline-opponent',battleType:mode,arenaBattleOpponentTeamType:'A',userDeck:deck,
   userCardList:[card],leaderUserCard:card,userName:'Opponent',userArenaBattle:{freeRankArenaPoint:0}}
 const storage={userStatusList:{findWhere:()=>({toJSON:()=>({point:1})})},
   userCardList:{toJSON:()=>[card]},userCharaList:{toJSON:()=>[{charaId:1001,chara:{}}]},
   userDeckList:{toJSON:()=>[deck]},userSectionList:{findWhere:()=>null},gameUser:{toJSON:()=>({})}}
 const app={storage,ua:{ios:true},doc:ctx.document,linkList:{arenaStart:'/magica/api/arena/start'},
   cgti:'touchend',isScrolled:()=>false,isRankingRunning:()=>false,getNativeObj:()=>({}),
   ready:{target:element('ready'),hide(){}},campaignParse:()=>({}),setStyle(){},responseSetStorage(){},
   addClass(){},removeClass(){},tapBlock:v=>calls.push(['block',v]),content:{append:el=>calls.push(['dom',el.html])},
   PopupClass:function(model){popups.push(model)}}
 const ajax={ajaxPost:(url,body,cb)=>calls.push(['post',body,cb]),pageModelGet:(keys,b,params)=>calls.push(['page',params]),
   getPageJson:()=>({userProfile:opponent,campaignList:[],currentTime:'2026/12/31 12:00:00'})}
 const views={}
 const bb={View:{extend:methods=>{
   function View(options){
     this.el={};this.$el={html:s=>this.el.html=s};this.listenTo=this.remove=this.off=()=>{}
     this.initialize(options);views.last=this
   }
   Object.assign(View.prototype,methods);return View
 }}}
 function amd(file,...args){
   let out
   ctx.define=(deps,factory)=>out=factory(ctx._,bb,app,...args)
   vm.runInContext(read('js/'+file+'.js'),ctx,{filename:file})
   return out
 }
 const cmd=amd('_common/nativeCommand')
 const Confirm=amd('view/arena/ArenaConfirmView',ajax,cmd,read('template/arena/ArenaConfirm.html'))
 const Parts=amd('view/arena/ArenaPartsView',ajax,cmd,Confirm)
 Parts.prototype.rootView={infoView:{timerStop(){}},accessClientTime:0,accessServerTime:0,matchExpiredAt:Infinity}
 const Result=amd('view/arena/ArenaResultView',ajax,cmd,read('template/arena/ArenaResult.html'),{})
 const page=amd('arena/ArenaResult',ajax,cmd,'',Result)
 const emit=()=>$(app.ready.target).emit('webkitAnimationEnd')
 const q={id:'match',replayId:'N123456789',battleType:'ARENA',questBattleStatus:'CREATED'}
 const r={userQuestBattleResultId:q.id,replayId:q.replayId,arenaBattleType:mode,
   opponentUserId:opponent.userId,arenaBattleOpponentTeamType:'A',arenaBattleOpponentType:'SAME'}
 const start={userQuestBattleResultList:[q],userArenaBattleResultList:[r]}
 function enter(missingBridge){
   const item=new Parts(opponent)
   item.battleConfirm(tap)
   const dialog=app.arenaConfirmView
   if(practice||mode==='FREE_RANK'){
     item.battleConfirm(tap)
     assert.equal(dialog,app.arenaConfirmView)
   }
   if(missingBridge)delete ctx[missingBridge]
   dialog.battleStart(tap)
   if(!missingBridge)dialog.battleStart(tap)
   const posts=calls.filter(c=>c[0]==='post')
   if(missingBridge){assert.equal(posts.length,0);return}
   assert.equal(posts.length,1)
   assert.equal(posts[0][1].arenaBattleType,mode)
   return posts[0][2]
 }
 return {app,ctx,ajax,cmd,views,page,enter,emit,run,commands,calls,location,popups,route,opponent,start,q,r,
   callback:data=>$('#commandDiv').emit('nativeCallback',data)}
}
async function runCases(){
for(const bridge of ['__mgNativeQuest482','gameCommand']){
 const f=fixture()
 f.enter(bridge)
 assert.equal(f.popups[0].title,'镜界')
 assert(!f.commands.includes('game:400,false'))
}
for(const mode of ['FREE_RANK','SIMULATE']){
 const {enter,emit,run,start,commands,q,callback,route,location}=fixture(mode)
 const admit=enter();admit(start);admit(start);emit();run(500)
 const sent=commands.filter(c=>c.startsWith('game:271,'))
 assert.equal(sent.length,1)
 const request=JSON.parse(sent[0].slice(9))
 assert.equal(request.questId,q.id);assert.equal(request.replayId,q.replayId)
 assert.equal(request.resultUrl,'/magica/index.html#/ArenaResult')
 assert.equal(request.retireUrl,'/magica/index.html'+route)
 assert.equal(request.questLoop,false)
 callback({webData:start})
 assert.equal(location.hash,'#/QuestBackground')
}
for(const failure of ['stale','malformed','throw']){
 const f=fixture(),cb=f.enter()
 if(failure==='stale')f.location.hash='#/ArenaTop'
 if(failure==='throw')f.cmd.startArena=()=>{throw Error('WK unavailable')}
 cb(failure==='malformed'?{}:f.start);f.emit();f.run(500)
 assert(!f.commands.some(c=>c.startsWith('game:271,')))
 if(failure==='stale')assert.equal(f.location.hash,'#/ArenaTop')
 else {assert.equal(f.location.hash,'#/MyPage');assert.equal(f.commands.at(-1),'game:400,true')}
}
for(const mode of ['RANKING','CODE_MATCH']){
 const f=fixture(mode)
 // Non-Mirrors admissions still reach the original AJAX policy unchanged.
 const callback=f.enter()
 assert.equal(typeof callback,'function')
 assert(!f.commands.some(c=>c.startsWith('game:271,')))
}
{
 const f=fixture()
 f.location.hash='#/ArenaResult'
 f.ctx.__mgEventResult50=a=>{a.questNativeResponse={...f.start,
   oldArenaBattle:{currentFreeRankClass:{}},userArenaBattle:{currentFreeRankClass:{}},
   userArenaBattleResultList:[{...f.r,opponentUserId:'another-opponent'}]}}
 f.ctx.__mgShown47=()=>assert.fail('foreign result acknowledged')
 f.page.fetch();f.page.init()
 assert.equal(f.popups[0].title,'错误')
 assert(f.commands.includes('game:400,true'))
}
for(const mode of ['FREE_RANK','SIMULATE'])for(const win of [false,true]){
 const {app,ctx,page,views,q,r,location,commands,route,popups,calls,emit,run}=fixture(mode)
 const old={currentFreeRankClassType:'FREE_RANK_1',currentFreeRankClass:{requiredPoint:100,nextClass:'FREE_RANK_2'},freeRankArenaPoint:4}
 const model={oldArenaBattle:old,userArenaBattle:{...old,freeRankArenaPoint:7},playerList:[{hp:100,hpRemain:win?40:0}],
   userArenaBattleResultList:[{...r,arenaBattleStatus:win?'WIN':'LOSE',completedAt:'2026/12/31 12:00:00',point:3,numberOfConsecutiveWins:win?1:0}],
   userQuestBattleResultList:[{...q,questBattleStatus:win?'SUCCESSFUL':'FAILED',turns:3,skillNum:0,connectNum:0}]}
 const rankup=win&&mode==='FREE_RANK'
 if(rankup){
   model.userArenaBattle={currentFreeRankClassType:'FREE_RANK_2',freeRankArenaPoint:103,
     currentFreeRankClass:{requiredPoint:200,storyId:'400002-1',className:'第2镜层',storyTitle:'test'}}
 }
 location.hash='#/ArenaResult'
 ctx.__mgEventResult50=a=>{calls.push(['bind']);a.questNativeResponse=model}
 ctx.__mgShown47=x=>{assert.equal(x,model);calls.push(['shown'])}
 page.fetch()
 assert.equal(calls[0][0],'bind');assert.equal(calls[1][1].strUserId,r.opponentUserId)
 assert.equal(app.oldModel.userArenaBattle,old)
 page.init()
 assert.equal(calls[2][0],'dom');assert.equal(calls[3][0],'shown')
 assert(calls[2][1].includes('id="ArenaResult" class="'+mode+'"'))
 assert(!calls[2][1].includes('NaN'))
 const view=views.last
 view.replayBtn(tap);assert.equal(popups[0].title,'保存回放')
 assert(!calls.some(c=>c[0]==='block'&&c[1]))
 // No synthetic animation events. Exercise the real hidden/no-animation path.
 await Promise.resolve()
 assert.equal(view.tapFlag,true)
 assert.equal(view.tapStep,'second')
 view.toggles(tap)
 await Promise.resolve();await Promise.resolve()
 if(rankup){
   assert.equal(location.hash,'#/ArenaResult')
   assert.equal(view.tapFlag,true)
   view.toggles(tap)
 }
 await Promise.resolve()
 view.toggles(tap)
 assert.equal(location.hash,rankup?'#/ArenaTop':route)
 assert.equal(commands.filter(x=>x==='game:272').length,1)
}
console.log('V59 Mirrors UI passed: native start, duplicate tap, failed launch, cold WIN/LOSE, skip and return')

}
if(require.main===module)runCases().catch(e=>{console.error(e.stack);process.exitCode=1})
module.exports={fixture,tap}
