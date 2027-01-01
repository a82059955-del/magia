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
