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
