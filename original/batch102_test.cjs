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
 const start=()=>api.setupGame(api.P,api.S,cat)
 let session=await start()
 const get=name=>session.dispatch('GET','/magica/api/page/'+name,{value:[]})
 const post=(route,p)=>session.dispatch('POST','/magica/api/'+route,JSON.stringify(p))
 const state=()=>window.iosGame.state()
 const reload=async()=>{await window.iosGame.flush();session=await start()}
 assert.equal(get('MyPage').status,200)
 const mem=new Map()
 const store=api.P.createStore({get:k=>mem.get(k)??null,set(k,v){mem.set(k,v);return true},list:()=>JSON.stringify([...mem.keys()])})
 const sample=api.P.createInitial(cat,'progress',Date.now())
 // Only the isolated fixture is given an eligible NONE chapter. The app never edits unlocks.
 const id=1034011,sectionId=103401,userId=sample.state.gameUser.userId
 const q=cat.tables.questBattle[id]
 assert.equal(q.questBattleType,'NONE')
 assert.equal(q.startStory,'103401-1')
 function put(list,key,data){
   const existing=list.find(r=>r[key]===data[key])
   if(existing)Object.assign(existing,data)
   else list.push({userId,...data})
 }
 put(sample.state.userSectionList,'sectionId',{sectionId,cleared:false,canPlay:true})
 put(sample.state.userQuestBattleList,'questBattleId',{questBattleId:id,cleared:false,clearCount:0})
 store.save('progress',sample,0);store.select('progress')
 const sim=api.S.create({store,catalogs:{progress:cat},now:()=>Date.now()})
 const send=(path,data)=>sim.dispatch('POST','/magica/api/quest/'+path,JSON.stringify(data))
 const ok=r=>{assert.equal(r.status,200,r.body.errorCode);return r.body}
 const started=ok(send('start',{questBattleId:id,deckType:1}))
 const request={userQuestBattleResultId:started.userQuestBattleResultList[0].id}
 const played=ok(send('native/get',request))
 assert.equal(played.webData.userQuestBattleResultList[0].questBattle.startStory,q.startStory)
 const end={...request,result:'SUCCESSFUL'}
 ok(send('native/result/send',end));ok(send('native/result/send',end))
 const finished=store.load('progress').profile.state
 assert.equal(finished.userQuestBattleList.find(x=>x.questBattleId===id).clearCount,1)
 assert.equal(finished.userSectionList.find(x=>x.sectionId===sectionId).cleared,true)
 assert.equal(finished.gameUser.riche,sample.state.gameUser.riche)
 assert.equal(finished.userStatusList.find(x=>x.statusId==='ACP').point,sample.state.userStatusList.find(x=>x.statusId==='ACP').point)
 console.log('PASS isolated 1034011 NONE, single clear, duplicate submit, AP and CC')
 const support=ok(post('page/SupportSelect',{_offlineSupportQuestId:1011011}))
 assert.equal(support.cnSoloQuestBattleId,1011011)
 assert.ok(support.supportUserList.length)
 assert.equal(ok(post('page/SupportSelect',{_offlineSupportQuestId:id})).cnSoloQuestBattleId,undefined)
 assert.notEqual(post('quest/start',{deckType:11,questBattleId:1011011,helperUserId:'invalid'}).status,200)
 assert.equal(window.iosGame.checkPreparation(),null)
 const pieces=ok(post('page/PieceCollection',{})).userPieceCollectionList
 for(const p of pieces)assert.ok(fs.existsSync(dir+'/resource/image_web/memoria/memoria_'+p.pieceId+'_s.png'))
 console.log('PASS support and NONE separation, rejected invalid helper, memoria icons',pieces.length)
 const savedTeams=[]
 global.location={replace(url){assert.ok(url.endsWith('#/MyPage'))}}
 const select=async mode=>{
   await window.iosGame.setSupport(mode);await reload()
   assert.equal(window.iosGame.support,mode)
   ok(get('MyPage'))
   return ok(post('page/SupportSelect',{_offlineSupportQuestId:1011011,strUserIds:state().gameUser.userId}))
 }
 const mine=await select('own')
 const donor=mine.supportUserList.find(r=>r.userId==='save-support:self')
 assert.ok(donor?.userCardList.some(c=>c.id.startsWith('quest-own:')))
 const solo=await select('solo')
 assert.equal(solo.cnSoloSupportPreferred,true)
 assert.equal(solo.supportUserList.some(r=>r.userId==='save-support:self'),false)
 assert.equal(ok(post('page/SupportSelect',{_offlineSupportQuestId:id})).cnSoloSupportPreferred,undefined)
 const standard=await select('normal')
 assert.equal(standard.cnSoloSupportPreferred,undefined)
 assert.equal(standard.supportUserList.some(r=>r.userId==='save-support:self'),false)
 assert.equal(cat.ownQuestSupport,undefined)
 console.log('PASS own, solo, default support reload, no master mutations')
 const base=state()
 for(const type of [11,20,21]){
  const team=base.userDeckList.find(x=>x.deckType===type)
  const n=Array.from({length:10},(_,i)=>i+1).filter(i=>team['userCardId'+i])
  const payload={deckType:type,formationSheetId:team.formationSheetId,name:'测试'+type,
   episodeUserCardId:team.questEpisodeUserCardId,userCardIds:n.map(i=>team['userCardId'+i]),
   questPositionIds:n.map(i=>team['questPositionId'+i]),userPieceIdLists:n.map(i=>[1,2,3,4].map(j=>team['userPieceId'+String(i).padStart(2,'0')+j]||null))}
  const invalid=structuredClone(payload)
  invalid.userPieceIdLists[0][0]='missing-piece'
  assert.notEqual(post('userDeck/save',invalid).status,200)
  assert.deepEqual(state().userDeckList.find(t=>t.deckType===type),team)
  const r=ok(post('userDeck/save',payload))
  savedTeams.push(r.userDeckList.find(t=>t.deckType===type))
 }
 await reload()
 for(const saved of savedTeams){
   const row=state().userDeckList.find(t=>t.deckType===saved.deckType)
   const prev=base.userDeckList.find(t=>t.deckType===saved.deckType)
   assert.equal(row.name,'测试'+saved.deckType)
   for(const k of Object.keys(prev).filter(k=>/^user(Card|Piece)Id|^questPositionId/.test(k)))assert.equal(row[k],prev[k],k)
 }
 assert.deepEqual(state().userPieceList,base.userPieceList)
 assert.deepEqual(state().userCardList,base.userCardList)
 const game=window.iosGame
 const ap=()=>state().userStatusList.find(r=>r.statusId==='ACP').point
 const oldAP=ap()
 const previousDeck=state().userDeckList.find(d=>d.deckType===11)
 const launch=ok(post('quest/start',{questBattleId:1011011,deckType:11}))
 const preparation=game.checkPreparation()
 assert.equal(preparation.userQuestBattleResultId,launch.userQuestBattleResultList[0].id)
 assert.equal(preparation.preparationOnly,true)
 await assert.rejects(game.setSupport('solo'))
 game.cancelPreparation(preparation.userQuestBattleResultId)
 await reload()
 assert.equal(window.iosGame.support,'normal')
 assert.equal(ap(),oldAP)
 assert.deepEqual(state().userDeckList.find(d=>d.deckType===11),previousDeck)
 console.log('PASS decks 11,20,21 save, invalid equipment rejection and reload')
 console.log('PASS preparation mode guard, cancel and reload',preparation.userQuestBattleResultId,preparation.usedAp,oldAP,ap())
}
test().catch(e=>{console.error(e);process.exitCode=1})
