// node tools/test_cn_v48.cjs [staged www/magica directory]
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const cut=(s,a,b)=>{
 const i=s.indexOf(a),j=s.indexOf(b,i)
 assert(i>=0&&j>i,a)
 return s.slice(i,j)
}
const src=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
const code=cut(src,'  let battle=null','  function resultBody38')+
 cut(src,'  function submit32','  window.__mgBattleAPI')+
 cut(src,'  function nativeQuest32','  function attach()')
const id='test48',questBattleId=1011011,uid='user'
const row={userQuestBattleResultId:id,questBattleId,recoveryEpoch:3}
const result={id,formationSheetId:1,userId:uid,questBattleId,questBattle:{questBattleId},questBattleStatus:'SUCCESSFUL'}
const body={resultCode:'success',userQuestBattleResultList:[result],rewards:['first']}
const req='game:271,'+JSON.stringify({questId:id,resultUrl:'/magica/index.html#/QuestResult',retireUrl:'/magica/index.html#/MainQuest',questLoop:false})
function setup(){
 const sent=[],acks=[],app={},events=[],routes=[]
 let calls=0
 const c={__mgQuestWK:true,cnPost:x=>sent.push(x),command(){},handlers:()=>({mgTrace17:{postMessage(){}}}),
  location:{hash:'#/MyPage',replace:x=>routes.push(x)},addEventListener:(k,f)=>events.push(f),
  document:{getElementById:()=>true},require:()=>app,setTimeout(){},clearTimeout(){},
  iosGame:{checkPreparation:()=>row,ordinaryPaid:()=>true,canCancelPreparation:()=>false,
   ackResult48:async i=>acks.push(i),flush:async()=>{},
   questAPI:async()=>{calls++;return {status:200,body}}}}
 c.window=c
 vm.runInNewContext(code+';window.send=()=>submit32("result","report",battle)',c)
 return {c,app,sent,acks,routes,calls:()=>calls}
}
async function play(mode){
 const {c,app,sent,acks,calls,routes}=setup()
 if(mode==='resume')assert(c.__mgResumeQuest32(id))
 c.location.hash='#/QuestBackground'
 if(mode==='resume'||mode==='early')c.__mgBackground47(app)
 if(mode==='resume')c.__mgReady46()
 else assert(c.nativeQuest32(req))
 if(mode==='normal')c.__mgBackground47(app)
 await Promise.all([c.send(),c.send()])
 assert.equal(calls(),1)
 assert.equal(app.questNativeResponse.rewards[0],'first')
 assert.equal(c.__mgCallback48('purchasePopup'),true)
 for(const b of [null,{}, {userQuestBattleResultList:[]},{userQuestBattleResultList:[{...result,questBattleId:1}]},
   {userQuestBattleResultList:[{...result,id:'other'}]}])assert.equal(c.__mgCallback48(b),false)
 c.location.hash='#/QuestResult'
 const fresh={}
 c.__mgBindResult46({questNativeResponse:{userQuestBattleResultList:[{id:'other'}]}})
 c.__mgBindResult46(fresh)
 assert.equal(fresh.questNativeResponse.rewards[0],'first')
 fresh.questNativeResponse=null
 c.__mgBeforeView47(fresh)
 c.__mgShown47({userQuestBattleResultList:[{...result,id:'other'}]})
 assert.deepEqual(acks,[])
 c.__mgShown47(fresh.questNativeResponse)
 c.__mgShown47(fresh.questNativeResponse)
 assert.deepEqual(acks,[id])
 c.iosGame.flush=async()=>{throw Error('disk')}
 await c.__mgResultHome46()
 assert.equal(routes.length,0)
 assert.equal(sent.length,1)
 c.iosGame.flush=async()=>{}
 await c.__mgResultHome46()
 assert.deepEqual(sent,[req.replace('#/MainQuest','#/MyPage'),'game:272'])
 assert(routes[0].endsWith('#/MyPage'))
}
function replay(){
 const {c,app,sent,acks,calls}=setup()
 app.isScrolled=()=>false
 app.PopupClass=class{constructor(opts){this.opts=opts;app.g_popup_instance=this} remove(){}}
 c.iosGame.readResult48=()=>({id,quest:questBattleId,body:JSON.stringify(body),resumed:true})
 assert(c.__mgOfferResult48())
 app.g_popup_instance.opts.decideBtnEvent()
 assert.equal(c.location.hash,'#/QuestResult')
 c.__mgBindResult46(app)
 c.__mgShown47(app.questNativeResponse)
 assert.deepEqual(acks,[id])
 assert(c.nativeQuest32('game:272'))
 assert.equal(calls(),0)
 assert.deepEqual(sent,[])
}
async function storage(dir){
 const s=fs.readFileSync(dir+'/engine.js','utf8')
 const frag=cut(s,' function rankingKind64(',' function mirror32(')+cut(s,' let marker48=null,reading=null',' function notice(text)')+
 'window.game={'+cut(s,'   readResult48,','   support,')+'}'
 const factories={},mod={exports:{}}
 vm.runInNewContext(cut(s,'factories["./settlement"]=','factories["./ap"]='),{factories})
 factories['./settlement'](mod,mod.exports,()=>({}))
 const catalog={tables:{questBattle:{[questBattleId]:result.questBattle},formationSheet:{1:{formationSheetId:1}}}}
 const profile={state:{gameUser:{userId:uid}},battleReceipts:[{id,responseVersion:2,response:mod.exports.cacheResponse(body)}]}
 const data=new Map([['off3_progress_head','new']])
 let writes=0,calls=0,raw
 const env={saved:null,store:{load:()=>({profile})},catalog,data,blocked:false,last:'old',
   pending:Promise.resolve(),notice(){},require:()=>mod.exports,mg97:{failed(){},saved(){}},
   io:async(_,slot,x)=>{if(!writes++)throw Error('disk');raw=x},
   canCancelPreparation:()=>true,requireReservation:()=>row,session:{dispatch(){calls++;return {status:200,body}}}}
 function boot(saved){const c={...env,saved};c.window=c;vm.runInNewContext(frag,c);return c.game}
 const game=boot(null),send=x=>game.questAPI('/magica/api/quest/native/result/send',JSON.stringify(x),row)
 await assert.rejects(send(row),/disk/)
 await assert.rejects(send({...row,changed:true}),/conflicting/)
 await send(row)
 assert.equal(calls,1)
 assert.equal(JSON.parse(raw).result48.id,id)
 const next=boot(raw)
 profile.state.gameUser.userId='other'
 assert.equal(next.readResult48(),null)
 profile.state.gameUser.userId=uid
 assert.equal(next.readResult48().id,id)
 const hydrated=JSON.parse(next.readResult48().body).userQuestBattleResultList[0]
 assert.equal(hydrated.formationSheet.formationSheetId,1)
 assert.equal(hydrated.questBattle.questBattleId,questBattleId)
 await next.ackResult48(id)
 assert.equal(boot(raw).readResult48(),null)
}
;(async()=>{
 for(const mode of ['normal','early','resume','missed'])await play(mode)
 replay()
 if(process.argv[2])await storage(process.argv[2])
 console.log('V48 passed including '+(process.argv[2]?'staged storage':'bridge only'))
})()
