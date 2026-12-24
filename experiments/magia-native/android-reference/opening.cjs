const fs=require('node:fs'),assert=require('node:assert/strict')
const path=require('node:path'),root=process.argv[2]
const src=fs.readFileSync(path.join(root,'engine.js'),'utf8')
new Function(src)
const {profileStore,P,setupGame,S:SESSION,decode}=Function('return '+src.split('async function run(){')[0]+'return {profileStore,setupGame,S:require("./session"),P:require("./profiles"),decode}})()')()
const buf=fs.readFileSync(path.join(root,'master.bin'))
const catalog=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length))
async function main(){
 const slots=new Map()
 const io=async(op,k,v)=>{if(op==='read')return slots.get(k)||'';slots.set(k,v)}
 const profiles=await profileStore(P,catalog,io)
 await profiles.add('test','new')
 global.window={webkit:{messageHandlers:{magiaSaves:{postMessage:({op,slot,value})=>io(op,slot,value)}}},mg97:{saved(){},failed(){},response(){}}}
 global.document={getElementById(){},createElement(){return {style:{},remove(){}}}}
 let session=await setupGame(P,SESSION,catalog)
 const state=()=>window.iosGame.state().user.tutorialId
 async function post(route,params={}){
   const r=session.dispatch('POST','/magica/api/'+route,JSON.stringify(params))
   await window.iosGame.flush()
   console.log(params.tutorialId||route,r.status,state())
   return r.status
 }
 const reg=tutorialId=>post('prologue/register',{tutorialId})
 assert.equal(state(),'OP000')
 assert.equal(await reg('OP020'),409)
 assert.equal(state(),'OP000')
 assert.equal(await post('gameUser/create'),409)
 assert.equal(state(),'OP000')
 for(const id of ['OP010','OP020','OP030','OP040','OP050','OP060','OP070','OP080']){
   assert.equal(await reg(id),200)
   assert.equal(state(),id)
   if(id==='OP030'){
     session=await setupGame(P,SESSION,catalog)
     assert.equal(state(),id)
     assert.equal(await reg('OP020'),200)
     assert.equal(state(),id)
   }
 }
 assert.equal(await post('gameUser/create'),200)
 assert.equal(state(),'TU010')
 const uid=window.iosGame.state().gameUser.userId
 assert.ok(uid)
 assert.equal(await post('gameUser/create'),200)
 assert.equal(window.iosGame.state().gameUser.userId,uid)
 assert.equal(state(),'TU010')
}
main().catch(e=>{console.error(e);process.exitCode=1})
