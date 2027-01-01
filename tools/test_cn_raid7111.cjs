// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_raid7111.cjs <staged www/magica>
'use strict'
const assert=require('node:assert/strict')
const {create,cut,cc,profile,now,r,src,path:web}=require('./test_cn_special50.cjs')
const fs=require('node:fs')
const periods=Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(cc)
const code=fs.readFileSync(web+'/js/quest/QuestUtil.js','utf8')
const start=code.indexOf('var C="TOWER DAILYTOWER')
const stop=code.indexOf('a.appendChild(c)}}};',start)
assert(start>0 && stop>start)
const make=Function('f','z','k','document','var m={},h={};'+code.slice(start,stop+'a.appendChild(c)}}};'.length)+'return h.eventTabSwitch')
function tabs(model,items=model.eventList, tutorialId){
  const rows=[]
  const doc={
    querySelector:()=>({appendChild(el){rows.push(el)}}),
    createElement:()=>({dataset:{},querySelector(){return this},style:{}})
  }
  const apply=make({doc,addClass(){},tutorialId},{getPageJson:()=>model},{each:(list,f)=>list.forEach(f)},doc)
  apply(items)
  return rows
}
function visit(anchor,ordinarySelectionId='auto'){
  const p=structuredClone(profile)
  p.contentClock={version:1,mode:'historical',anchor,selectedAt:now}
  p.activityOverride={version:2,mirrorSelectionId:'arena:free',specialSelectionId:'group:default',ordinarySelectionId}
  const {ctx}=create(p)
  return name=>{
    const result=ctx.session.dispatch('GET','/magica/api/page/'+name,'{}')
    assert.equal(result.status,200,result.body.errorCode)
    return result.body
  }
}
let count=0
for (const row of periods.filter(p=>['单人讨伐','踏破'].includes(p.kind))){
  const view=visit(row.first),raid=row.kind==='单人讨伐'
  const dest=raid?'EventSingleRaidTop':'EventAccomplishTop'
  for(const page of [1075,1122].includes(row.id)?['MainQuest','SubQuest','CharaQuest','EventQuest']:['MainQuest']){
    const result=view(page)
    const item=result.cnArchiveTab7111
    assert.equal(item?.eventId,row.id,page+' '+row.id)
    const links=tabs(result)
    assert.equal(links.length,1,row.id)
    assert.equal(links[0].dataset.href,'#/'+dest,row.id)
    const art=links[0].style.background
    if(art.includes('/banner/')){
      const home=view('MyPage').cnHistoricalSelectionWindow
      assert.equal(home.eventId,row.id)
      assert(art.includes(home.imagePath+'_m.png'),row.id)
      assert(fs.existsSync(web+home.imagePath.replace('/magica','')+'_m.png'),row.id)
    }else assert(art.includes('/'+row.id+'/tab_limited_quest_s.png'),row.id)
    assert(!tabs(result,[],true).length)
    assert.equal(tabs(result,[{eventType:'TOWER',eventId:1003}])[0].dataset.href,'#/EventTowerTop')
  }
  if([1075,1122].includes(row.id)){
    assert(!view('MyPage').cnArchiveTab7111)
    const warm='?value=&timeStamp=1733255000000'
    assert.equal(tabs(view('MainQuest'+warm))[0].dataset.href,'#/'+dest)
    const play=view(dest+warm)
    assert.equal((play.offlineRumorsFirst||play.offlineRumorsReplay).eventId,row.id)
    const opening=r('./content-clock').parse(row.id===1075?'2019/10/31 16:00:00':'2021/01/12 16:00:00')
    assert.equal(row.from,opening)
    assert(!visit(opening-1000)('MainQuest').cnArchiveTab7111)
    assert.equal(visit(opening)('MainQuest').cnArchiveTab7111.eventId,row.id)
    assert(!visit(row.to+1000)('MainQuest').cnArchiveTab7111)
    assert(!visit(row.first,'none')('MainQuest').cnArchiveTab7111)
  }
  count++
}
assert.equal(count,21)
console.log('V71.11 quest tabs: 16 raids, 5 accomplish events, both Rumors openings, end dates and disabled activity passed')
