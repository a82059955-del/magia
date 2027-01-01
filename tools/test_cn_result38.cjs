// node tools/test_cn_result38.cjs <staged www/magica>. Disposable in-memory storage.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const dir=process.argv[2],slots=new Map()
global.window=global
// CN battles no longer use a JS simulator. Feed a representative native
// result into the real receipt handler, using the waves from native/get.
require('./test_cn_accomplish716.cjs')
global.document={cookie:''}
window.webkit={messageHandlers:{magiaSaves:{postMessage:async({op,slot,value})=>op==='read'?slots.get(slot)||'':slots.set(slot,value)}}}
window.mg97={saved(){},failed(){},response(){}}
const src=fs.readFileSync(path.join(dir,'engine.js'),'utf8').split('async function run(){')[0]
const api=Function('return '+src+'return {setupGame,S:require("./session"),P:require("./profiles"),decode}})()')()
const boot=fs.readFileSync(path.join(__dirname,'../original/cn-offline/MagiaWebBoot.js'),'utf8')
;(async()=>{
 const catalog=api.decode(Uint8Array.from(fs.readFileSync(path.join(dir,'master.bin'))).buffer)
 const session=await api.setupGame(api.P,api.S,catalog)
 const base='/magica/api/quest/'
 const start=session.dispatch('POST',base+'start',JSON.stringify({questBattleId:1011011,deckType:11}))
 assert.equal(start.body.resultCode,'success')
 const row=iosGame.checkPreparation()
 Function('window','handlers','row',boot.slice(boot.indexOf('const suspect32'),boot.indexOf('function nativeQuest32'))+'battle=row;')(window,()=>({}),row)
 const response=JSON.parse(await window.__mgBattleAPI(base+'native/get',JSON.stringify({userQuestBattleResultId:row.userQuestBattleResultId}),true,{}))
 assert.equal(response.status,200)
 const report=window.report716(row.userQuestBattleResultId,response.body)
 report.userQuestBattleResultId=''
 const send=r=>window.__mgBattleAPI(base+'native/result/send',JSON.stringify(r))
 await assert.rejects(send({...report,userQuestBattleResultId:'unrelated'}))
 await assert.rejects(send({data:JSON.stringify({...report,userQuestBattleResultId:'unrelated'})}))
 await assert.rejects(send({result:'SUCCESSFUL'}))
 const reply=await send({result:JSON.stringify(report)})
 assert.equal(await send({data:report}),reply)
 const settled=JSON.parse(reply)
 assert.equal(settled.status,200,settled.body.errorCode)
 assert.equal(settled.body.resultCode,'success')
 assert(settled.body.userQuestBattleResultList.some(r=>r.id===row.userQuestBattleResultId&&r.questBattleStatus===report.result))
 assert.equal(await send(report),reply)
 assert(!iosGame.checkPreparation())
 console.log('1011011 receipt and idempotent retry passed',report.result)
})().catch(e=>{console.error(e);process.exitCode=1})
