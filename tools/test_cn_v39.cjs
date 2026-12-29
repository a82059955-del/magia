// node tools/test_cn_v39.cjs <staged www/magica> [alternate engine.js]
// Use disposable RAM slots. Fixed time makes response digests comparable across builds.
const {createHash}=require('node:crypto')
const wall=Date.UTC(2026,11,30,3)
Date.now=()=>wall
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const dir=process.argv[2]
const read=f=>fs.readFileSync(path.join(dir,f),'utf8')
global.window=global;global.document={cookie:''}
const slots=new Map()
window.webkit={messageHandlers:{magiaSaves:{postMessage:async({op,slot,value})=>op==='read'?slots.get(slot)||'':slots.set(slot,value)}}}
window.mg97={saved(){},failed(){},response(){}}
const src=(process.argv[3]?fs.readFileSync(process.argv[3],'utf8'):read('engine.js')).split('async function run(){')[0]
const api=Function('return '+src+'return {slots33,setupGame,S:require("./session"),P:require("./profiles"),decode}})()')()
const home=read('js/user/MyPage.js')
const keys=Array.from(home.split('needModelIdObj:')[1].split('fetch:function')[0].matchAll(/id:"(\w+)"/g),m=>m[1])
assert.equal(keys.length,24)
;(async()=>{const {decode,slots33,P}=api
 const cat=decode(Uint8Array.from(fs.readFileSync(process.argv[2]+'/master.bin')).buffer)
 const db=new Map()
 let rev=''
 async function send(op,b){
   if(op==='rev')return rev
   if(op==='legacy')return {}
   if(op==='get')return db.get(b.slot)||''
   assert.equal(op,'commit')
   assert.equal(b.rev,rev)
   for(const [k,v] of Object.entries(b.values))db.set(k,v)
   return rev=String(+rev+1)
 }
 const hub=await slots33(P,cat,send,async()=>({}))
for(const template of ['progress','full']){
 await hub.manage('new',{template,name:template})
 window.__mgIO33=hub.bind()
 const session=await api.setupGame(P,api.S,cat)
 const count=template==='full'?230:65
 const state=iosGame.state()
 assert.equal(state.userCharaList.length,count)
 state.userCharaList.length=0
 assert.equal(iosGame.state().userCharaList.length,count)
 for(const [name,value] of [['ConfigTop','user'],['MyPage',keys.join(',')],['CollectionTop','userCharaList,userCardList']]){
  const times=[]
  let prior
  for(let i=0;i<7;i++){
   const start=performance.now()
   const r=session.dispatch('GET','/magica/api/page/'+name+'?value='+value+'&timeStamp='+Date.now())
   await iosGame.flush()
   if(i)times.push(performance.now()-start)
   assert.equal(r.status,200,r.body.errorCode)
   if(name!=='ConfigTop')assert.equal(r.body.userCharaList.length,count)
   if(i===0)prior=rev
   else assert.equal(rev,prior,'unexpected repeated write')
   if(i===6){
    times.sort((a,b)=>a-b)
    const payload=JSON.stringify(r.body)
    console.log(template,name,payload.length,createHash('sha256').update(payload).digest('hex').slice(0,16),
      Math.round((times[2]+times[3])/2),'ms median')
   }
  }
 }
 if(template==='full'){
  const start=rev
  for(const name of ['CharaListTop','CharaListCompose','CharaListComposeMagia','CharaListCustomize','CharaListEquip','ItemListTop','MemoriaTop','MemoriaList','PieceArchive','Help']){
   const key=name.startsWith('Chara')?'userCharaList':name==='ItemListTop'?'userItemList':
     name==='Help'?'user':'userPieceList'
   const r=session.dispatch('GET','/magica/api/page/'+name+'?value=gameUser,'+key)
   assert.equal(r.status,200,name+' '+r.body.errorCode)
   assert(key in r.body,name)
   console.log(name,createHash('sha256').update(JSON.stringify(r.body)).digest('hex').slice(0,16))
  }
  await iosGame.flush()
  assert.equal(rev,start)
 }
 const old=iosGame.state().gameUser.skipAdventure===true
 const write=session.dispatch('POST','/magica/api/gameUser/skipAdventure',{skipAdventure:!old})
 assert.equal(write.status,200,write.body.errorCode)
 await iosGame.flush()
 assert.equal(iosGame.state().gameUser.skipAdventure,!old)
 assert.equal((await hub.profile()).state.gameUser.skipAdventure,!old)
 await api.setupGame(P,api.S,cat)
 assert.equal(iosGame.state().gameUser.skipAdventure,!old)
 assert.equal(iosGame.state().userCharaList.length,count)
}
})().catch(e=>{console.error(e);process.exitCode=1})
