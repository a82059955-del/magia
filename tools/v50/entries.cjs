// SPDX-License-Identifier: GPL-3.0-only
// Exercise the pinned upstream calendar probe against iOS sessions. Each date
// has an independent, disposable progress slot. No Android UI or installed save.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const [web,source]=process.argv.slice(2)
const script=fs.readFileSync(path.join(source,'offline/tools/verified-historical-entries.js'),'utf8')
assert.equal(require('node:crypto').createHash('sha256').update(script).digest('hex'),
  'b9df8e272829e4de088a9f654998b5522e8599ec3ac4e8361f0ed740ba7786da')
const {dates,verify}=new Function(script.slice(script.indexOf('const dates ='),script.indexOf('module.exports='))+
  'return {dates,verify}')()
const src=fs.readFileSync(path.join(web,'engine.js'),'utf8')
const end=src.indexOf('async function run(){',src.indexOf('const decode=function readCompactCatalog'))
assert(end>0)
const {r,decode}=new Function('return '+src.slice(0,end)+'return {r:require,decode}})()')()
const catalog=decode(new Uint8Array(fs.readFileSync(path.join(web,'master.bin'))).buffer)
const P=r('./profiles'),S=r('./session')
const core={MagiaOfflineContentClock:r('./content-clock'),MagiaOfflineService:{
  start(bridge,catalog,{profileId,contentClock,now,activitySlot}){
    const store=P.createStore(bridge),profile=P.createInitial(catalog,profileId,now)
    profile.contentClock=contentClock
    store.save(profileId,profile,0)
    store.select(profileId)
    return S.create({store,catalogs:{[profileId]:catalog},now:()=>now,activitySlot})
  }
}}
assert.equal(dates.length,13)
for(const [index,event,quest,date] of dates){
  assert.equal(verify(core,catalog,event,quest,date+' 12:00:00'),true,'timeline-'+index+' / '+date)
}
console.log('V50 historical entrances passed for '+dates.length+' dates')
