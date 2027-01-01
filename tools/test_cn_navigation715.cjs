// SPDX-License-Identifier: GPL-3.0-only
// Execute the installed handlers. Exercise teardown both before and after
// story dispatch, without invoking the renderer or changing a device save.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(path.join(process.argv[2],'js',f+'.js'),'utf8')
const home=read('user/MyPage'),tower=read('event/tower/EventTowerTop')
function part(src,from,to){
 const a=src.indexOf(from),b=src.indexOf(to,a)
 assert(a>=0&&b>a)
 return src.slice(a,b)
}
const refresh=Function('a','g',part(home,'if(Array.isArray(g.campaignList)&&!g.loginBonusCampaignList','if(g.supportPoint'))
const pending=()=>[{offlineLoginAdvance:1,storyIds:['a','b']}]
const common={loginBonusCampaignList:pending()}
refresh(common,{campaignList:[]})
assert.equal(common.loginBonusCampaignList,null)
const other=[{campaignId:23}]
common.loginBonusCampaignList=other
refresh(common,{campaignList:[]})
assert.equal(common.loginBonusCampaignList,other)
refresh(common,{campaignList:[],loginBonusCampaignList:pending()})
assert.deepEqual(common.loginBonusCampaignList,pending())
const split=Function('b',part(home,'b=Array.isArray(b.storyIds)','for(var c=b.length')+'return b')
assert.deepEqual(split({storyIds:'a,b'}),['a','b'])
const before=common.loginBonusCampaignList[0]
assert.deepEqual(split(before),['a','b'])
assert.notEqual(split(before),before.storyIds)

function harness(){
 const listeners=new Map(),jobs=[],ready={},started=[]
 const animation=new Map()
 const $=el=>{
  const target=el===ready?animation:listeners
  return {
   on(name,fn){target.set(name,fn)},
   one(name,fn){target.set(name,()=>{target.delete(name);fn()})},
   off(ns){for(const key of target.keys())if(!ns||key.endsWith(ns))target.delete(key)}
  }
 }
 const cmd={endL2d(){},changeBg(){},setWebView(){},startStory(id){started.push(id)}}
 const ajax={ajaxPost(url,params,cb){cb({resultCode:'success'})}}
 Object.assign(common,{onScreen716:()=>true,ready:{target:ready},linkList:{},tapBlock(){},addClass(){},responseSetStorage(){}})
 $('#commandDiv').on('nativeCallback.foreign',()=>{})
 return {listeners,jobs,$,cmd,ajax,started,fire:()=>animation.get('webkitAnimationEnd')()}
}
{
 const h=harness(),owner={el:{isConnected:true}}
 const login=part(home,'loginBonusStory:function(){',',reviewPopHandler:')
 const remove=part(home,'remove:function(b){$("#commandDiv")',',firstPopup:')
 const api=Function('a','l','e','f','$','setTimeout','window','var m;return {'+login+','+remove+'}')(
    common,h.ajax,h.cmd,owner,h.$,cb=>h.jobs.push(cb),{})
 api.loginBonusStory.call(owner)
 h.fire()
 h.jobs.shift()()
 assert.deepEqual(h.started,['a'])
 h.listeners.get('nativeCallback.login715')({},{mgPageEcho716:true})
 assert.deepEqual(h.started,['a'])
 h.listeners.get('nativeCallback.login715')({},{isSkipped:true})
 assert.deepEqual(h.started,['a','b'])
 api.remove(()=>{})
 assert(!h.listeners.has('nativeCallback.login715'))
 assert(h.listeners.has('nativeCallback.foreign'))
}
{
 const h=harness(),shown=[]
 const ui=Object.assign({},common,{eventFirstNavi(nav,id){shown.push(id)}})
 ui.ready.target.classList={contains:()=>false}
 const model={eventType:'TOWER',eventId:1036,parameterMap:{},viewParameterMap:{},startStoryId:'opening'}
 h.ajax.getPageJson=()=>({eventList:[model]})
 const _={findWhere:rows=>rows[0],each(){}}
 const api=Function('common','ajaxControl','cmd','_','$','setTimeout','window',
   'var towerVisit715=0,pageView;function _init(){};return {'+
   part(tower,'init:function(){var visit715=',',removeCommand:function(){')+','+
   part(tower,'remove:function(callback){++towerVisit715','}}});')+'}}')(
   ui,h.ajax,h.cmd,_,h.$,cb=>h.jobs.push(cb),{})
 api.init()
 h.fire()
 api.remove(()=>{})
 assert(!h.listeners.has('nativeCallback.tower715'))
 api.init()
 h.fire()
 h.jobs.shift()()
 assert.deepEqual(h.started,[])
 h.jobs.shift()()
 assert.deepEqual(h.started,['opening'])
 h.listeners.get('nativeCallback.tower715')({},{mgPageEcho716:true})
 assert.deepEqual(shown,[])
 h.listeners.get('nativeCallback.tower715')()
 assert.deepEqual(shown,[1036])
 assert(!h.listeners.has('nativeCallback.tower715'))
 assert(h.listeners.has('nativeCallback.foreign'))
}
console.log('V71.5 pending login, skip, tower re-entry and native callback ownership passed')
for(const name of ['EventTrainingTop','EventTrainingCharaSelect']){
 const src=read('event/training/'+name)
 new Function(src)
 for(const fn of ['startCommand','init']){
   const body=part(src,fn+':function(){','return;')+'return;'
   const check=Function('common','location',body.split('function(){')[1]+'return true')
   assert(!check({location:'MyPage'},{hash:'#/'+name}))
   assert(!check({location:name},{hash:'#/MyPage'}))
   assert(check({location:name},{hash:'#/'+name}))
 }
}
console.log('V71.5 stale training transitions passed')
