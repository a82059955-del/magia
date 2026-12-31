// Included by test_cn_mission64.cjs. Mount the actual AMD pages on its live
// stage, opponent and reward data to catch changes across either boundary.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {fixture,tap}=require('./test_cn_arena_ui59.cjs')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
async function missionUI(stage,start,game,emptyCallback){
 const {ctx,app,cmd,ajax,calls,commands,location,callback}=fixture('EVENT')
 const lobby='#/EventArenaMissionStage/1',resultPage='#/EventArenaMissionResult'
 const renderEntry=ctx._.template(read('template/arena/ArenaTop.html').split('<div id="noEventWrap">')[1].split('</div><!-- noEventWrap -->')[0])
 const entry=mission64=>renderEntry({noEventModel:{mission64,rankingInfo:{},rankMatchInfo:{}}})
 assert.match(entry('万圣节剧场'),/data-href="#\/EventArenaMissionTop"/)
 assert.match(entry(),/noEventMirrorBtn/)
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
   vm.runInContext(read('js/event/arenaMission/'+file+'.js'),ctx,{filename:file})
   return out
 }
 const Dialog=amd('view/ArenaConfirmView',read('template/event/arenaMission/EventArenaMissionConfirm.html'))
 const Parts=amd('view/ArenaPartsView',Dialog)
 const page=amd('EventArenaMissionResult','','',read('template/event/arenaMission/EventArenaMissionResult.html'),{})
 ctx.document.querySelector=t=>ctx.document.getElementById(t)
 ctx.document.getElementById('stageClearWrap').querySelector=ctx.document.querySelector
 Parts.prototype.rootView={infoView:{timerStop(){}},accessClientTime:0,accessServerTime:0,matchExpiredAt:Infinity}
 const match=stage.userArenaMissionStageMatch,opponent={...match.opponentUserArenaBattleInfo1,userId:match.opponentUserId1,difficult:1}
 for(const key of ['gameUser','userCardList','userDeckList'])app.storage[key].toJSON=()=>stage[key]||game[key]
 app.storage.userItemList={findWhere:()=>null}
 app.itemSet=code=>({itemCode:code})
 app.eventArenaMissionStage=stage.userEventArenaMissionStageList.find(x=>x.stageId===1)
 app.userEventArenaMission=stage.userEventArenaMission
 const stageTemplate=ctx._.template(read('template/event/arenaMission/EventArenaMissionStage.html'))
 const stageHTML=stageTemplate({model:stage,eventArenaMissionStage:app.eventArenaMissionStage,userEventArenaMission:app.userEventArenaMission})
 assert.match(stageHTML,/第1幕/)
 assert.doesNotMatch(stageHTML,/NaN|undefined|连胜加成/)
 const opponentTemplate=ctx._.template(stageHTML.split('id="arenaParts">')[1].split('</script>')[0])
 assert.doesNotMatch(opponentTemplate({model:opponent,type:match.arenaBattleType}),/NaN|undefined/)
 ajax.getPageJson=()=>stage
 const q=start.userQuestBattleResultList[0]
 location.hash=lobby
 const item=new Parts(opponent)
 item.battleConfirm(tap)
 const dialog=app.arenaConfirmView
 item.battleConfirm(tap)
 assert.equal(app.arenaConfirmView,dialog)
 dialog.battleStart(tap);dialog.battleStart(tap)
 const posts=calls.filter(c=>c[0]==='post')
 assert.equal(posts.length,1)
 assert.equal(posts[0][1].stageId,'1')
 assert.equal(posts[0][1].opponentUserId,opponent.userId)
 posts[0][2](start);posts[0][2](start)
 await Promise.resolve()
 const launches=commands.filter(c=>c.startsWith('game:271,'))
 assert.equal(launches.length,1)
 const req=JSON.parse(launches[0].slice(9))
 assert.equal(req.questLoop,false)
 assert.equal(req.questId,q.id)
 assert.equal(req.replayId,q.replayId)
 assert.equal(req.resultUrl,'/magica/index.html'+resultPage)
 assert.equal(req.retireUrl,'/magica/index.html#/EventArenaMissionTop')
 ctx.__mgCallback48=x=>x.webData.accept
 callback({webData:{accept:false}})
 assert.equal(location.hash,lobby)
 callback(emptyCallback?null:{webData:{accept:true}})
 assert.equal(location.hash,'#/QuestBackground')
 assert(!app.arenaConfirmView)
 return {req,async show(result,model,win){
   location.hash=resultPage
   ajax.getPageJson=()=>result
   // Verify reconstruction without any previous stage globals.
   delete app.eventArenaMissionStage
   delete app.userEventArenaMission
   delete app.battleEnemy
   ctx.__mgEventResult50=a=>{a.questNativeResponse=model}
   let shown=0
   ctx.__mgShown47=x=>{assert.equal(x,model);shown++}
   ctx.__mgArenaExit62=()=>shown===1
   page.fetch();page.init()
   assert.equal(shown,1)
   assert.equal(calls.find(c=>c[0]==='page')[1].strUserId,opponent.userId)
   const html=calls.find(c=>c[0]==='dom')[1]
   assert.match(html,/id="EventArenaMissionResult"/)
   assert.match(html,win?/\+100<\//:/\+0<\//)
   assert.doesNotMatch(html,/NaN|undefined|id="replayBtn"/)
   latest.toggles(tap)
   latest.toggles(tap)
   if(win){
     assert(latest.clearAnim)
     assert.equal(location.hash,resultPage)
     latest.toggles(tap)
     latest.toggles(tap)
   }
   latest.toggles(tap)
   await Promise.resolve()
   assert.equal(location.hash,win?'#/EventArenaMissionTop':lobby)
   assert.equal(commands.filter(c=>c==='game:272').length,1)
   page.remove(()=>{})
 }}
}
module.exports=missionUI
if(require.main===module)require('./test_cn_mission64.cjs')
