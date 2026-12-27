// Run on a trusted staging copy of www/magica with Node 20+. Uses memory-only saves.
// The transport and catalog are real. Execute the packaged MyPage listener with mock DOM and POST adapters.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const dir=process.argv[2], old=process.argv.includes('--baseline')
const read=f=>fs.readFileSync(path.join(dir,f),'utf8')
global.window=global;global.document={cookie:''}
const slots=new Map()
window.webkit={messageHandlers:{magiaSaves:{postMessage:async({op,slot,value})=>op==='read'?slots.get(slot)||'':slots.set(slot,value)}}}
window.mg97={saved(){},failed(){},response(){}}
const src=read('engine.js').split('async function run(){')[0]
const api=Function('return '+src+'return {setupGame,S:require("./session"),P:require("./profiles"),decode,T:require("./offline-transport")}})()')()
const home=read('js/user/MyPage.js')
assert(home.includes('""!==c?l.ajaxPost(a.linkList.rewardReceive,{serial:c}'))
assert(read('entry.js').includes("if(c==='game:70,nativeCallback')setTimeout(()=>nativeCallback(''),10)"))
const keys=Array.from(home.split('needModelIdObj:')[1].split('fetch:function')[0].matchAll(/id:"(\w+)"/g),m=>m[1])
assert.equal(keys.length,24)
;(async()=>{
 const catalog=api.decode(Uint8Array.from(fs.readFileSync(path.join(dir,'master.bin'))).buffer)
 const session=await api.setupGame(api.P,api.S,catalog)
 // Extract only the getRewardPrm handler, including the V17 validation.
 const before=home.split('),e.getRewardPrm()')[0]
 const start=before.lastIndexOf('.on("nativeCallback",')
 assert(start>=0)
 const factory=Function('$','a','l','y','var m;return '+before.slice(start+'.on("nativeCallback",'.length))
 let first=null,waiting=false,reward=null,rendered=false
 const rewardPath='/magica/api/reward/receive'
 const receive=factory(()=>({off(){waiting=false}}),{linkList:{rewardReceive:rewardPath}},
   {ajaxPost:(url,data)=>{reward=session.dispatch('POST',url,JSON.stringify(data))}},
   function(){rendered=true})
 const traces=[]
 const root={CNOfflineHost:{active:()=>true},XMLHttpRequest:class extends EventTarget{},URL,Event,setTimeout,clearTimeout,
   location:{href:'http://127.0.0.1:8982/magica/index.html#/MyPage'},
   __mgTrace17:(kind,method,url,status)=>traces.push([kind,method,url.split("?")[0],status]),
   nativeCallback:c=>{
     if(!waiting)return
     if(first===null)first=typeof c
     receive({},c)
   }}
 api.T.install(root,{session})
 const xhr=new root.XMLHttpRequest()
 xhr.open('GET','/magica/api/page/MyPage?value='+keys.join(',')+'&timeStamp='+Date.now())
 await new Promise(resolve=>{
   xhr.addEventListener('load',()=>{
     const reply=JSON.parse(xhr.responseText)
     assert.equal(xhr.status,200)
     assert.deepEqual(keys.filter(k=>!(k in reply)),[])
     waiting=true
     setTimeout(()=>{root.nativeCallback('');resolve()},10)
   })
   xhr.send()
 })
 console.log('MyPage 200, all 24 models. First callback:',first,'reward:',reward?.status,reward?.body.errorCode)
 assert.equal(first,old?'object':'string')
 if(old)assert.equal(reward.status,404)
 else {
   assert.equal(reward,null)
   assert(rendered)
   assert.deepEqual(traces[0],['api','GET','/magica/api/page/MyPage',200])
   let posted
   const handler=factory(()=>({off(){}}),{linkList:{rewardReceive:rewardPath}},{ajaxPost:(url,data)=>{posted=data.serial}},function(){})
   handler({},{})
   assert.equal(posted,undefined)
   handler({},'test-serial')
   assert.equal(posted,'test-serial')
 }
})().catch(e=>{console.error(e);process.exitCode=1})
