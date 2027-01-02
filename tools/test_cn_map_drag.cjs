// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_map_drag.cjs <staged www/magica> [--branches]
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const {create, cut, cc, profile, now, r, src, path} = require('./test_cn_special50.cjs')
if(process.argv.includes('--branches')){
  const periods=Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(cc)
  const cases={}
  for(const id of [1032,1049,1058,1083]){
    const p=structuredClone(profile)
    p.contentClock={version:1,mode:'historical',anchor:periods.find(e=>e.id===id).last,selectedAt:now}
    const page=create(p).ctx.session.dispatch('GET','/magica/api/page/EventBranchTop','{}')
    assert.equal(page.status,200)
    const {eventList,userEventBranchPointList:rows,userQuestBattleList:battles}=page.body
    cases[id]={eventMaster:eventList.find(e=>e.eventId===id),userEventBranchPointList:rows,userQuestBattleList:battles}
  }
  process.stdout.write(JSON.stringify(cases))
  process.exitCode=0
}else{
  const entry=fs.readFileSync(path+'/entry.js','utf8')
  const sent=[], listeners=new Map(), location={hash:''}
  const document={
    head:{append(){}},createElement:()=>({remove(){}}),
    addEventListener:(k,f)=>listeners.set(k,f),
    removeEventListener:(k,f)=>{assert.equal(f,listeners.get(k));listeners.delete(k)}
  }
  const ctx={document,location,addEventListener(){},__mgDisplay20(c){sent.push(+c.split(',')[0].slice(5));return true}}
  ctx.window=ctx
  vm.runInNewContext(cut(entry,'const mgDisplay20=','function mgImage20')+';window.call=mgDisplay20',ctx)
  for(const [route,push,pop,sel] of [['MainQuestSingleRaid',381,384,'#mapWrap'],['MainQuestBranch',371,373,'#mapWrap'],
                                     ['EventSingleRaidTop',381,384,'#mapWrap'],['EventBranchTop',371,373,'#chartWrap']]){
    location.hash='#/'+route
    ctx.call('game:'+push+',{}')
    const touch=(t,x=10)=>{
      const point={identifier:4,clientX:x,clientY:150}
      const e={touches:t==='end'?[]:[point],changedTouches:[point],target:{closest:s=>s===sel},preventDefault(){},stopPropagation(){}}
      listeners.get('touch'+t)(e)
    }
    touch('start'); touch('move',20);touch('end')
    // No native begin means a tap must not be synthesized.
    assert.deepEqual(sent.splice(0),[push])
    touch('start');touch('move',62);touch('move',95);touch('end',95)
    assert.deepEqual(sent.splice(0),[5,6,6,7])
    touch('start');ctx.call('game:5,[]');touch('move',60);touch('end')
    assert.deepEqual(sent.splice(0),[5])
    touch('start');touch('move',50);touch('cancel')
    ctx.call('game:'+pop)
    assert.deepEqual(sent.splice(0),[5,6,8,pop])
    assert.equal(listeners.size,0)
  }
  console.log('Main and event map native drag, tap, cancellation and cleanup passed')
}
