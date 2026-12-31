// node tools/test_cn_result_pages62.cjs <staged www/magica>
// Exercise the actual result modules and animation observer. Model the DOM,
// CSS Animation.finished and the native calls without sleeping.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=p=>fs.readFileSync(process.argv[2]+'/js/'+p+'.js','utf8')
const motion=fs.readFileSync(__dirname+'/result_motion62.js','utf8')
const underscore=read('libs/underscore-min')
const tick=()=>new Promise(resolve=>setImmediate(resolve))
const noop=()=>{}
function fixture(){
  const nodes=new Map(),classes=[],views=[],timers=[],calls=[],absent=new Set(),handlers=new Map()
  function element(id){
    if(!nodes.has(id)){
      const names=new Set()
      const el=Object.assign(new EventTarget(),{
        id,isConnected:true,dataset:{},animations:[],classList:{add:x=>names.add(x),
          remove:x=>names.delete(x),contains:x=>names.has(x)},
        querySelector:x=>absent.has(x)?null:element(x.replace(/^[#.]/,'')),
        querySelectorAll:x=>[element(x)],appendChild:noop,
        getElementsByTagName:()=>[],getElementsByClassName:x=>[element(x)],
        getAnimations:()=>el.animations,
        event(type,animationName){el.dispatchEvent(Object.assign(new Event(type),{animationName}))},
        begin(animationName){
          let resolve,reject
          const finished=new Promise((ok,bad)=>{resolve=ok;reject=bad})
          el.animations=[{animationName,playState:'running',finished}]
          return (cancel=false)=>{el.animations=[];if(cancel)reject();else resolve()}
        }
      })
      nodes.set(id,el)
    }
    return nodes.get(id)
  }
  const document={getElementById:element,getElementsByClassName:x=>[element(x)],
    createDocumentFragment:()=>element('fragment')}
  const location={hash:'#/QuestResult',set href(hash){calls.push(hash);this.hash=hash}}
  const page={gameUser:{}}
  const app={cgti:'touchend',ready:{target:element('ready'),hide:noop},pageObj:{},doc:document,
    addClass:(el,x)=>el.classList.add(x),removeClass:(el,x)=>el.classList.remove(x),
    storage:{userSectionList:{findWhere:()=>({toJSON:()=>({section:{questType:'MAIN'}}),get:()=>true})},
      userQuestAdventureList:{toJSON:()=>[]},userDeckList:{toJSON:()=>[]}},
    linkList:{userQuestAdventureRegist:'register'},historyArr:[],getRewardImgModel:()=>({}),
    itemSet:()=>({itemCode:'ITEM_TEST_1'}),isScrolled:()=>false,content:{append:noop},
    getNativeObj:noop,setStyle:noop,setGlobalView:noop,responseSetStorage:noop,
    tapBlock:b=>calls.push('block '+b)}
  const cmd={startSe:noop,startBgm:noop,changeBg:noop,getBaseData:noop,
    endQuest:()=>calls.push(272),startStory:x=>calls.push('story '+x),setWebView:noop}
  const ajax={pageModelGet:noop,getPageJson:()=>page,ajaxPost:(url,data,cb)=>{
    calls.push(url+' '+data.adventureId);cb({resultCode:'success'})}}
  function Model(data){this.attributes=data;this.get=k=>data[k];this.toJSON=()=>data}
  const backbone={Model:{extend:()=>Model},View:{extend(proto){
    function View(o={}){mount(this,o);views.push(this);this.initialize(o)}
    View.prototype=proto;classes.push(proto);return View
  }}}
  function mount(view,options={}){
    view.el=element('view'+nodes.size)
    view.$el={html:noop,0:view.el}
    view.model=options.model
    view.trigger=view.listenTo=view.off=noop
    view.remove=()=>{view.el.isConnected=false}
    return view
  }
  function Part(){mount(this);this.render=()=>this;this.removeView=this.remove}
  const schedule=(fn,ms,repeat)=>{const job={fn,ms,repeat};timers.push(job);return job}
  const clear=job=>{if(job)job.stop=true}
  const ctx=vm.createContext({location,document,console,localStorage:{getItem:()=>null},
    setTimeout:(fn,ms)=>schedule(fn,ms,false),setInterval:(fn,ms)=>schedule(fn,ms,true),
    clearTimeout:clear,clearInterval:clear,
    $:()=>({append:noop,text:()=>'',on:(k,fn)=>handlers.set(k,fn),off:()=>handlers.clear()})})
  ctx.window=ctx;ctx.self=ctx
  vm.runInContext(motion,ctx)
  vm.runInContext(underscore,ctx)
  function load(name){
    let result
    const deps={backbone,backboneCommon:app,command:cmd,ajaxControl:ajax,underscore:ctx._}
    ctx.define=(names,factory)=>{result=factory(...names.map(dep=>deps[dep]||
      (dep.startsWith('text!')?'':dep.endsWith('/Utility')?{getIsScene0Info:()=>({}),getQuestResultDP:()=>({getDP:3,afterDP:6})}:Part)))}
    vm.runInContext(read(name),ctx,{filename:name})
    return result
  }
  function runTimers(){
    let i=0
    while(timers.length){
      assert(++i<200,'unexpected repeating timer')
      const job=timers.shift()
      if(!job.stop){job.fn();if(job.repeat&&!job.stop)timers.push(job)}
    }
  }
  const open=fn=>mount(Object.create(classes.find(fn)))
  return {load,element,calls,views,app,page,location,open,runTimers,absent,handlers}
}
function quest(){
  const f=fixture()
  f.load('view/quest/QuestResultView')
  const view=f.open(p=>p.storyCheck)
  Object.assign(view,{missionRewardHandler:noop,userRankHandler:noop,userUnitHandler:noop,
    countUp:noop,stepObserver:noop,userQuestResult:{riche:5},
    model:{userQuestBattleResultList:[{questBattle:{sectionId:10}}]},userQuestBattle:{},nextPage:'#/QuestBattleSelect'})
  view.createView()
  return {...f,view}
}
const tap={preventDefault:noop}
async function ordinary(){
  for(const kind of ['no items','no chest','witch','auto','chest','cancelled','stale']){
    const {view,element,absent,location,calls}=quest()
    const action=element('tapAction'),mask='itemResult .maskWrap'
    const isBox=['chest','cancelled','stale'].includes(kind)
    if(!isBox)absent.add('#'+mask)
    if(kind!=='no items')element('getItemList').getElementsByTagName=()=>[{}]
    const finish=isBox&&element(mask).begin('SSRItemBoxOpen')
    if(kind==='witch')view.isEventWitchGaugeBattle=true
    if(kind==='auto'){view.canRetry=view.model.questLoop=true;view.autoQuest=()=>calls.push('auto')}
    view.itemFunc();view.itemFunc();await tick()
    if(isBox){
      assert(!view.okFlg)
      if(kind==='stale')location.hash='#/MyPage'
      finish(kind==='cancelled')
      await tick()
      element(mask).event('animationend','SSRItemBoxOpen')
    }
    if(kind==='stale'){assert(!view.okFlg);continue}
    assert(view.okFlg,kind)
    if(kind==='auto')assert.deepEqual(calls,['auto'])
    else assert.equal(action.dataset.nowFunc,kind==='witch'?'EventGaugeUp':'nextPageBtn')
  }
  for(const mode of ['animated','none','story','retired','retry','historical']){
    const {view,element,app,calls,runTimers,handlers}=quest()
    const intro=mode==='story'?'100101-1':null,target='#/QuestBattleSelect'
    const finish=mode!=='none'&&element('ready').begin('readyFadeIn')
    view.canRetry=true
    if(mode==='historical')app.storage.userSectionList.findWhere=()=>null
    if(mode==='retry'){
      view.questRetry(tap);view.questRetry(tap)
      assert.deepEqual(calls,[272,'#/SupportSelect'])
    }
    view.storyCheck(intro,[],target);view.storyCheck(intro,[],target);view.questRetry(tap)
    await tick()
    if(mode==='retry')continue
    if(finish){
      assert.deepEqual(calls,[])
      if(mode==='retired')app.pageObj={}
      finish();await tick()
      element('ready').event('webkitAnimationEnd','readyFadeIn')
    }
    runTimers()
    if(mode==='story'){
      assert.deepEqual(calls,[272,'register 100101-1','story 100101-1'])
      handlers.get('nativeCallback')({},{})
    }
    if(mode==='retired')assert.deepEqual(calls,[])
    else {assert.equal(calls.filter(x=>x===272).length,1);assert.equal(calls.at(-1),target)}
  }
}
function press(view,dx){
  const events=view.events(),point={identifier:1,clientX:1,clientY:1}
  const send=type=>events[type+' #touchScreen'].call(view,{...tap,
    originalEvent:{type,touches:type==='touchend'?[]:[point],changedTouches:[point]}})
  send('touchstart');point.clientX+=dx;send('touchmove');send('touchend')
}
async function groupAndMuseum(){
  const f=fixture()
  f.load('regularEvent/groupBattle/view/ResultPageView')
  const view=f.open(x=>x.playResult)
  for(const id of ['touch_screen','touchScreen'])f.element(id).classList.add('hide')
  const finish=f.element('touchScreenStart').begin('regularEventResultFrame02')
  view.playResult();await tick()
  assert(f.element('touchScreen').classList.contains('hide'))
  finish();await tick()
  assert(!f.element('touchScreen').classList.contains('hide'))
  view.gbCommon={changeScene:x=>f.calls.push(x)}
  f.app.isScrolled=()=>true
  press(view,20);assert.deepEqual(f.calls,[])
  press(view,1);press(view,1);assert.deepEqual(f.calls,['PAGE_BOSS'])
  f.load('regularEvent/accomplish/RegularEventAccomplishTop')
  const clear=f.open(x=>x.id==='clearAnimeWrap')
  clear.options='debug';clear.render=()=>clear
  clear.createDom();await tick()
  assert(f.element('rollLightArea').classList.contains('touchOK'));assert(clear.el.isConnected)
  clear.finish();assert(!clear.el.isConnected)
}
async function extermination(index,clearCount,conquered,mini){
  const f=fixture(),page=f.load('regularEvent/extermination/RegularEventExterminationBattleSelect')
  const quest=100+index
  const rows=Array.from({length:5},(_,i)=>({questBattleId:101+i,clearCount,
    questBattle:{sectionIndex:i+1,sectionId:10,firstClearRewardCodes:'ITEM_TEST_1'}}))
  f.app.storage.userQuestBattleList={toJSON:()=>rows}
  const diff={difficultyId:1,sectionId:10,clearRewardCodes:'ITEM_TEST_1'}
  const status={difficultyId:1,['battle'+index+'Status']:conquered?'CONQUERED':'CANPLAY'}
  Object.assign(f.page,{userQuestBattleList:rows,userSectionList:[{sectionId:10}],
    regularEventList:[{regularEventType:'EXTERMINATION',regularEventExtermination:{difficultyList:[diff]}}],
    userRegularEventExterminationDifficulty:status})
  const selector='.stageWrap.start.CONQUERED .clearChara'
  if(!mini)f.absent.add(selector)
  const finish=mini&&f.element(selector.slice(1)).begin('charaIn')
  page.fetch(quest);page.init();await tick()
  const stage=f.element('RegularEventExterminationBattleSelect')
  if(mini){
    assert(stage.classList.contains('dontTap'))
    finish();await tick()
    f.element(selector.slice(1)).event('webkitAnimationEnd','charaIn')
  }
  assert(!stage.classList.contains('dontTap'))
  const clear=f.views.filter(v=>v.stageClearFinal)
  assert.equal(clear.length,Number(conquered&&clearCount===1))
  if(clear.length){
    assert(f.element('ClearAnimation').classList.contains('final'))
    assert(!f.calls.some(c=>String(c).startsWith('#/')))
    clear[0].finish();clear[0].finish();await tick()
  }
  assert.equal(f.calls.filter(x=>x===272).length,1)
  assert.equal(f.calls.filter(x=>String(x).startsWith('#/')).length,Number(index===5&&conquered))
  if(index===5&&conquered)assert.equal(f.calls.at(-1),'#/RegularEventExterminationTop'+(clearCount===1?'/105':''))
}
async function allClear(){
  const f=fixture()
  f.load('regularEvent/extermination/RegularEventExterminationTop')
  const intro=f.open(v=>v.id==='allClearCutinContainer')
  intro.render=()=>intro
  const finish=f.element('bg_white.animationEnd').begin('exterminationTopAllClearCutinCurtain')
  intro.createDom();await tick()
  assert(!f.views.length)
  finish();await tick()
  f.element('bg_white.animationEnd').event('animationend','exterminationTopAllClearCutinCurtain')
  const changes=f.views.filter(v=>v.id==='changeAllClearCutinContainer')
  assert.equal(changes.length,1)
  assert(f.element('changeAllClearInfo').classList.contains('show'))
  assert(f.element('changeAllClearTouchScreen').classList.contains('show'))
  assert(!changes[0].tapBlock)
  assert(changes[0].el.isConnected)
  changes[0].tap(tap);changes[0].tap(tap);await tick()
  assert(!changes[0].el.isConnected)
}
async function bosses(){
  for(const [dir,dest] of [['event/EventWalpurgis','EventWalpurgisRaidTop'],
                         ['quest/puellaHistoria/lastBattle','EventPuellaRaidTop']]){
    for(const kind of ['Main','Sub']){
      const f=fixture(),page=f.load(dir+'/QuestResult'+kind+'Boss')
      f.app.questNativeResponse={totalDamage:1957,userQuestBattleResultList:[{}]}
      const digits=Array.from({length:4},()=>({dataset:{num:'0'}}))
      f.element('count').getElementsByClassName=()=>digits
      page.init();await tick();f.runTimers()
      assert(f.element('touchScreen').classList.contains('on'),dir+' '+kind)
      if(kind==='Main')assert.equal(digits.map(x=>x.dataset.num).join(''),'1957')
      const view=f.views.find(x=>x.movePage)
      press(view,17);assert.deepEqual(f.calls,[])
      press(view,0);press(view,0);assert.deepEqual(f.calls,['#/'+dest])
    }
  }
}
;(async()=>{
  await ordinary();await bosses();await groupAndMuseum()
  await extermination(1,1,true,false);await extermination(1,1,true,true)
  await extermination(1,0,false,false);await extermination(1,2,false,false)
  await extermination(5,1,true,false);await extermination(5,2,true,false)
  await allClear()
  console.log('V62 quest, story, retry, group, museum, extermination and 1198/1217 result steps passed')
})()
