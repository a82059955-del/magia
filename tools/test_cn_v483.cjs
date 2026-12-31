// node tools/test_cn_v483.cjs /path/to/extracted/www/magica
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const path=require('node:path').resolve(process.argv[2]),read=p=>fs.readFileSync(p,'utf8')
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i,a);return s.slice(i,j)}
const src=read(path+'/engine.js'),patch=read(__dirname+'/cn_web_v22.py')
const {r,decode}=eval(src.slice(0,src.indexOf('async function run(){',src.indexOf('const decode=function readCompactCatalog')))+'return {r:require,decode}})()')
const catalog=decode(new Uint8Array(fs.readFileSync(path+'/master.bin')).buffer)
const P=r('./profiles'),S=r('./session'),B=r('./battle'),now=Date.now()
const profile=P.createInitial(catalog,'progress',now)
const cc={...catalog,soloQuestSupport:true,ownQuestSupport:true},stamp='2026/12/30 10:00:00'
const boot=read(__dirname+'/../original/cn-offline/MagiaWebBoot.js')
async function check(questBattleId){
 const deck=profile.state.userDeckList.find(x=>x.deckType===11),args={questBattleId,deckType:deck.deckType}
 for(const k in deck)if(/^(userCardId|questPositionId)\d+$/.test(k))args[k]=deck[k]
 if(process.argv.includes('--support'))Object.assign(args,{helperUserId:'save-support:self',helperUserCardId:'quest-own:1:'+profile.state.userDeckList.find(d=>d.deckType===20).userCardId1,helpAttributeId:'ALL',helperPositionId:deck.questPositionHelper})
 const a=B.start({profile},cc,args,stamp,'test',now,()=>0.3,stamp)
 const body=JSON.stringify({userQuestBattleResultId:'test'})
 const b=B.get({profile:a.profile},cc,JSON.parse(body),now)
 const data=new Map(),open=()=>P.createStore({get:k=>data.get(k)??null,set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
 const initial=open()
 initial.save('progress',b.profile,0);initial.select('progress')
 const store=open(),session=S.create({store,catalogs:{progress:cc},now:()=>now})
 const statuses=()=>store.load('progress').profile.state.userStatusList
 const before=statuses(),sent=[],app={}
 const ctx={store,session,blocked:false,flush:async()=>{},__mgQuestWK:true,cnPost:x=>sent.push(x),
   handlers:()=>({mgTrace17:{postMessage(){}}}),command(){},location:{hash:'#/MyPage',replace(s){throw Error(s)}},
   clearTimeout,setTimeout,addEventListener(){},prepareBattle32:async()=>{},questEffects32:d=>d}
 ctx.window=ctx
 vm.runInNewContext(cut(src,' function recovery(action,params){',' function resumeScene(id,quest,prepared){')+
  'window.iosGame={checkPreparation,ordinaryPaid,abandonPaid,canCancelPreparation:()=>false,questAPI(){throw Error("duplicate get")},'+
  cut(patch,'   async restartQuest483(row){','   async questAPI(')+'};'+
  cut(boot,'  function battleText61','  async function prepareBattle32')+
  cut(boot,'  let battle=null','  function attach()'),ctx)
 const g=ctx.iosGame,prior=g.checkPreparation()
 assert(ctx.__mgResumeQuest32('test'))
 ctx.__mgBackground47(app)
 await Promise.all([ctx.__mgReady46(),ctx.__mgReady46()])
 assert.equal(sent.length,1)
 assert.equal(app.questBattleModel.questBattleId,questBattleId)
 assert.equal(app.questHelperId,args.helperUserId||null)
 if(args.helperUserId)assert.equal(b.body.webData.userQuestBattleResultList[0].helpUserId,args.helperUserId)
 const out=JSON.parse(await ctx.__mgBattleAPI('/magica/api/quest/native/get',body))
 assert.equal(out.status,200)
 assert.deepEqual(out.body.waveList,b.body.waveList)
 assert.deepEqual(out.body.playerList,b.body.playerList)
 assert.deepEqual(statuses(),before)
 assert.equal(g.checkPreparation().recoveryEpoch,prior.recoveryEpoch+1)
 await assert.rejects(g.restartQuest483(prior),/出击记录已变更/)
 g.abandonPaid('test',questBattleId,prior.recoveryEpoch+1,true)
 assert(!g.checkPreparation())
 assert.deepEqual(statuses(),before)
 console.log(questBattleId,'restart, single native launch, frozen roster, stale rejection, abandon and AP passed')
}
;(async()=>{for(const id of [1011011,2060021,3100111,4000711])await check(id)})()

// Use the generated view and popup, not a second implementation of their handlers.
async function ui(){
 const py=require('node:child_process').execFileSync
 const code=py('python3',['-c',`from cn_web_v26 import result_taps483
from cn_session32 import MENU
import json,sys
print(json.dumps([result_taps483(open(sys.argv[1],encoding='utf8').read()),MENU]))`,path+'/js/view/quest/QuestResultView.js'],{cwd:__dirname,encoding:'utf8'})
 const [s,menu]=JSON.parse(code)
 const classes=new Set(),el={dataset:{},classList:{contains:k=>classes.has(k)}}
 const timers=[],ctx={a:{cgti:'touchend',isScrolled:()=>true,doc:{getElementById:()=>el},
   addClass:(_,k)=>classes.add(k),removeClass:(_,k)=>classes.delete(k)},
   setTimeout(f){timers.push(f);return timers.length},clearTimeout(){}}
 vm.runInNewContext('var d={model:{},'+cut(s,'events:function()',',initialize:function')+','+
  cut(s,'claimScrolled35:function',',firstStep:function')+'}',ctx)
 const view=ctx.d,events=view.events(),fired=[]
 function touch(type,x=0){
   const point={identifier:2,clientX:x,clientY:0}
   events[type+' #tapAction'].call(view,{currentTarget:el,preventDefault(){},
     originalEvent:{type,touches:type==='touchend'?[]:[point],changedTouches:[point]}})
 }
 view.wait483(()=>fired.push('rank'),2500)
 view.wait483(()=>fired.push('follow'),3500)
 touch('touchstart');touch('touchmove',22);touch('touchend')
 assert.deepEqual(fired,[])
 touch('touchstart');for(let i=0;i<40;i++)touch('touchmove',2);touch('touchend')
 timers.forEach(f=>f())
 assert.deepEqual(fired,['rank','follow'])
 assert(!classes.has('active'))
 view.nextBtnFunc=()=>fired.push('items')
 classes.add('active');el.dataset.nowFunc='nextBtn'
 touch('touchstart');touch('touchend');touch('touchend')
 assert.deepEqual(fired,['rank','follow','items'])
 const row={userQuestBattleResultId:'original',questBattleId:4000711,usedAp:8,recoveryEpoch:1}
 let popup,closed,abandoned=0,flush=0
 const app={isScrolled:()=>false,PopupClass:class{
   constructor(p,x,y,cb){popup=p;closed=cb;app.g_popup_instance=this}
   remove(){app.g_popup_instance=null}
 }}
 const c={window:{require:()=>app,__mgResumeQuest32(){},iosGame:{checkPreparation:()=>row,
   async flush(){flush++},abandonPaid(...args){assert.deepEqual(args,['original',4000711,1,true]);abandoned++}}},
   page:()=>'MyPage',document:{getElementById:()=>true},setTimeout:f=>f(),row}
 vm.runInNewContext(menu+';recoveryMenu32(row,false)',c)
 assert.equal(popup.title,'重新开始副本')
 assert(!popup.content.includes('4000711'))
 assert.equal(popup.closeBtnText,'放弃战斗')
 app.g_popup_instance.remove();closed()
 await popup.decideBtnEvent()
 assert.equal(abandoned,1);assert.equal(flush,1);assert.equal(c.active,false)
 console.log('stationary touch, drag, duplicate timers, next and in-place abandon passed')
}
ui()
