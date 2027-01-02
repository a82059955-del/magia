// SPDX-License-Identifier: GPL-3.0-only
// Exercise the staged handlers, including the two halves of a real tap.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(process.argv[2],'js',f+'.js'),'utf8')
function part(src,from,to){
 const i=src.indexOf(from),j=src.indexOf(to,i)
 assert(i>=0&&j>i,from)
 return src.slice(i,j)
}
function checkReviewProgress(){
 const src=fs.readFileSync(path.join(process.argv[2],'engine.js'),'utf8')
 const factories={},mod={exports:{}}
 Function('factories',part(src,'factories["./story-collection"]=','factories["./login-stories"]='))(factories)
 factories['./story-collection'](mod,mod.exports,()=>({archiveVisible:(c,id)=>id!==88}))
 const ids=['508101-0_a','508101-1_b','508101-1_c','508101-0,508101-1_b','508101-0,508101-2','']
 const stories=ids.map(storyIds=>({storyIds}))
 const catalog={storyCollection:{formatVersion:1,sectionStillList:[],arenaBattleFreeRankClassList:[],
  eventStoryList:[{eventId:1081,storyList:stories},{regularEventId:1081,storyList:stories}],
  campaignStoryList:[{campaignId:1081,storyList:stories},{campaignId:88,storyList:stories}],
  puellaStoryList:[{eventId:1191,storyList:stories}]}}
 const rows=[{adventureId:'508101-0'},{adventureId:'508101-1_b'},{regularEventId:1081},
  {campaignId:'1081'},{eventId:1191}].map(row=>({userId:'a',...row}))
 // Count saved-row visits instead of setting a machine-dependent time budget.
 let visits=0
 const state={gameUser:{userId:'a'},userQuestAdventureList:new Proxy(rows,{get(target,k){
  if(/^\d+$/.test(String(k)))visits++
  return target[k]
 }})}
 const project=()=>mod.exports.project(state,catalog,0)
 const projected=project()
 assert(visits<=rows.length*2)
 assert.deepEqual(projected.eventStoryList[0].storyList.map(s=>s.isOpen),[true,true,false,true,false,false])
 assert.equal(projected.eventStoryList[1].isOpen,true)
 assert.equal(projected.puellaStoryList[0].isOpen,true)
 assert.equal(projected.campaignStoryList.length,1)
 assert.equal(projected.campaignStoryList[0].isOpen,false)
 assert(!('isOpen' in stories[0]))
 rows.push({userId:'a',eventId:1081})
 assert.equal(project().eventStoryList[0].isOpen,true)
 rows.push({userId:'b',adventureId:'508101-2'})
 assert.throws(project,/foreign_story_progress/)
}
checkReviewProgress()
const handlers={},button={tagName:'BUTTON',classList:new Set()}
button.classList.contains=button.classList.has.bind(button.classList)
const events={on(name,selector,callback){if(selector==='.TE')handlers[name]=callback}}
const core={addClass:(el,c)=>el.classList.add(c),removeClass:(el,c)=>el.classList.delete(c)}
Function('define','$','document','setTimeout',read('_common/commonEvent'))(
 (deps,f)=>f({}, {},core,{},{}),()=>events,{},fn=>fn())
let prevented=0
function touch(type,timeStamp){
 handlers[type]({currentTarget:button,type,timeStamp,preventDefault(){prevented++}})
}
touch('touchstart',10);touch('touchend',170)
assert.equal(prevented,1)
touch('touchstart',200);touch('touchmove',810);touch('touchend',880)
assert.equal(prevented,1)
touch('touchstart',900);touch('touchcancel',940)
assert(!button.classList.has('touch'))

const common=read('_common/backboneCommon'),archive=read('collection/StoryCollection')
for(const code of [common,archive,read('_common/nativeCommand')])new Function(code)
function checkReviewRows(){
 const view={reviewRows:new WeakMap(),reviewTabs:new Set()},renders=[],list=[]
 function Row({model}){
  this.model=model;this.el={}
  this.render=()=>{renders.push([this.model.eventId,this.model.storyList.length]);return this}
 }
 Row.prototype.parentView=view
 const col={classList:{toggle(){},contains(){return true}}}
 const page={getElementsByClassName:k=>k==='scrollInner'?[{appendChild(el){list.push(el)}}]:[col]}
 const core={doc:{getElementById:()=>page},isScrolled:()=>false,scrollRefresh(){},scrollSet(){}}
 const add=Function('b','r','t','var '+part(archive,'O=function(a){if(!(1>a.storyList.length))',',r=p.View.extend')+';return O')(core,Row,'1081')
 const expand=Function('b','m','return ({'+part(archive,'openColumn:function(a){',',prologueStart:')+'}).openColumn')(core,'event')
 const other={eventId:1199,storyList:[{},{}]}
 add(other);add({eventId:1081,storyList:[{}]})
 assert.deepEqual(renders,[[1199,0],[1081,1]])
 assert.equal(other.storyList.length,2)
 for(let i=0;i<3;i++)expand.call(view,{preventDefault(){},currentTarget:{parentNode:list[0],dataset:{chapter:'Event1199'}}})
 assert.deepEqual(renders,[[1199,0],[1081,1],[1199,2]])
 const rendered=[]
 const tab=Function('v','ca','h','b','return ({'+part(archive,'reviewTab:function(tab){',',tabScreen:')+'}).reviewTab')(
  key=>rendered.push(key),()=>[],{getBaseData(){}},{getNativeObj(){},scrollSet(){}})
 for(const key of ['event','chara','special','chara'])tab.call(view,key)
 assert.deepEqual(rendered,['chara'])
}
checkReviewRows()
const rendered=[]
const b={doc:{getElementById:()=>({getElementsByClassName:()=>[{appendChild:n=>rendered.push(n)}]}),
 createElement:()=>({})}}
