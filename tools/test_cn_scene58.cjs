// node tools/test_cn_scene58.cjs <staged www/magica>
const fs=require('node:fs'), assert=require('node:assert/strict')
const vm=require('node:vm')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
const engine=read('engine.js')
const {r,decode}=eval(engine.slice(0,engine.indexOf('async function run(){'))+'return {r:require,decode}})()')
const catalog=decode(new Uint8Array(fs.readFileSync(process.argv[2]+'/master.bin')).buffer)
const tables=catalog.scene0Pages.tables
function data(completed){
  const state={gameUser:{userId:'local'},userSectionList:[],userChapterList:[],userQuestBattleList:[]}
  for(let i=1;i<=Math.min(18,completed+1);i++)state.userSectionList.push({
    userId:'local',sectionId:104200+i,canPlay:true,cleared:i<=completed})
  const body=r('./scene0-pages').project(state,catalog)
  for(const row of body.userQuestBattleList)
    row.cleared=row.questBattle.sectionId<=104200+completed
  body.userItemList=[{itemId:'SCENEZERO_PLAY_TICKET',quantity:20}]
  return body
}
// Mount the shipped AMD views with their original models and templates.
// Substitute only the DOM, navigation, popup and native audio objects.
let body,popup,scrolls=0,removed=0
const initialDays=[],buttons=[],templates={},labels=[],base='js/quest/scene0/'
const app={cgti:'click',content:{append(){}},displayWidth:1024,ua:{},ready:{hide(){}},setStyle(){},
  setGlobalView(){},inputOverwriteApInfo(){},scrollSet(){scrolls++},addStyle(){},isScrolled:()=>false,
  PopupClass:class{constructor(o){popup=o}remove(){popup=null}}}
function $(key){
  return {append(){},removeClass(){},addClass(){},text:()=>templates[key],
    length:buttons.length,html(html){
      for(const m of html.matchAll(/id="(tempListSec|tempBtn)">([\s\S]+?)<\/script>/g))templates['#'+m[1]]=m[2]
      if(key.className==='scene0QuestListSecWrap')initialDays.push(key)
      if(key.className==='storyBtn')buttons.push(key)
      if(key.className==='listWrapSec')labels.push(html)
    }}
}
const ctx=vm.createContext({$,location:{},isBrowser:false,
  localStorage:{setItem(k,v){this[k]=String(v)},getItem(k){return this[k]}}})
ctx.window=ctx.self=ctx
vm.runInContext(read('js/libs/underscore-min.js'),ctx)
const modules={underscore:ctx._,backboneCommon:app,QuestUtil:{},ajaxControl:{getPageJson:()=>body},
  command:{startBgm(){},changeBg(){},startSe(){}},backbone:{View:{extend(proto){
    class View{
      constructor(opt){this.el=this;this.$el=$(this);this.initialize(opt)}
      off(){} remove(){if(this.className==='storyBtn')removed++}
    }
    Object.assign(View.prototype,proto)
    return View
  }}}}
for(const name of ['Utility','Model','parts/BtnListAfterFilm1','parts/UseItemView',
  'parts/RecollectionBtnAfterFilm1','parts/QuestListView','StorySelectAfterFilm1','StorySelectBeforeFilm1']){
  ctx.define=(deps,factory)=>modules[base+name]=factory(...deps.map(key=>{
    if(key.startsWith('text!'))return read(key.slice(5))
    assert(key in modules,key)
    return modules[key]
  }))
  vm.runInContext(read(base+name+'.js'),ctx)
}
let view
function render(data){
  const previous=buttons.length
  removed=0
  view?.remove(()=>{})
  assert.equal(removed,previous)
  buttons.length=labels.length=0
  app.questStoryOnlyModel=null
  body=data
  const url=modules[base+'Model'].getTopModel({pageJson:body}).StorySelectUrl
  view=modules[base+url.slice(8)]
  ctx.location.href=url
  view.init()
  return url
}
function tap(button){button.events().click.call(button,{preventDefault(){}})}
assert.equal(render(data(0)),'#/Scene0StorySelectBeforeFilm1')
assert.equal(initialDays.length,1)
tap(initialDays[0])
popup.decideBtnEvent()
assert.equal(app.questStoryOnlyModel.questBattleModel.questBattleId,10420101)
assert.equal(app.questStoryOnlyModel.questBattleModel.sceneZeroStoryIds.split(',').length,6)
assert.equal(render(data(1)),'#/Scene0StorySelectAfterFilm1')
assert.equal(buttons.length,13)
tap(buttons[0])
assert.equal(popup.title,'回放剧情')
assert.equal(app.questStoryOnlyModel,null)
popup.decideBtnEvent()
assert.equal(app.questStoryOnlyModel.questBattleModel.questBattleId,10420201)
assert.equal(ctx.location.href,'#/QuestStoryOnly')
render(data(18))
assert.equal(buttons.length,135)
assert.equal(labels.length,18)
assert(labels.some(t=>t.includes('Film 0<')))
for(const button of buttons){
  const day=button.viewModel
  tap(button)
  assert.equal(ctx.localStorage.scene0LastFilmId,String(day.filmInfoWeb.id))
  const quest=app.questStoryOnlyModel.questBattleModel
  assert.equal(quest.sectionId,day.sectionInfo.sectionId)
  assert.equal(quest.sceneZeroStoryIds,tables.questBattle[day.questInfo.questBattleId].sceneZeroStoryIds)
  assert.equal(popup,null)
}
const low=data(1)
low.userItemList[0].quantity=0
render(low)
assert.equal(buttons.length,13)
tap(buttons[0])
assert.equal(popup.title,'道具不足')
assert.equal(app.questStoryOnlyModel,null)
assert.equal(ctx.isBrowser,false)
const full=r('./profiles').createInitial(catalog,'full',Date.now())
const projected=r('./scene0-pages').project(full.state,catalog)
projected.userItemList=full.state.userItemList
assert.equal(render(projected),'#/Scene0StorySelectAfterFilm1')
assert.equal(buttons[0].viewModel.questInfo.questBattleId,10420101)
assert.equal(scrolls,5)
console.log('Scene 0: full slot, first DAY, 13 / 135 DAYs, replay, ticket popup, low balance, remount OK')
