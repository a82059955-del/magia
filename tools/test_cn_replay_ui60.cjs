// node tools/test_cn_replay_ui60.cjs <staged www/magica>
// Exercise the actual AMD views, underscore templates and popup callbacks.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
const tap=(replayId,tab)=>({preventDefault(){},currentTarget:{dataset:{replayId},classList:{contains:k=>k===tab}}})
function pending(){
 let resolve,reject
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no})
 return {promise,resolve,reject}
}
const card={cardId:100101,rank:'RANK_4',attributeId:'LIGHT'}
function row(mode='FREE_RANK',status='WIN'){
 const practice=mode==='SIMULATE'
 return {userId:'me',opponentUserId:'opponent',userQuestBattleResultId:practice?'sim':'free',
   replayId:practice?'N000001abC':'P0000098Aa',arenaBattleType:mode,arenaBattleStatus:status,
   point:3,numberOfConsecutiveWins:0,createdAt:'2027/01/01 01:02:03',completedAt:'2027/01/01 01:03:00',
   arenaDeckCardList:[card],oppCardList:[card],arenaDeckCardIds:'100101',oppCardIds:'100101',
   arenaDeckFormationSheet:{name:'A'},oppFormationSheet:{name:'B'},
   opponentUserArenaBattleInfo:{userRank:10,userName:'Offline'}}
}
function fixture(rows=[]){
 const posts=[],commands=[],popups=[],nodes=new Map()
 const node=id=>{
   if(!nodes.has(id))nodes.set(id,{id,style:{},getAnimations:()=>[],getElementsByClassName:key=>[node(key)],classes:new Set(),focus(){this.focused=true},
     addEventListener(name,fn){this[name]=fn}})
   return nodes.get(id)
 }
 const historyTemplate=read('template/arena/ArenaHistory.html')
 node('replayPopParts').textContent=historyTemplate.split('id="replayPopParts">')[1].split('</script>')[0]
 const ctx=vm.createContext({setTimeout(){},navigator:{},document:{getElementById:node},
   $(){throw Error('unexpected native callback subscription')}})
 ctx.window=ctx.self=ctx
 ctx.location={hash:'#/ArenaResult'}
 vm.runInContext(fs.readFileSync(__dirname+'/result_motion62.js','utf8'),ctx)
 vm.runInContext(read('js/libs/underscore-min.js'),ctx)
 const old={currentFreeRankClassType:'FREE_RANK_1',currentFreeRankClass:{requiredPoint:100},freeRankArenaPoint:4}
 const mine={id:'mine',displayCardId:100101,card:{charaNo:1001}}
 const deck={deckType:21,userCardId1:'mine',questEpisodeUserCardId:'mine',formationSheet:{}}
 const page={userArenaBattleResultList:rows,campaignList:[],currentTime:'2027/01/01 01:03:00',
   userProfile:{userId:'opponent',userName:'Opponent',userRank:10,userDeck:deck,userCardList:[mine],leaderUserCard:mine}}
 const app={background:'web_0014.ExportJson',bgm:'arena-theme',androidKeyStop:true,
   cgti:'touchend',doc:ctx.document,linkList:{arenaGetSaveReplayList:'list'},isScrolled:()=>false,
   ready:{target:node('ready'),hide(){}},content:{append(el){el.isConnected=true}},setGlobalView(){},getNativeObj(){},
   scrollSet(){},scrollDestroy(){},oldModel:{userArenaBattle:old},responseSetStorage(){},campaignParse:()=>({}),
   addClass(){},removeClass(){},addClassId:(id,klass)=>node(id).classes.add(klass),storage:{userDeckList:{toJSON:()=>[deck]},
     userCardList:{toJSON:()=>[mine]},userCharaList:{toJSON:()=>[{charaId:1001,chara:{}}]},
     gameUser:{toJSON:()=>({userId:'me'})}},
   PopupClass:function(model,template,opened){
     app.g_popup_instance?.remove()
     this.remove=()=>{app.g_popup_instance=null}
     this.model=model;popups.push(model);app.g_popup_instance=this
     if(opened)queueMicrotask(opened)
   }}
 const cmd={getBaseData(){},setWebView(){},endArena:()=>commands.push(272),stopBgm:()=>commands.push('stop'),
   startBgm:x=>commands.push(x),changeBg:x=>commands.push(x)}
 const ajax={getPageJson:()=>page,ajaxPost:(url,params,callback)=>{
   assert.equal(url,'list');assert.equal(params,null)
   posts.push(callback)
 }}
 const bb={View:{extend(methods){
   function View(options){
     this.el={querySelectorAll:key=>ctx.controls?.[key]||[]}
     this.$el={html:html=>{this.html=html;this.renders=(this.renders||0)+1}}
     this.trigger=()=>{};this.remove=()=>{this.el.isConnected=false}
     this.initialize(options)
   }
   Object.assign(View.prototype,methods);return View
 }}}
 function amd(name,template){
   let View
   ctx.define=(deps,build)=>View=build(ctx._,bb,app,ajax,cmd,template,{})
   vm.runInContext(read('js/view/arena/'+name+'View.js'),ctx,{filename:name})
   return View
 }
 const History=amd('ArenaHistory',historyTemplate)
 const Result=amd('ArenaResult',read('template/arena/ArenaResult.html'))
 function result(r){
   const model={oldArenaBattle:old,userArenaBattle:old,playerList:[{hp:100,hpRemain:40}],
     userArenaBattleResultList:[r],userQuestBattleResultList:[{id:r.userQuestBattleResultId,
       replayId:r.replayId,battleType:'ARENA',turns:3,skillNum:0,connectNum:0}]}
   return new Result(model)
 }
 const reply=rows=>posts.shift()({savedResultList:rows})
 return {ctx,app,node,commands,posts,popups,reply,result,History}
}
async function test(){
 const saved={expiresAt:new Date(2027,0,31,15,8).getTime()}
 {
   const {ctx,History,result}=fixture()
   const button=src=>({style:{},isConnected:true,src,classList:{contains:()=>false},
     setAttribute(key,value){this[key]=value},appendChild(span){this.textContent=span.textContent}})
   const save=button('save-missing'),tab=button('tab-present'),play=button('play-missing')
   ctx.controls={'#replayBtn':[save],'.historyChange.replay':[tab],'.playReplayBtn':[play]}
   ctx.document.createElement=()=>({style:{}})
   ctx.getComputedStyle=el=>({backgroundImage:'url("/'+el.src+'.png")'})
   ctx.Image=class {set src(url){if(url.includes('missing'))this.onerror()}}
   result(row());new History('replay')
   assert.equal(save.textContent,'保存回放');assert.equal(play.textContent,'播放')
   assert.equal(tab['aria-label'],'回放');assert.equal(tab.textContent,undefined)
 }
 for(const mode of ['FREE_RANK','SIMULATE'])for(const status of ['WIN','LOSE']){
   const r=row(mode,status)
   const {app,ctx,node,popups,result,commands}=fixture([{...r,userQuestBattleResultId:'other',isReplaySaved:true}])
   const view=result(r),save=pending(),calls=[]
   assert.match(view.html,/id="replayBtn"/)
   ctx.__mgSaveReplay60=model=>{calls.push(model);return save.promise}
   const tapSave=()=>view.events()['touchend .replayBtn'].call(view,tap())
   tapSave();tapSave();assert.equal(popups.length,1)
   app.g_popup_instance.remove()
   await popups[0].decideBtnEvent()
   assert.equal(calls.length,0)
   tapSave()
   const decide=popups.at(-1).decideBtnEvent,promise=decide()
   decide();tapSave()
   assert.equal(calls.length,1);assert.equal(calls[0],view.model)
   assert(!node('replayBtn').classes.has('off'))
   save.resolve(saved);await promise
   assert.match(popups.at(-1).content,/2027\/01\/31 15:08/)
   assert(node('replayBtn').classes.has('off'))
   const screen=()=>view.toggles({...tap(),currentTarget:node('touchScreen')})
   screen();assert.equal(commands.length,0);assert(!view.leaving59)
   app.g_popup_instance.remove()
   tapSave();assert.equal(popups.length,3);assert.equal(app.androidKeyStop,true)
   // Reproduce the report with the actual result template. Closing
   // the save popup must allow precisely one transition to the mirror list.
   assert(view.tapFlag)
   screen();screen();await new Promise(resolve=>setImmediate(resolve))
   assert.deepEqual(commands,[272])
   assert.equal(ctx.location.href,mode==='SIMULATE'?'#/ArenaSimulate':'#/ArenaFreeRank')
   const restored=fixture([{...r,isReplaySaved:true}])
   restored.result(r).replayBtn(tap())
   assert(restored.node('replayBtn').classes.has('off'))
   assert.equal(restored.popups.length,0)
 }
 {
   const {ctx,app,popups,node,result}=fixture(),view=result(row())
   ctx.__mgSaveReplay60=async()=>{throw Error('写入失败 <重试>')}
   view.replayBtn(tap());await popups.at(-1).decideBtnEvent()
   assert.match(popups.at(-1).content,/写入失败 &lt;重试&gt;/)
   assert(!node('replayBtn').classes.has('off'))
   app.g_popup_instance.remove()
   const save=pending()
   ctx.__mgSaveReplay60=()=>save.promise
   view.replayBtn(tap());const promise=popups.at(-1).decideBtnEvent()
   view.remove();save.resolve(saved);await promise
   assert.equal(app.g_popup_instance,null)
 }
 const rows=[row(),row('SIMULATE','LOSE')]
 {
   const {History,reply,posts}=fixture([row()])
   const view=new History(null)
   assert.equal(posts.length,0);assert.match(view.html,/Offline/)
   view.changeList(tap(null,'defence'));assert.match(view.html,/没有对战记录/)
   view.changeList(tap(null,'replay'))
   view.changeList(tap(null,'attack'));reply(rows)
   assert.equal(view.displayMode,'attack');assert.doesNotMatch(view.html,/playReplayBtn/)
   view.changeList(tap(null,'replay'));reply([])
   assert.match(view.html,/没有回放/);assert.match(view.html,/replayIdPlayBtn/)
 }
 {
   const {History,ctx,reply,posts,commands,app,popups}=fixture()
   const view=new History('replay')
   reply(rows);assert.match(view.html,/historyList simulate/);assert.match(view.html,/resultMark lose/)
   for(const r of rows){
     assert(view.html.includes('data-replay-id="'+r.replayId+'"'))
     const play=pending(),ids=[],count=view.renders
     ctx.__mgPlayReplay60=id=>{ids.push(id);return play.promise}
     const tapPlay=()=>view.events()['touchend .playReplayBtn'].call(view,tap(r.replayId))
     const promise=tapPlay();tapPlay();view.changeList(tap(null,'attack'))
     assert.deepEqual(ids,[r.replayId])
     play.resolve();await promise
     assert.equal(view.displayMode,'replay');assert.equal(view.renders,count)
     assert.deepEqual(commands.splice(0),['stop',app.background,app.bgm])
     assert.equal(posts.length,0)
   }
   ctx.__mgPlayReplay60=async()=>{throw Error('回放已过期')}
   await view.playReplayBtn(tap(rows[0].replayId))
   assert.equal(popups.at(-1).content,'回放已过期')
   assert.deepEqual(commands,['stop',app.background,app.bgm])
   reply([]);assert.match(view.html,/没有回放/)
   app.g_popup_instance.remove()
   view.changeList(tap(null,'defence'));assert.equal(view.displayMode,'defence')
 }
 {
   const {History,ctx,app,reply,node,popups,commands}=fixture()
   const id=rows[1].replayId,view=new History('replay')
   reply(rows)
   await view.copyReplayBtn(tap(id))
   assert(popups.at(-1).content.includes(id));assert.match(popups.at(-1).content,/长按/)
   app.g_popup_instance.remove()
   let copied
   ctx.navigator.clipboard={writeText:async value=>{copied=value}}
   await view.copyReplayBtn(tap(id))
   assert.equal(copied,id);assert.match(popups.at(-1).content,/已复制/)
   app.g_popup_instance.remove()
   view.playReplayIdBtn(tap());await Promise.resolve()
   const input=node('replayInput');assert.equal(input.maxLength,10)
   input.value='123';node('replayInputClearBtn').touchend();assert.equal(input.value,'')
   input.value='123!';await popups.at(-1).decideBtnEvent()
   assert.match(popups.at(-1).content,/10 位/);app.g_popup_instance.remove()
   const play=pending(),calls=[]
   ctx.__mgPlayReplay60=value=>{calls.push(value);return play.promise}
   view.playReplayIdBtn(tap());await Promise.resolve();input.value=id
   const decide=popups.at(-1).decideBtnEvent,promise=decide()
   decide();assert.deepEqual(calls,[id])
   view.removeHandler();play.reject(Error('取消'));await promise
   assert.equal(app.g_popup_instance,null);assert.deepEqual(commands,['stop'])
 }
 {
   const {History,posts,app,reply}=fixture()
   const view=new History('replay')
   posts.shift()(null);assert.match(view.html,/没有回放/)
   app.g_popup_instance.remove()
   view.changeList(tap(null,'attack'));view.changeList(tap(null,'replay'))
   view.removeHandler();reply(rows);assert.equal(view.el.isConnected,false)
 }
 console.log('V60 Mirrors UI passed: save, replay, copy/input, expiry, stale callbacks and return')
}
test().catch(error=>{console.error(error);process.exitCode=1})
