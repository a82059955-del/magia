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
 const player=api.UI.install({__MAGIA_OFFLINE_DOCUMENT__:true,__MAGIA_OFFLINE_SESSION__:session})
 const id=state().user.id
 player.bind({id})
 assert.equal(player.save('other','测试'),false)
 assert.equal(player.save(id,'一二三四五六七八九'),false)
 assert.equal(player.save(id,'离线测试'),true)
 await reload()
 assert.equal(state().user.loginName,'离线测试')
 console.log('PASS original Android player editor, owner and length checks, reload')
 const before=state()
 const piece=before.userPieceList.find(r=>!r.archive)
 const locked=!piece.protect
 const protect=post('userPiece/'+(locked?'protect':'unprotect'),{userPieceId:piece.id})
 assert.equal(protect.status,200,protect.body.errorCode)
 const protection=()=>state().userPieceList.find(r=>r.id===piece.id).protect
 assert.equal(protection(),locked)
 const invalid=post('userPiece/multipleProtect',{[locked?'unprotectUserPieceIdList':'protectUserPieceIdList']:[piece.id,'invalid']})
 assert.notEqual(invalid.status,200)
 assert.equal(protection(),locked)
 const team=before.userDeckList.find(x=>x.deckType===11)
 const n=Array.from({length:10},(_,i)=>i+1).filter(i=>team['userCardId'+i])
 const payload={deckType:team.deckType,formationSheetId:team.formationSheetId,name:'离线编队',
   episodeUserCardId:team.questEpisodeUserCardId,userCardIds:n.map(i=>team['userCardId'+i]),
   questPositionIds:n.map(i=>team['questPositionId'+i]),userPieceIdLists:n.map(i=>[1,2,3,4].map(j=>team['userPieceId'+String(i).padStart(2,'0')+j]||null))}
 const deck=()=>state().userDeckList.find(t=>t.deckType===11)
 assert.notEqual(post('userDeck/save',{...payload,userCardIds:[team.userCardId1,team.userCardId1]}).status,200)
 assert.deepEqual(deck(),team)
 const result=post('userDeck/save',payload)
 assert.equal(result.status,200,result.body.errorCode)
 await reload()
 assert.equal(deck().name,payload.name)
 assert.equal(protection(),locked)
 for(const k of Object.keys(team).filter(k=>/^user(Card|Piece)Id|^questPositionId/.test(k)))assert.equal(deck()[k],team[k])
 console.log('PASS memoria lock, atomic rejection, team duplicate rejection, deck and equipped slots reload')
 const current=state(),item=current.userItemList.find(x=>x.itemId==='COMPOSE_ITEM_FIRE'&&x.quantity>0)
 const stock=()=>state().userItemList.find(x=>x.itemId===item.itemId).quantity
 let chosen,plan
 for(const row of current.userCardList.filter(x=>x.enabled)){
   try{plan=api.G.plan(row,cat.tables.card[row.cardId],{[item.itemId]:1},1);chosen=row;break}catch{}
 }
 const target=chosen||current.userCardList.find(x=>x.enabled)
 const request={userCardId:target.id,useItem:{[item.itemId]:1}}
 assert.notEqual(post('userCard/compose',{...request,useItem:{[item.itemId]:0}}).status,200)
 assert.equal(stock(),item.quantity)
 const reply=post('userCard/compose',request)
 if(chosen){
   assert.equal(reply.status,200,reply.body.errorCode)
   await reload()
   assert.equal(stock(),item.quantity-1)
   assert.equal(state().gameUser.riche,current.gameUser.riche-plan.cost)
   console.log('PASS compose consumes one item and exact CC after reload',plan.cost)
 }else{
   assert.notEqual(reply.status,200)
   assert.equal(stock(),item.quantity)
   console.log('PASS capped profile compose rejection',reply.body.errorCode)
 }
 // Use only a brand new, in-memory fixture. The script cannot open a real phone save.
 const mem=new Map()
 const store=api.P.createStore({get:k=>mem.get(k)??null,set(k,v){mem.set(k,v);return true},list:()=>JSON.stringify([...mem.keys()])})
 const sample=api.P.createInitial(cat,'progress',Date.now())
 const init=sample.state,card=init.userCardList.find(row=>row.enabled)
 const def=cat.tables.card[card.cardId]
 const sum=r=>r.hp+r.attack+r.defense
 const previous=sum(card)
 Object.assign(card,api.G.stats(def,1),{level:1,experience:0})
 init.userTotalForces.totalForces+=sum(card)-previous
 store.save('progress',sample,0);store.select('progress')
 const sim=api.S.create({store,catalogs:{progress:cat},now:()=>Date.now(),random:()=>0.85})
 const useItem={[item.itemId]:1}
 const response=sim.dispatch('POST','/magica/api/userCard/compose',{userCardId:card.id,useItem})
 assert.equal(response.status,200,response.body.errorCode)
 const expected=api.G.plan(card,def,useItem,response.body.composeEffect)
 const next=store.load('progress').profile.state
 const qty=s=>s.userItemList.find(r=>r.itemId===item.itemId).quantity
 assert.equal(qty(next),qty(init)-1)
 assert.equal(next.gameUser.riche,init.gameUser.riche-expected.cost)
 const actual=next.userCardList.find(r=>r.id===card.id)
 assert.equal(actual.level,expected.level)
 assert.equal(actual.experience,expected.experience)
 assert.equal(next.userTotalForces.totalForces,init.userTotalForces.totalForces+sum(actual)-sum(card))
 console.log('PASS isolated level 1 compose, exact CC, inventory, experience and total forces',expected.cost)
}
test().catch(e=>{console.error(e);process.exitCode=1})