const groups=Function('f','b','K','var '+part(archive,'ba=function(a){\n a=f.filter',',K=p.View.extend')+';return ba')(
 {filter:(a,f)=>a.filter(f),some:(a,f)=>a.some(f),each:(a,f)=>a.forEach(f)},b,
 function({model}){this.render=()=>({el:model})})
const empty={eventId:0,storyList:[]},chapter={eventId:1191,storyList:[{storyIds:'519110-0',isOpen:true}]}
const locked={eventId:1194,storyList:[{storyIds:'519410-0',isOpen:false}]}
groups([empty,chapter,locked])
assert.deepEqual(rendered,[chapter,locked])
assert.equal(locked.storyList[0].isOpen,false)
rendered.length=0
groups([empty,locked])
assert.equal(rendered[0].className,'storyCautionText ts_white')
const channel={
 listeners:new Map(),
 on(k,f){this.listeners.set(k,f);return this},
 one(k,f){return this.on(k,(...args)=>{this.listeners.delete(k);f(...args)})},
 off(ns){assert(ns);for(const k of this.listeners.keys())if(k.endsWith(ns))this.listeners.delete(k);return this},
 fire(name,arg){for(const [k,f] of [...this.listeners])if(k.split('.')[0]===name)f({},arg)}
}
const visits=[],scripts=[],visible=[],alerts=[],played=[],timers=[],log=[],stored=new Map()
const win={__mgQuestWK:true,iosGame:{notice:s=>alerts.push(s)},__mgStory18:(...args)=>log.push(args),
 webkit:{messageHandlers:{magiaPacks:{postMessage(req){
  assert.equal(req.key,'31');assert.equal(req.op,'story')
  return new Promise(resolve=>scripts.push({id:req.id,resolve}))
 }}}}}
const loc={hash:'#/StoryCollection/1159'}
const app={location:'StoryCollection',routeSerial716:5,ready:{target:{}},androidKeyStop:true,addClassId(){},
 linkList:{userQuestAdventureRegist:'regist'},responseSetStorage(){}}
let refuse=false
const cmd={startStory(id){played.push(id);return !refuse},getStorySaveData(){},setWebView(v){visible.push(v)},
 changeBg(){},startBgm(){},endL2d(){}}
const timer=f=>timers.push(f)
const open=Function('a','location','window','l','setTimeout','clearTimeout',
 part(common,'a.onScreen716=function',';a.storage={}')+';return opening716')(app,loc,win,()=>channel,timer,()=>{})
const review=Function('b','h','window','$','setTimeout','localStorage',
 'var q="515910-0:515910-1_35Bxz",C,'+part(archive,'x=function(a,c){\n var visit=',',v=function(a,c){')+';return {play:x,bookmark:N}')(
 app,cmd,win,()=>channel,timer,{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)})
const reply=val=>channel.fire('nativeCallback',val)
const probe=async (id,ok)=>{
 const s=scripts.shift();assert.equal(s.id,id);s.resolve(ok);await Promise.resolve()
}
async function run(){
 const first='515910-0',next='515910-1_35Bxz'
 review.bookmark()
 review.play([first,next],'section_event_1159')
 await probe(first,1)
 channel.fire('saveDataCallback',{})
 reply({mgPageEcho716:true})
 assert.deepEqual(played,[first]);assert.equal(scripts.length,0)
 reply({isSkipped:false});reply({})
 await probe(next,1)
 assert.deepEqual(played,[first,next])
 reply({isSaved:true})
 assert.equal(stored.get('storedVoiceTarget'),'section_event_1159')
 assert.equal(stored.get('storedStoryIds'),first+':'+next)
 timers.shift()()
 assert(visible.at(-1));assert.equal(app.androidKeyStop,false)
 review.play([first]);await probe(first,0)
 assert.equal(alerts.length,1);assert(visible.at(-1))
 refuse=true;review.play([first]);await probe(first,1)
 assert.equal(alerts.length,2);assert(!channel.listeners.has('nativeCallback.review717'))
 refuse=false;review.play([first]);app.leaveOpening716();await probe(first,1)
 assert.equal(played.length,3)
 app.location='EventDailyTowerTop';loc.hash='#/EventDailyTowerTop'
 app.ready.target.classList={contains:()=>true}
 const config={opening716:app.location,storyId:'519110-0',cmd,ajaxControl:{ajaxPost(){visits.push('post')}},
  callback(){visits.push('render')}}
 open(config,true);timers.shift()();await probe(config.storyId,0)
 assert.deepEqual(visits,['render']);assert.equal(alerts.length,3)
 open(config,true);timers.shift()();app.leaveOpening716();await probe(config.storyId,1)
 assert.deepEqual(visits,['render'])
 open(config,true);timers.shift()();await probe(config.storyId,1)
 assert.deepEqual(visits,['render','post'])
 console.log('V71.7 touch, script probes, missing story, relay failure, bookmark, page echo and route guards passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
