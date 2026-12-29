// node tools/test_cn_v30.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(process.argv[2]+'/'+p,'utf8')
const nav=read('js/_common/backboneCommon.js')
const back=nav.slice(nav.indexOf('a.backLinkHandler=function'),nav.indexOf('var J=!1;a.setGlobalView'))
function go(route,prior,flags={}){
 const location={hash:'#/'+route}
 const a={location:route.split('/')[0],historyArr:['MyPage',prior,route],
  doc:{getElementById:()=>null},scrollBarControl(){},tapBlock(){},...flags}
 vm.runInNewContext(back,{location,a,q:{each:(xs,fn)=>xs.forEach(fn)}})
 a.backLinkHandler()
 return location.href
}
for(const route of ['SubQuest','CharaQuest','EventQuest','MainQuest'])
 assert.equal(go(route,'MainQuest'),'#/MyPage')
assert.equal(go('QuestBattleSelect/310012','SubQuest'),'#/SubQuest')
assert.equal(go('SubQuest','MainQuest',{eventBackHandler:true}),undefined)
assert.equal(go('CharaQuest','MainQuest',{tutorialId:'TU100'}),undefined)

assert.equal(go('Scene0Top','QuestStoryOnly'),'#/MyPage')
assert.equal(go('Scene0StorySelect','Scene0Top'),'#/Scene0Top')

// Use the packaged router to build the same history as a sequence of tab taps.
const router=read('js/_common/router.js')
const start=router.indexOf('if("MyPage"===b)a.historyArr')
const stop=router.indexOf('"DeckFormation"!==a.location',start)
assert(start>=0&&stop>start)
function visit(routes){
 const a={historyArr:['MyPage']}
 const context={a,location:{},f:{each:(xs,fn)=>xs.forEach(fn)}}
 const push=vm.runInNewContext('(function(b){var c=true;'+router.slice(start,stop)+'})',context)
 for(const route of routes){
  context.location.hash='#/'+route
  push(route)
 }
 return a.historyArr
}
const top='CharaListTop'
const tabs=['CharaListCompose','CharaListComposeMagia','CharaListCustomize','CharaListEquip','CharaListComposeAttribute/3021']
function backFrom(routes,flags={}){
 return go(routes.at(-1),null,{historyArr:visit(routes),...flags})
}
assert.equal(backFrom([top,tabs[3],tabs[2],tabs[1]]),'#/CharaListTop')
for(const first of tabs)for(const second of tabs){
 assert.equal(backFrom([top,first,second]),'#/CharaListTop')
}
assert.equal(backFrom([top+'/card42',tabs[2],tabs[1]]),'#/CharaListTop/card42')
assert.equal(backFrom([top,tabs[2],tabs[1],tabs[2]]),'#/CharaListTop')
assert.equal(backFrom([top,tabs[2],'ItemList',tabs[1]]),'#/ItemList')
assert.equal(backFrom(['ShopTop',tabs[1]]),'#/ShopTop')
assert.equal(backFrom([top,tabs[2],tabs[1]],{eventBackHandler:true}),undefined)
assert.equal(backFrom([top,tabs[2],tabs[1]],{tutorialId:'TU100'}),undefined)
assert.equal(backFrom([top]),'#/MyPage')
console.log('Character training tabs, parent ID and unrelated routes passed')
assert.equal(backFrom(['ShopTop',tabs[0],tabs[2],tabs[3]]),'#/ShopTop')
assert.deepEqual(visit(['MainQuest','SubQuest','EventQuest','CharaQuest']),['MyPage','CharaQuest'])
assert.equal(backFrom(['MainQuest','SubQuest','QuestBattleSelect/310012']),'#/SubQuest')
assert.equal(backFrom([top+'/card42',tabs[1],'ItemList',tabs[3],tabs[0]]),'#/ItemList')
