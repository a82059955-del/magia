// Against the actual master.bin, Android offline engine and iOS save queue.
const fs=require('fs'),assert=require('assert/strict'),dir=process.argv[2]
const read=n=>fs.readFileSync(dir+'/'+n)
const engine=read('engine.js').toString().split('async function run(){')[0]
const api=Function('return '+engine+'return {setupGame,decode,P:require("./profiles"),S:require("./session")}})()')()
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
 const menus=['user/MyPage','base/GlobalMenu','etc/EtcPopup','collection/CollectionTop']
 const links=new Set()
 for(const file of menus){
  const source=read('template/'+file+'.html').toString()
  for(const m of source.matchAll(/data-href="#\/([A-Za-z0-9]+)"/g))links.add(m[1])
 }
 for(const name of links){
   if(name==="Backdoor")continue // debug-only template block
   const r=get(name)
   assert.equal(r.status,200,name)
   console.log(name,r.status,r.status===200?'':JSON.stringify(r.body).slice(0,110))
 }
 const list=()=>get('FollowTop').body.userFollowList
 const rows=list()
 assert.ok(rows.length&&cat.archivedFriends.entries.length)
 const friendUserId=rows[0].followUserId
 const update=op=>session.dispatch('POST','/magica/api/friend/'+op,JSON.stringify({friendUserId}))
 const following=()=>list().some(row=>row.followUserId===friendUserId)
 assert.equal(session.dispatch('GET','/magica/api/friend/follower/list/1',{}).status,200)
 assert.equal(session.dispatch('GET','/magica/api/friend/user/'+friendUserId,{}).status,200)
 assert.equal(update('unfollow').body.deleted.userFollowList.length,1)
 assert.equal(following(),false)
 await window.iosGame.flush()
 session=await start()
 assert.equal(following(),false)
 assert.equal(update('follow').status,200)
 await window.iosGame.flush()
 session=await start()
 assert.equal(following(),true)
 assert.equal(list().length,rows.length)
 console.log('PASS',links.size-1,'menu routes, archived friends',cat.archivedFriends.entries.length,'detail, follower, unfollow, refollow, reload')
}
test().catch(e=>{console.error(e);process.exitCode=1})
