// node tools/test_cn_offline50.cjs <staged www/magica>
// Isolated test store. Exercise the exact native host cut, no writes to a device.
'use strict'
const fs=require('node:fs'),vm=require('node:vm'),A=require('node:assert/strict')
const web=process.argv[2]
const engine=fs.readFileSync(web+'/engine.js','utf8')
const objc=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaEngine.m','utf8')
const decoder=objc.slice(objc.indexOf('[_ctx evaluateScript:@"if(typeof TextDecoder'),objc.indexOf('// Exact-size JSC-owned'))
const code=[...decoder.matchAll(/"(?:[^"\\]|\\.)*"/g)].map(m=>JSON.parse(m[0])).join('')
const raw=fs.readFileSync(web+'/master.bin')
const mem=new Map()
const io=(op,slot,value)=>{if(op==='read')return mem.get(slot)||'';mem.set(slot,value);return 'ok'}
const ctx=vm.createContext({window:{webkit:{messageHandlers:{magiaSaves:{postMessage:({op,slot,value})=>io(op,slot,value)}}},
  mg97:{saved(){},failed(){throw Error('flush')},response(){}}},document:{getElementById:()=>null},crypto,console,setTimeout,clearTimeout})
vm.runInContext(code,ctx)
const td=vm.runInContext('new TextDecoder()',ctx)
const text='x'.repeat(32767)+'中文🌙'
A.equal(td.decode(Buffer.from(text)),text)
const api=vm.runInContext(engine.slice(0,engine.indexOf('async function run(){'))+
  'return {setupGame,S:require("./session"),P:require("./profiles"),G:require("./growth"),decode}})()',ctx)
const c=api.decode(new Uint8Array(raw).buffer)
const initial=c.part2HardInitial.questIds,recovered=c.part2HardRecovered.questIds
A.equal(initial.length,27)
A.equal(recovered.length,297)
A.equal(new Set([...initial,...recovered]).size,324)
for(const id of [...initial,...recovered]){
  const q=c.battle.quests[id]
  A.equal(q.rewardRules.questBattleId,id)
  A.equal(q.repeat.rewardRules.questBattleId,id)
  A.equal(q.rewardRules.masterFirstRewardCodes.join(','),c.tables.questBattle[id].firstClearRewardCodes)
  A.ok(!q.repeat.rewardRules.masterFirstRewardCodes)
}
A.equal(c.historicalEventLogin.campaigns.length,32)
A.equal(c.historicalRaids.questIds.length,17)
A.equal(Object.keys(c.extermination.playerMemoriaBonuses[2009]).length,10)
const full=api.P.createInitial(c,'full',Date.now())
for(const id of initial)A.equal(full.state.userQuestBattleList.find(q=>q.questBattleId===id).cleared,false)
const state=full.state,keep=state.userLive2dList
state.userLive2dList=keep.filter(x=>x.charaId!==1042)
const extra=api.G.missingHomeVariants(state,c,1042)
A.equal(extra.map(x=>x.live2dId).join(','),'01,02,03,04')
A.equal(api.G.missingHomeVariants({...state,userCardList:[]},c,1042).length,0)
A.equal(api.G.missingHomeVariants({...state,userLive2dList:keep},c,1042).length,0)
A.equal(api.G.acquiredCostumes(c,1042,['00','01']).join(','),'00,01,02,03,04')
A.equal(api.G.acquiredCostumes(c,1042,[]).length,0)
// Model a CN fourth-slot save after the owner retired a costume and reset
// a quest. Definitions survive in the slot without granting extra ownership.
function importTest(c,P,S,A){
 const now=Date.now(), p=P.createInitial(c,'progress',now),s=p.state
 const owner=s.gameUser.userId
 p.provenance.preset='fourth-progress-v1'
 const keep=s.userLive2dList.find(row=>row.userId===owner)
 const live=keep.charaId+':'+keep.live2dId
 const defs={live2d:{[live]:{charaId:keep.charaId,live2dId:keep.live2dId},'9876:98':{charaId:9876,live2dId:'98'}},
   section:{987654:{sectionId:987654}},questBattle:{9876541:{questBattleId:9876541}}}
 s.offlineImportedMasters={ownerId:owner,policy:'owned-import-static-v1',tables:defs}
 const query=profile=>{
  const data=new Map(),store=P.createStore({get:k=>data.get(k)??null,set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
  store.save('progress',profile,0);store.select('progress')
  const service=S.create({store,catalogs:{progress:c},now:()=>now})
  const page=service.dispatch('POST','/magica/api/page/MyPage',JSON.stringify({value:'gameUser,userLive2dList'}))
  return {page,saved:store.load('progress').profile.state}
 }
 const {page,saved}=query(p)
 A.equal(page.status,200,page.body.errorCode)
 A.ok(page.body.userLive2dList.some(row=>row.charaId===keep.charaId&&row.live2dId===keep.live2dId))
 A.ok(!page.body.userLive2dList.some(row=>row.charaId===9876))
 A.equal(JSON.stringify(saved.offlineImportedMasters.tables),JSON.stringify(defs))
 s.userLive2dList.push({charaId:9876,live2dId:'98',userId:'other'})
 A.equal(query(p).page.status,409)
 console.log('V50 CN import with retired costume and quest progress, retained owned row and foreign owner guard OK')
}
importTest(c,api.P,api.S,A)
;(async()=>{
  const live=await api.setupGame(api.P,api.S,c)
  const page=live.dispatch('POST','/magica/api/page/MyPage',JSON.stringify({value:'userLive2dList,gameUser'}))
  A.equal(page.status,200,page.body.errorCode)
  A.ok(page.body.gameUser.userId)
  await ctx.window.iosGame.flush()
  A.ok(mem.has('auto'))
  console.log('V50 JSC host, UTF-8, catalog, new full slot, owned variants and MyPage OK')
})().catch(e=>{console.error(e);process.exitCode=1})
