// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_map715.cjs <staged www/magica> [--pages]
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const {create, cut, cc, profile, now, r, src, path} = require('./test_cn_special50.cjs')
const js = fs.readFileSync(path+'/js/event/singleraid/EventSingleRaidTop.js','utf8')
const template = fs.readFileSync(path+'/template/event/singleraid/EventSingleRaidTop.html','utf8')
function checkActors() {
  const entry = fs.readFileSync(path+'/entry.js','utf8')
  const opened = [], sent = [], host = {isConnected:true}
  let active
  const ctx = {
    location:{hash:''}, document:{getElementById:key=>active===key?host:null,
      head:{append(){}}, createElement:()=>({remove(){}})},
    addEventListener(){}, __mgDisplay20:c=>{sent.push(c); return true},
    mgQuest52:{stop(){},open(data,stock,fallback,view){
      assert.equal(view,host)
      opened.push(data.key)
      fallback()
    }}
  }
  ctx.window = ctx
  vm.runInNewContext(cut(entry,'const mgDisplay20=','function mgImage20')+';window.display=mgDisplay20',ctx)
  const call = (key,id='0',type=1)=>ctx.display('game:311,'+JSON.stringify({key,id,type,x:230,y:288}))
  for(const [route,target] of Object.entries({
    EventSingleRaidTop:'EventSingleRaidSelect',EventStoryRaidTop:'EventStoryRaidSelect',
    EventAccomplishTop:'EventAccomplishTop',EventTowerTop:'EventTower',
    EventDailyTowerTop:'EventDailyTower',EventTrainingCharaSelect:'EventTrainingCharaSelect'
  })){
    ctx.location.hash='#/'+route
    active=null
    const n=opened.length
    call('506101')
    active=target
    call('506101','100100')
    call('506101','0',0)
    call('unknown')
    assert.equal(opened.length,n)
    call('506101')
    assert.equal(opened.length,n+1)
    assert.equal(opened.at(-1),'506101')
    assert(sent.at(-1).startsWith('game:311,'))
    ctx.display('game:312')
    assert.equal(sent.at(-1),'game:312')
  }
}
new Function(js)
const cases = {
  1008:'offlineDaze1008', 1015:'offlineBell1015', 1023:'offlineCross1023', 1061:'offlineBell1061',
  1063:'offlineNanohaFirst', 1065:'offlineRebel1065', 1072:'offlineCross1072', 1075:'offlineRumorsFirst',
  1096:'offlineNanohaRerun', 1101:'offlineRebel1101', 1102:'offlineLegendFirst', 1109:'offlineDaze1109',
  1122:'offlineRumorsReplay', 1123:'offlineMemorableFlower', 1129:'offlineDependenceBlue', 1158:'offlineLegendRerun'
}
const periods = Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(cc)
assert.deepEqual(periods.filter(x=>x.kind==='单人讨伐').map(x=>x.id).sort(),Object.keys(cases).map(Number))
for(const id of ['EventSingleRaidTop','areaCompleteNum','eventLogo','mapWrap','archiveBtn','helpBtn','resetPosition']) {
  assert(template.includes("id='"+id+"'") || template.includes('id="'+id+'"'))
}
const pages = {}
for (const [key,field] of Object.entries(cases)) {
  const id = Number(key)
  const p = structuredClone(profile)
  p.contentClock = {version:1,mode:'historical',anchor:periods.find(e=>e.id===id).first,selectedAt:now}
  const {ctx} = create(p)
  const page = ctx.session.dispatch('GET','/magica/api/page/EventSingleRaidTop','{}')
  assert.equal(page.status,200,id)
  const cap = page.body[field]
  assert.equal(cap.eventId,id,id)
  assert(Array.isArray(cap.points),id)
  assert(js.includes('.'+field),field)
  if (id===1061) {
    assert.deepEqual(Array.from(cap.points,p=>p.s),[506101])
    assert.equal(cap.firstFormationQuest.questBattleId,5061011)
    assert.equal(page.body.pointList,undefined)
  }
  pages[id] = page.body
}
if (process.argv.includes('--pages')) process.stdout.write(JSON.stringify(pages))
else {
  checkActors()
  assert.equal(js.split('var map715 = bindRaidMap715(').length-1,11)
  assert.equal(js.split('map715.disconnect();').length-1,11)
  const projection = cut(js,'function bindRaidMap715(','const raidMapCss715')
  assert(projection.includes('f.template(R)'))
  assert(projection.includes('original.click()'))
  assert(!/pushEventSingleRaid|ajaxPost|questStart|\.startQuest|\.startStory/.test(projection))
  assert(js.includes('d.pushEventSingleRaid(b)'))
  console.log('V71.5: 16 single-raid pages, 11 archive hooks and original CN HUD verified')
}
