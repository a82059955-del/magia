// node tools/test_cn_ranking64_ui.cjs <staged www/magica>
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {fixture,tap}=require('./test_cn_arena_ui59.cjs')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
async function check(local,win){
 const {ctx,app,cmd,ajax,calls,commands,location,opponent,start,q,r,callback,popups}=fixture('RANKING')
 const lobby='#/EventArenaRankingTop',resultPage='#/EventArenaRankingResult'
 let latest
 const bb={View:{extend(methods){
   function View(options){
     this.el={};this.$el={html:s=>this.el.html=s};this.listenTo=this.remove=this.off=()=>{}
     this.initialize(options);latest=this
   }
   Object.assign(View.prototype,methods);return View
 }}}
 function amd(file,...args){
   let out
   ctx.define=(deps,factory)=>out=factory(ctx._,bb,app,ajax,cmd,...args)
   vm.runInContext(read('js/event/arenaranking/'+file+'.js'),ctx,{filename:file})
   return out
 }
 const Dialog=amd('view/EventArenaConfirmView',read('template/arena/ArenaConfirm.html'))
 const Parts=amd('view/EventArenaPartsView',Dialog)
 const Lobby=amd('view/EventArenaRankingView',read('template/arena/ArenaRanking.html'),Parts)
 const Result=amd('view/EventArenaResultView',read('template/arena/ArenaResult.html'),{})
 const page=amd('EventArenaRankingResult','',Result)
 const gameUser={userId:'mine',remainBattleCountOfRanking:8}
 const rank={eventId:local?9000316:1220,cnOfflineRanking:local,tarmEnd:Infinity,tarm:'prelim',
   winPoint:local?100:1000,losePoint:local?0:300,preliminaryRoundBattleCount:10,
   winArenaItemCount:3,loseArenaItemCount:1,rewardItemId:local?'ARENA_COIN':'EVENT_ARENARANKING_1220_EXCHANGE_1',
   winRewardItemCount:3,loseRewardItemCount:1}
 app.eventArenaRanking=rank
 let guide
 app.eventFirstNavi=(images,id,type)=>guide={images,id,type}
 Lobby.prototype.helpBtn(tap)
 if(local){
   assert(!guide)
   assert.match(popups[0].content,/10 次.*1 BP.*100 Pt.*0 Pt.*×1/)
 }else{
   assert.equal(guide.images.length,4)
   assert.equal(guide.id,1220)
   assert.equal(guide.type,'arenaranking')
 }
 app.storage.gameUser.toJSON=()=>gameUser
 Object.assign(q,{deckType:21,userId:'mine',replayId:local?q.id+'-replay':undefined})
 Object.assign(r,{replayId:q.replayId,userId:'mine'})
 ctx.iosGame={rank64:()=>true}
 location.hash=lobby
 app.doc.createDocumentFragment=()=>({appendChild(){}})
 const jq=ctx.$
 ctx.$=el=>el==='#arenaParts'?{text:()=>'<%= model.difficult %>'}:jq(el)
 Lobby.prototype.createMattingList.call({accessClientTime:0,accessServerTime:0,matchExpiredAt:Infinity,
   model:{userArenaBattleMatch:{arenaBattleType:'RANKING',opponentUserId1:opponent.userId,
     opponentUserArenaBattleInfo1:opponent}}})
 const item=latest
 assert.equal(opponent.difficult,local?1:1.2)
 assert.equal(opponent.arenaBattleOpponentTeamType,'A')
 item.battleConfirm(tap)
 const dialog=app.arenaConfirmView
 item.battleConfirm(tap)
 assert.equal(app.arenaConfirmView,dialog)
 dialog.battleStart(tap);dialog.battleStart(tap)
 const posts=calls.filter(c=>c[0]==='post')
 assert.equal(posts.length,1)
 posts[0][2](start);posts[0][2](start)
 await Promise.resolve()
 const launches=commands.filter(c=>c.startsWith('game:271,'))
 assert.equal(launches.length,1)
 const req=JSON.parse(launches[0].slice(9))
 assert.equal(req.questLoop,false)
 assert.equal(req.questId,q.id)
 assert.equal(req.replayId,q.replayId)
 assert.equal(req.resultUrl,'/magica/index.html'+resultPage)
 assert.equal(req.retireUrl,'/magica/index.html'+lobby)
 ctx.__mgCallback48=x=>x.webData.accept
 callback({webData:{accept:false}})
 assert.equal(location.hash,lobby)
 callback({webData:{accept:true}})
 assert.equal(location.hash,'#/QuestBackground')
 assert(!app.arenaConfirmView)
 const model={eventArenaRanking:rank,gameUser,cnOfflineRanking:local,userArenaBattle:{rankingArenaPoint:345},
   playerList:[{hp:100,hpRemain:win?100:0}],userProfile:opponent,
   userQuestBattleResultList:[{...q,questBattleStatus:win?'SUCCESSFUL':'FAILED',turns:3,
     skillNum:0,connectNum:0,chargeMax:0,magiaNum:0,doppelNum:0}],
   userArenaBattleResultList:[{...r,arenaBattleStatus:win?'WIN':'LOSE',
     completedAt:'2024/07/09 17:10:30',point:win?rank.winPoint:rank.losePoint}]}
 location.hash=resultPage
 ajax.getPageJson=()=>({...model,cnCanRematch64:win})
 delete app.eventArenaRanking
 ctx.__mgEventResult50=a=>{a.questNativeResponse=model}
 let shown=0
 ctx.__mgShown47=x=>{assert.equal(x,model);shown++}
 ctx.__mgArenaExit62=()=>shown===1
 page.fetch();page.init()
 assert.equal(shown,1)
 const html=calls.find(c=>c[0]==='dom')[1]
 assert.match(html,/id="ArenaResult" class="RANKING"/)
 assert.equal(html.includes('class="getRankingReward"'),!local)
 assert.doesNotMatch(html,/NaN|undefined|id="replayBtn"/)
 latest.toggles(tap)
 latest.toggles(tap)
 await Promise.resolve()
 assert.equal(location.hash,win?lobby:'#/ArenaTop')
 assert.equal(commands.filter(c=>c==='game:272').length,1)
 page.remove(()=>{})
}
;(async()=>{
 const css=read('css/arena/ArenaCommon.css')
 assert(css.includes('/arenaranking/common/confirm/enemy_bonus_team_bg.png'))
 assert(!css.includes('/arenaranking/common/confrm/'))
 for(const local of [true,false])for(const win of [true,false])await check(local,win)
 console.log('PASS ranking confirmation, dedicated 271 routes, callback identity, score views, skip and single return')
})().catch(e=>{console.error(e.stack);process.exitCode=1})
