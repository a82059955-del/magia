// Run against staged www/magica. No network, real tickets or saves.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const entry=fs.readFileSync(process.argv[2]+'/entry.js','utf8')
const start=entry.indexOf('async function storyReady(model,run)')
const end=entry.indexOf('async function continueScene(',start)
assert(start>=0 && end>start)
async function check(results,leave=false){
 const model={questBattleModel:{sceneZeroStoryIds:'902101-010,902101-010_homura'}}
 let runs=0,notices=0,back='',blocked=true,route='QuestStoryOnly'
 const requests=[]
 const app={questStoryOnlyModel:model,historyArr:['MyPage','MainQuest','QuestStoryOnly'],
  androidKeyStop:true,androidKeyForceStop:true,tapBlock(v){blocked=v}}
 const ctx={page:()=>route,require:()=>app,location:{replace:s=>back=s},
  iosGame:{notice:()=>notices++},webkit:{messageHandlers:{magiaPacks:{postMessage:async m=>{
   requests.push(m.id)
   if(leave)route='MyPage'
   const result=results.shift()
   if(result instanceof Error)throw result
   return result
  }}}}}
 ctx.window=ctx
 vm.runInNewContext(entry.slice(start,end),ctx)
 await ctx.storyReady(model,()=>runs++)
 return {runs,notices,back,blocked,app,requests}
}
;(async()=>{
 for(const results of [[true,true],[1,1],[true,1]]){
  const x=await check(results)
  assert.equal(x.runs,1)
  assert.equal(x.notices,0)
  assert.deepEqual(x.requests,['902101-010','902101-010_homura'])
  assert(x.app.questStoryOnlyModel)
 }
 for(const bad of [false,0,null,undefined,'1',{},new Error('bridge')]){
  const x=await check([true,bad])
  assert.equal(x.runs,0)
  assert.equal(x.notices,1)
  assert.equal(x.back,'#/Scene0Top')
  assert.equal(x.app.questStoryOnlyModel,null)
  assert.deepEqual(Array.from(x.app.historyArr),['MyPage'])
  assert(!x.blocked&&!x.app.androidKeyStop&&!x.app.androidKeyForceStop)
 }
 for(const value of [true,false]){
  const x=await check([value],true)
  assert(!x.runs&&!x.notices&&!x.back)
  assert.equal(x.requests.length,1)
 }
 console.log('Scene 0: boolean/numeric success, missing or rejected second script, navigation passed')
})().catch(e=>{console.error(e);process.exitCode=1})
