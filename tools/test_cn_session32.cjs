// node tools/test_cn_session32.cjs <staged www/magica>
const fs=require('node:fs'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name+'.js','utf8')
const engine=read('engine'),entry=read('entry')
const guard=engine.slice(engine.indexOf('function mgAnswer17('),engine.indexOf("if(info.kind==='api'){",engine.indexOf('function mgAnswer17(')))
const dispatch=Function(guard+'return "forward"};return mgAnswer17')()
for(const path of ['/magica/api/arena/start','/magica/api/event/arenaMission/start?x=1']){
 assert.equal(dispatch({kind:'api',path},'POST').body.errorCode,'offline_arena_unavailable')
 assert.equal(dispatch({kind:'api',path},'GET'),'forward')
}
assert.equal(dispatch({kind:'api',path:'/magica/api/quest/start'},'POST'),'forward')
const api=engine.slice(engine.indexOf('function rankingKind64('),engine.indexOf('   readResult48,',engine.indexOf('function mirror32(')))
const menu=entry.slice(entry.indexOf('function recoveryMenu32('),entry.indexOf(' function present(request,home=false)'))
let id='battle1'
const actions=[]
let current,failed=false,returned=0
const game=Function('window','checkPreparation','recovery',api+'};return window.iosGame')({},()=>current,(op,args)=>{
 assert.equal(args.userQuestBattleResultId,id)
 actions.push(op)
 if(op==='cancel')assert.equal(args.recoveryEpoch,0)
 if(op==='abandon'){
   assert.deepEqual(args,{userQuestBattleResultId:id,confirm:true})
   return {abandonedBattle:{status:'ABANDONED',id,recoveryKind:current.recoveryKind,usedBp:1}}
 }
})
game.checkPreparation=()=>current
game.flush=async()=>{if(failed)throw Error();returned++}
const app={isScrolled:()=>false,PopupClass:class{
 constructor(options,_,cb,close){this.options=options;this.close=close;app.g_popup_instance=this}
 remove(){app.g_popup_instance=null}
}}
const w={iosGame:game,require:()=>app,__mgResumeQuest32:key=>{assert.equal(key,id);actions.push('native');return true}}
const show=Function('window','document','page','present','setTimeout','let active=false;'+menu+';return recoveryMenu32')(
 w,{getElementById:()=>true},()=>'MyPage',()=>actions.push('refresh'),fn=>fn())
const decide=()=>app.g_popup_instance.options.decideBtnEvent()
async function run(){
 for(const recoveryKind of ['ARENA','ARENA_MISSION','ORIGINAL_ARENA_RANKING','LOCAL_ARENA_RANKING']){
   current={userQuestBattleResultId:id,preparationOnly:true,recoveryKind,recoveryEpoch:0,usedBp:0}
   if(recoveryKind.endsWith('_RANKING')){
     assert(!game.mirror32(current))
     const original=recoveryKind==='ORIGINAL_ARENA_RANKING'
     id=original?'offline-original-ranking-progress-1':'offline-local-ranking-progress-1'
     Object.assign(current,{userQuestBattleResultId:id,eventId:original?1220:9000316,
       opponentUserId:original?'offline-ranking1220-1':'offline-a',arenaBattleType:'RANKING',
       replayId:original?undefined:id+'-replay'})
   }
   assert(game.mirror32(current))
   assert.throws(()=>game.exitMirror32({...current,recoveryEpoch:1},true))
   assert.throws(()=>game.exitMirror32(current,false))
   show(current,true,false)
   await decide()
   assert.equal(actions.pop(),'cancel')
 }
 id='battle1'
 current={userQuestBattleResultId:id,preparationOnly:false,recoveryKind:'ARENA',recoveryEpoch:1,usedBp:1,canAbandon:true}
 failed=true
 show(current,true,false)
 await decide()
 assert.equal(app.g_popup_instance.options.decideBtnText,'重试保存')
 failed=false
 await decide()
 assert.deepEqual(actions.splice(0),['abandon'])
 assert.equal(returned,5)
 current={userQuestBattleResultId:id,questBattleId:42,preparationOnly:true,recoveryEpoch:0}
 show(current,false,false)
 await decide()
 assert.equal(actions.pop(),'native')
 show(current,false,false)
 current={...current,recoveryEpoch:1}
 await decide()
 assert.equal(actions.pop(),'refresh')
 game.abandonPaid=(key,q,epoch,confirmed)=>actions.push([key,q,epoch,confirmed])
 current={...current,preparationOnly:false,usedAp:7}
 show(current,false,false)
 const first=app.g_popup_instance
 first.remove();first.close()
 assert.equal(actions.length,0)
 await decide()
 assert.deepEqual(actions,[[id,42,1,true]])
 console.log('Mirror guard, recovery, stale ID/epoch, retry and native handoff passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
