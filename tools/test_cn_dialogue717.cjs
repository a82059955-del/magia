// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_dialogue717.cjs <staged www/magica> [--all]
// Check display keys against real resources and run the staged tab handlers.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {cc:c,r,profile,now,cut,src}=require('./test_cn_special50.cjs')
const web=path.resolve(process.argv[2]),read=file=>fs.readFileSync(file,'utf8')
const script=read(path.join(web,'js/event/dailytower/EventDailyTowerTop.js'))
const atoms=require(path.join(web,'js/event/dailytower/EventSelectionAtoms.js'))
const helpers=cut(script,'function actorKey717(','function cnEndlessReferenceKey(')
const keyOf=Function(helpers+'return actorKey717')()
// An optional real scenario archive also covers the four 1081 keys absent
// from the shipped resource index, which is not a full pack inventory.
const archive=process.env.MG_SCENARIO717
const files=archive?new Set(require('node:child_process').execFileSync('unzip',['-Z1',archive],
 {encoding:'utf8',maxBuffer:4194304}).split(/\r?\n/).map(p=>p.replace(/^madomagi\/resource\//,''))):
 new Set(read(path.join(__dirname,'../docs/resource-catalog/ios-resource-call-list.txt')).split(/\r?\n/))
const supplement=JSON.parse(read(path.join(__dirname,'../original/cn-offline/Resources43/index.json')))
for(const asset of Object.keys(supplement.files))if(asset.startsWith('resource/scenario/json/oneShot/'))
 files.add(asset.slice('resource/'.length))
const checkKey=key=>assert(files.has('scenario/json/oneShot/'+key+'.json'),'Missing oneShot '+key)
const mapped=new Set(),counts=[0,0,0]
for(const s of Object.values(c.tables.section).filter(s=>s.questType==='DAILYTOWER')){
 const event=c.dailyTowerEvents[s.eventId].event,key=keyOf(event,s.sectionId)
 if(key===String(s.sectionId))continue
 assert(!s.cnSelectionAtoms&&!s.message)
 const mode=['CHALLENGE','EXCHALLENGE','ENDLESSCHALLENGE'].indexOf(s.parameter.split('=')[1])
 assert(mode>=0)
 assert.equal(+key,(4000+s.eventId)*100+[30,40,50][mode])
 checkKey(key)
 counts[mode]++
 mapped.add(s.eventId)
}
assert.deepEqual(counts,[49,49,47])
assert.equal(mapped.size,49)
const e1164=c.dailyTowerEvents[1164].event
for(const [section,key] of [[516410,516410],[516420,516420],[516490,516430],[516495,516440],[516498,516450]]){
 const s=c.tables.section[section]
 assert.equal(s.eventId,1164)
 assert(!s.message&&!s.cnSelectionAtoms,'Review new 1164 captions before changing the empty-state checks')
 assert.equal(keyOf(e1164,section),String(key))
 checkKey(key)
}
const d=c.dailyTowerEvents[1199].event
assert.equal(keyOf(d,519910),'519910')
assert.equal(keyOf(d,519190),'519190')
assert.equal(keyOf({...d,parameterMap:{}},519990),'519990')
assert.equal(keyOf({...d,eventType:'TOWER'},519990),'519990')
const P=r('./profiles'),S=r('./session')
const periods=Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(c)
const select=Function('b','d','g','n','cnAtoms','p','k','document',helpers+
 'var z,cnAtom,tab='+cut(script,'selectQuestType:function(a)',',logPopup:').slice('selectQuestType:'.length)+
 ',show='+cut(script,'B=function(){if(z){p.endL2d();',',S=function(').slice(2)+
 ';return function(a){tab(a);show();return [z,cnAtom]}')
const _=require(path.join(web,'js/libs/underscore-min.js'))
const all=process.argv.includes('--all')
let tabs=0,captions=0
for(const row of periods.filter(p=>p.kind==='剧情活动'&&(all||[1050,1057,1159,1164,1191,1199,1216].includes(p.id)))){
 for(const anchor of [row.first,row.last]){
  const state=new Map(),save=structuredClone(profile)
  save.contentClock={version:1,mode:'historical',anchor,selectedAt:now}
  const store=P.createStore({get:k=>state.get(k)??null,set(k,v){state.set(k,v);return true},
     list:()=>JSON.stringify([...state.keys()])})
  store.save('progress',save,0);store.select('progress')
  const session=S.create({store,catalogs:{progress:c},now:()=>now})
  const n=session.dispatch('GET','/magica/api/page/EventDailyTowerTop','{}').body
  const event=n.eventList.find(v=>v.eventId===row.id),groups={}
  for(const u of n.userSectionList){
   if(u.section?.eventId===row.id)(groups[u.section.parameter.split('=')[1].toLowerCase()]??=[]).push(u)
  }
  const nodes={},querySelector=k=>nodes[k]??={getElementsByClassName:()=>[],style:{}}
  const shell=nodes['#EventDailyTower .charaSerif']={querySelector,style:{}}
  let key
  const ui={doc:{querySelector},addClass(){},removeClass(){}}
  const native={startL2d(a){key=a.key},endL2d(){key=null}}
  const run=select(ui,event,groups,n,atoms,native,_,{})
  assert(groups.normal)
  const modes=Object.keys(groups)
  for(const [i,mode] of modes.concat('normal').entries()){
   const [id,selected]=run(mode),s=groups[mode].find(v=>v.sectionId===id).section
   if(archive)checkKey(key)
   const label=selected?.textCn||s.message
   assert.equal(shell.style.display,label?'':'none')
   assert.equal(nodes['.serifFont'].innerHTML,atoms.html(label||''))
   assert.equal(nodes['.charaName'].textContent,label?selected?.speakerName||s.charaName:'')
   if(selected)assert.equal(key,selected.native.key)
   if(id===519110)assert(label.includes('罗刹女'))
   if(id===519910)assert.equal(key,'519910')
   if(id===505091)assert.equal(key,'505022')
   if(i===modes.length)continue
   if(label)captions++
   tabs++
  }
 }
}
console.log('V71.7 Daily Tower: 145 restored keys in 49 editions,',tabs,'tab displays,',captions,'captions plus return checks')
