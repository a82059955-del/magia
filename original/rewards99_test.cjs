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
 const post=(path,p)=>{const r=session.dispatch('POST','/magica/api/'+path,JSON.stringify(p));console.log(path,r.status,r.body.errorCode);return r}
 function inventory(){
   const s=window.iosGame.state()
   return {tickets:s.userItemList.find(x=>x.itemId==='SCENEZERO_PLAY_TICKET')?.quantity||0,
     claimed:(s.userTotalChallengeList||[]).filter(x=>x.receivedAt).map(x=>x.challengeId).sort(),
     stock:Object.fromEntries(s.userItemList.map(x=>[x.itemId,x.quantity])),riche:s.gameUser.riche}
 }
 assert.equal(get('MyPage').status,200)
 const seen=session.dispatch('GET','/magica/api/gameUser/read/announcement',{})
 assert.equal(seen.status,200)
 const stamp=seen.body.gameUser.announcementViewAt
 assert.ok(stamp)
 const before=inventory(),inbox=get('PresentList').body
 const claim={receiveType:'ALL',_offlinePresentToken:inbox.offlinePresentToken}
 for(let i=0;i<2;i++)assert.equal(post('present/receive',claim).status,200)
 const after=inventory()
 assert.equal(after.tickets,before.tickets+300)
 assert.equal(get('PresentList').body.presentCount,0)
 const missions=session.dispatch('GET','/magica/api/page/MissionTop',{value:['userTotalChallengeList']})
 const available=missions.body.userTotalChallengeList.filter(r=>r.clearedAt&&!r.receivedAt)
 assert.equal(available.length,41)
 const key='userTotalChallenge/receive'
 for(let i=0;i<2;i++)assert.equal(post(key,{challengeId:available[0].challengeId}).status,200)
 assert.equal(inventory().claimed.length,before.claimed.length+1)
 assert.equal(post(key+'/all',{}).status,200)
 const done=inventory()
 assert.equal(done.claimed.length,before.claimed.length+41)
 assert.notDeepEqual(done.stock,after.stock)
 assert.equal(post(key+'/all',{}).status,200)
 assert.deepEqual(inventory(),done)
 await window.iosGame.flush()
 session=await start()
 assert.deepEqual(inventory(),done)
 assert.equal(window.iosGame.state().gameUser.announcementViewAt,stamp)
 console.log('PASS announcement read, 300 tickets, 41 mission claims, repeat and reload')
}
test().catch(e=>{console.error(e);process.exitCode=1})
