// Against the actual master.bin, Android offline engine and iOS save queue.
const fs=require('fs'),assert=require('assert/strict'),dir=process.argv[2]
const read=n=>fs.readFileSync(dir+'/'+n)
const engine=read('engine.js').toString().split('async function run(){')[0]
const api=Function('return '+engine+'return {setupGame,decode,UI:require("./player-input-ui"),G:require("./growth"),P:require("./profiles"),S:require("./session")}})()')()
const data={},events=[]
let fail=false
global.window={webkit:{messageHandlers:{magiaSaves:{async postMessage({op,slot,value}){
 if(op==='read')return data[slot]||''
 if(fail&&slot==='auto'){fail=false;throw Error('disk full')}
 data[slot]=value;return true
}}}},mg97:{response(){},failed(){events.push(false)},saved(){events.push(true)}}}
global.document={getElementById(){},createElement(){return {style:{},remove(){}}}}
async function test(){
 const b=read('master.bin'),cat=api.decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
 const quests=Object.values(cat.scene0Pages.tables.questBattle).filter(q=>q.questBattleType==='NONE')
 const index=JSON.parse(read('adv/index.json')),seen=new Map(),missing={}
 for(const q of quests){
   for(const id of q.sceneZeroStoryIds.split(',')){
     const chunk=index[id]
     if(chunk!=null&&!seen.has(chunk))seen.set(chunk,JSON.parse(read('adv/'+chunk+'.json')))
     const group=seen.get(chunk)?.[id]?.group_1
     if(!Array.isArray(group)||!group.length)(missing[q.questBattleId]??=[]).push(id)
   }
 }
 console.log('Scene 0 inventory',quests.length,missing)
 assert.equal(quests.length,278)
 assert.deepEqual(Object.values(missing).flat().sort(),['902113-020_homura','914101-030','914101-032'])
 seen.clear()
 const start=()=>api.setupGame(api.P,api.S,cat)
 let session=await start()
 const get=name=>session.dispatch('GET','/magica/api/page/'+name,{value:[]})
 const post=(route,p)=>session.dispatch('POST','/magica/api/'+route,JSON.stringify(p))
 const state=()=>window.iosGame.state()
 const reload=async()=>{await window.iosGame.flush();session=await start()}
 assert.equal(get('MyPage').status,200)
 const ok=r=>{assert.equal(r.status,200,r.body.errorCode);return r.body}
 const app=()=>window.iosGame,check=()=>app().checkPreparation()
 const ap=()=>state().userStatusList.find(x=>x.statusId==='ACP').point
 const enter=bid=>ok(post('quest/native/get',{userQuestBattleResultId:bid}))
 const reserve=(questBattleId,deckType)=>ok(post('quest/start',{questBattleId,deckType})).userQuestBattleResultList[0].id
 const qid=1011011,initial=ap(),original=state()
 const id=reserve(qid,11)
 assert.equal(app().ordinaryPaid(check()),false)
 assert.throws(()=>app().abandonPaid(id,qid,0,true))
 const native=enter(id)
 assert.equal(native.playerList.length,4);assert.equal(native.waveList.length,2)
 const before=state()
 const price=check().usedAp
 assert.equal(ap(),initial-price)
 await reload()
 const row=check(),epoch=row.recoveryEpoch
 assert.ok(app().ordinaryPaid(row))
 for(const bad of [[id,qid,epoch,false],[id,qid+1,epoch,true],[id,qid,epoch+1,true],['other',qid,epoch,true]])assert.throws(()=>app().abandonPaid(...bad))
 assert.equal(check().userQuestBattleResultId,id)
 await app().flush()
 fail=true
 app().abandonPaid(id,qid,epoch,true)
 await assert.rejects(app().flush())
 await reload()
 assert.equal(check(),null)
 assert.equal(ap(),initial-price)
 const after=state()
 for(const key of ['userItemList','userQuestBattleList','userQuestBattleResultList','userCardList','userPieceList'])assert.deepEqual(after[key],before[key],key)
 assert.equal(after.gameUser.riche,original.gameUser.riche)
 assert.deepEqual(after.userQuestBattleList.filter(x=>x.questBattleId===qid),original.userQuestBattleList.filter(x=>x.questBattleId===qid))
 const next=reserve(qid,11)
 assert.throws(()=>app().abandonPaid(id,qid,epoch,true))
 const receipt=ok(post('quest/native/recovery/abandon',{userQuestBattleResultId:id,confirm:true})).abandonedBattle
 assert.equal(receipt.id,id)
 assert.equal(check().userQuestBattleResultId,next)
 app().cancelPreparation(next)
 console.log('PASS 1011011, four players, two waves, paid exit, disk retry, no award or refund, stale receipt protection',initial,ap())
 const scene=10420101,q=cat.scene0Pages.tables.questBattle[scene]
 const tickets=()=>state().userItemList.find(r=>r.itemId===q.useItemId)?.quantity||0
 const inbox=ok(get('PresentList'))
 ok(post('present/receive',{receiveType:'ALL',_offlinePresentToken:inbox.offlinePresentToken}))
 ok(get('Scene0Top'))
 const startTickets=tickets()
 assert.equal(startTickets,300)
 for(const adventureId of q.sceneZeroStoryIds.split(','))ok(post('userQuestAdventure/regist',{adventureId}))
 const unpaid=reserve(scene,1)
 await reload()
 assert.ok(check().scene0StoryOnly)
 const resume=(bid,prepared)=>app().resumeScene(bid,scene,prepared)
 assert.throws(()=>resume(unpaid,false))
 assert.equal(resume(unpaid,true).userQuestBattleResultList[0].id,unpaid)
 await assert.rejects(app().setSupport('solo'))
 app().cancelPreparation(unpaid)
 assert.equal(check(),null);assert.equal(tickets(),startTickets)
 const paid=reserve(scene,1)
 assert.notEqual(paid,unpaid);assert.throws(()=>resume(unpaid,true))
 assert.equal(enter(paid).battleType,'NONE')
 const remaining=startTickets-q.needItemNum
 assert.equal(tickets(),remaining)
 await reload()
 assert.equal(check().preparationOnly,false)
 assert.throws(()=>app().cancelPreparation(paid))
 assert.throws(()=>app().abandonPaid(paid,scene,0,true))
 assert.equal(resume(paid,false).userQuestBattleResultList[0].questBattle.sceneZeroStoryIds,q.sceneZeroStoryIds)
 assert.equal(reserve(scene,1),paid);enter(paid)
 assert.equal(tickets(),remaining)
 // Only the Android NONE story contract can be submitted by this isolated fixture.
 assert.equal(q.questBattleType,'NONE')
 const complete=()=>ok(post('quest/native/result/send',{userQuestBattleResultId:paid,result:'SUCCESSFUL'}))
 complete();complete()
 await reload()
 assert.equal(tickets(),remaining)
 assert.equal(check(),null)
 assert.equal(state().userQuestBattleList.find(r=>r.questBattleId===scene).clearCount,1)
 console.log('PASS Scene 0 gift, six registered parts, preparation cancel, paid restart, repeat request, single clear',startTickets,remaining)
}
test().catch(e=>{console.error(e);process.exitCode=1})
