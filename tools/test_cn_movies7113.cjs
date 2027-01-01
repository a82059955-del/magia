// SPDX-License-Identifier: GPL-3.0-only
// Exercise the staged StoryCollection handler before/after native playback.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(process.argv[2],f),'utf8')
const html=read('template/collection/StoryCollection.html'),js=read('js/collection/StoryCollection.js')
const native=fs.readFileSync(path.join(__dirname,'../original/cn-offline/MagiaPackBridge.m'),'utf8')
const files={ep1opening:'op_movie.usm',ep1ending:'102005_epilogue.usm',ep1ending_mn:'102005_epilogue_mn.usm',
             ep2opening:'op_movie2.usm',ep2ending:'103305_epilogue.usm'}
const root='resource/movie/other/'
assert(html.includes('ep1ending none" data-id="ep1ending_mn" aria-label="第一部片尾动画（北美版）"><span>第一部片尾（北美版）</span>'))
assert(js.includes('querySelectorAll("#tabBtn .ep1ending")'))
for(const section of [102005,102204,103306])assert(js.includes('sectionId:'+section+'}))&&a.toJSON().cleared'))
assert(js.includes('.bookmark717 .movie7113");if(F)F.movie7113=null;'))
assert.deepEqual([...html.matchAll(/movieBtn[^>]* data-id="(\w+)"/g)].map(m=>m[1]),Object.keys(files))
const bridge=native.slice(native.indexOf('[op isEqual:@"archiveMovie7113"]'),native.indexOf('[op isEqual:@"opening"]'))
assert.deepEqual([...bridge.matchAll(/@"(\w+\.usm)"/g)].map(m=>m[1]),Object.values(files))
for(const marker of ['containsObject:name','@"high/",@"low/"','magiaResourceOpen(path.UTF8String)','mg34usm(fd)','close(fd)'])
 assert(bridge.includes(marker))
new Function(js)
const start=js.indexOf('playMovie:async function'),end=js.indexOf('}),G=p.View.extend',start)
assert(start>0&&end>start)
const calls=[],requests=[],popups=[],listener=new Map(),view={}
const channel={on:(name,fn)=>listener.set(name,fn),off(scope){
 assert.equal(scope,'.movie7113')
 listener.delete('nativeCallback.movie7113')
}}
let lookup,throwPlay=false,scrolled=false
const window={webkit:{messageHandlers:{magiaPacks:{postMessage(req){requests.push(req);return lookup(req.name)}}}}}
const b={routeSerial716:1,onScreen716:(name,v)=>name==='StoryCollection'&&v===b.routeSerial716,
 isScrolled:()=>scrolled,PopupClass:function(opts){popups.push(opts.content)},
 ready:{target:{},show(){calls.push('show')},hide(){calls.push('hide')}},
 preNativeFadeIn(fn,ms){assert.equal(ms,500);calls.push('fade');fn()}}
const h={playMovie(file){if(throwPlay)throw Error();calls.push(file)},
 stopBgm(){calls.push('stop')},startBgm(){calls.push('start')},changeBg(){calls.push('bg')},setWebView(){calls.push('return')}}
const play=Function('b','h','$','window','return ({'+js.slice(start,end)+'}).playMovie')(b,h,()=>channel,window)
function tap(id,locked=false){
 const event={preventDefault(){},currentTarget:{dataset:{id},classList:{contains:key=>key==='none'&&locked}}}
 const result=play.call(view,event)
 event.currentTarget=null
 return result
}
async function test(){
 const na='ep1ending_mn'
 await tap(na,true);await tap('bad')
 scrolled=true;await tap('ep1opening');scrolled=false
 assert.equal(requests.length,0)
 // An installed ordinary ending must never masquerade as the NA ending.
 for(const result of ['',root+files.ep1ending,root+files[na]+'.001']){
  lookup=()=>result
  await tap(na)
  assert.match(popups.pop(),/北美版/)
  assert.deepEqual(calls,[])
 }
 lookup=()=>Promise.reject(new Error('no bridge'))
 await tap('ep2opening')
 assert.match(popups.pop(),/无法检查/)
 assert.deepEqual(calls,[])
 for(const [id,name] of Object.entries(files)){
  for(const quality of ['', 'high/', 'low/']){
   const file=root+quality+name
   lookup=()=>file
   await tap(id)
   assert.deepEqual(requests.at(-1),{key:'21',op:'archiveMovie7113',name})
   const count=requests.length
   await tap(na)
   assert.equal(requests.length,count)
   const finish=listener.get('nativeCallback.movie7113')
   finish(null,{mgPageEcho716:true})
   assert.deepEqual(calls,['fade','show','stop',file])
   finish(null,{});finish(null,{})
   assert.deepEqual(calls.splice(0),['fade','show','stop',file,'bg','start','return','hide'])
   assert.equal(listener.size,0)
  }
 }
 throwPlay=true
 await tap('ep2ending')
 assert.match(popups.pop(),/无法播放/)
 assert.deepEqual(calls.splice(0),['fade','show','stop','bg','start','return','hide'])
 assert.equal(listener.size,0)
 let reply
 lookup=()=>new Promise(resolve=>{reply=resolve})
 const pending=tap(na),count=requests.length
 await tap('ep1opening')
 assert.equal(requests.length,count)
 b.routeSerial716++
 reply(root+files[na]);await pending
 assert.deepEqual(calls,[]);assert.deepEqual(popups,[])
 console.log('StoryCollection 7113: five movie buttons, quality variants, missing/invalid sources, duplicate taps and stale replies passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
