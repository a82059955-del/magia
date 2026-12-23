// Only the isolated Android inbox transaction sees these synthetic rewards.
const fs=require('fs'),assert=require('node:assert/strict')
const engine=fs.readFileSync(process.argv[2]+'/engine.js','utf8').split('async function run(){')[0]
const inbox=Function('return '+engine+'return require("./presents")})()')()
const ms=Date.UTC(2026,11,24,23,59,59)
const items=Array.from({length:51},(_,i)=>({id:'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),userId:'u',sequence:i,presentDate:'2026/12/23 00:00:00',expiredAt:i?'2027/01/01 00:00:00':'2026/12/24 23:59:59',quantity:10,presentType:'RICHE'}))
let saved={revision:0,profile:{state:{gameUser:{userId:'u',riche:0}},presentBox:{formatVersion:1,items,history:[],sources:[]}}}
const page=(page=1,now=ms,history=false)=>inbox.page(saved.profile,{}, {page},now,history)
const receive=(params,now=ms)=>inbox.receive(saved,{},params,now,(_,v)=>v)
assert.equal(page().presentList.length,50)
assert.equal(page(2).presentList[0].id,items[50].id)
const all={receiveType:'ALL',_offlinePresentToken:page().offlinePresentToken}
assert.equal(page(1,ms+1000).presentCount,50)
assert.throws(()=>receive(all,ms+1000),/stale_present_snapshot/)
const single={presentId:[items[0].id]}
assert.throws(()=>receive(single,ms+1000),/expired/)
saved.profile.state.gameUser.riche=Number.MAX_SAFE_INTEGER
assert.throws(()=>receive(all),/overflow/)
assert.equal(page().presentCount,51)
saved.profile.state.gameUser.riche=0
saved={revision:1,profile:receive(single).profile}
assert.equal(receive(single).changed,false)
assert.throws(()=>receive(all),/stale/)
const rest={...all,_offlinePresentToken:page().offlinePresentToken}
saved={revision:2,profile:receive(rest).profile}
assert.equal(receive(rest).changed,false)
assert.equal(saved.profile.state.gameUser.riche,510)
assert.equal(page().presentCount,0)
assert.equal(page(1,ms,true).presentHistoryCount,51)
console.log('PASS 51 gifts, page 2, midnight expiry, snapshot, overflow rollback, retry and history')
