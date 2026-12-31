// node tools/test_cn_result_motion62.cjs <staged www/magica>
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const {fixture,tap}=require('./test_cn_arena_ui59.cjs')
const root=process.argv[2],read=name=>fs.readFileSync(root+'/'+name,'utf8')
const source=fs.readFileSync(__dirname+'/result_motion62.js','utf8')
assert(read('js/libs/jquery-3.7.1.min.js').includes(source))
const microtasks=()=>new Promise(resolve=>setImmediate(resolve))
const ctx=vm.createContext({location:{hash:'#/ArenaResult'},getComputedStyle:e=>e.style})
ctx.window=ctx
vm.runInContext(source,ctx)
function animation(el,name){
  let resolve,reject
  const finished=new Promise((yes,no)=>{resolve=yes;reject=no})
  const motion={animationName:name,effect:{target:el},playState:'running',finished}
  el.motions=[motion]
  return {
    finish(){motion.playState='finished';resolve()},
    cancel(){motion.playState='idle';reject(new Error('cancelled'))}
  }
}
function event(el,k,animationName,target=el){
  el[k]?.({target,animationName,type:k})
}
function node(id){
  return {id,isConnected:true,style:{},motions:[],
    addEventListener(k,fn){this[k]=fn},removeEventListener(k,fn){if(this[k]===fn)delete this[k]},
    getAnimations(){return this.motions}}
}
async function signals(){
  const watch=ctx.__mgMotion62
  let n=0
  const hit=()=>n++,el=node('ready')
  const fade=animation(el,'readyFadeIn')
  watch(el,'readyFadeIn',hit)
  await microtasks()
  event(el,'animationend','readyFadeOut')
  event(el,'animationend','readyFadeIn',node('child'))
  assert.equal(n,0)
  // Drop every DOM completion notification. WebKit's finished promise is sufficient.
  fade.finish();await microtasks()
  event(el,'webkitAnimationEnd','readyFadeIn')
  assert.equal(n,1)
  watch(el,'readyFadeIn',hit);await microtasks()
  assert.equal(n,2,'already finished with fill-mode:both')
  const first=animation(el,'readyFadeIn')
  watch(el,'readyFadeIn',hit)
  await microtasks()
  first.cancel()
  const next=animation(el,'readyFadeIn')
  await microtasks()
  assert.equal(n,2)
  next.finish();await microtasks()
  assert.equal(n,3)
  const third=animation(el,'readyFadeIn')
  watch(el,'readyFadeIn',hit);await microtasks();third.cancel();await microtasks()
  assert.equal(n,4)
  const late=animation(el,'readyFadeIn')
  const stop=watch(el,'readyFadeIn',hit)
  await microtasks();stop();late.finish();await microtasks()
  assert.equal(n,4)
  watch(null,'open',hit);await microtasks()
  assert.equal(n,5)
  delete el.getAnimations
  el.style={webkitAnimationName:'open',webkitAnimationDuration:'0.2s'}
  for(const k of ['webkitAnimationEnd','animationend','animationcancel']){
    const old=n
    watch(el,['open','rare'],hit);await microtasks()
    assert.equal(n,old)
    event(el,k,'open',node('child'));event(el,k,'other')
    assert.equal(n,old)
    event(el,k,'open');event(el,k,'open')
    assert.equal(n,old+1)
  }
  el.style.display='none';watch(el,'open',hit);await microtasks()
  assert.equal(n,9)
  const page=node('baseContainer'),box=node('rewardArea')
  let wake,hidden=true
  ctx.MutationObserver=class{
    constructor(callback){wake=callback}
    observe(el){assert.equal(el,page)}
    disconnect(){wake=null}
  }
  box.closest=()=>hidden?{closest:()=>page}:null
  watch(box,'reward',hit);await microtasks()
  assert.equal(n,9)
  const reveal=animation(box,'reward')
  hidden=false;wake();await microtasks()
  assert.equal(n,9)
  reveal.finish();await microtasks()
  assert.equal(n,10)
  hidden=true
  const cancel=watch(box,'reward',hit);await microtasks();cancel()
  assert.equal(wake,null)
  delete ctx.MutationObserver
}
async function ready(){
  // Run the staged Backbone methods rather than calling either fade handler manually.
  const common=read('js/_common/backboneCommon.js')
  const slice=common.slice(common.indexOf('a.ready={};'),common.indexOf('a.tapBlock=\nfunction'))
  assert(slice.includes('__mgReady62')&&slice.includes('a.ready.show='))
  const nodes={ready:node('ready'),baseContainer:node('baseContainer'),mainContent:node('mainContent')}
  const classes=n=>n.classList={contains:k=>n.className===k}
  for(const n of Object.values(nodes))classes(n)
  let taps=[],refresh=0,after=0
  const a=ctx.a={pageObj:{},doc:{getElementById:id=>nodes[id]},tapBlock:b=>taps.push(b),
    addClass(el,k){el.className=k},removeClass(el){el.className=''},scrollRefresh(){refresh++}}
  const work=[]
  ctx.l=el=>({hasClass:k=>el.classList.contains(k)})
  ctx.setTimeout=run=>work.push(run)
  vm.runInContext(slice,ctx)
  a.ready.show();nodes.ready.className='preNativeFadeIn'
  const content=animation(nodes.mainContent,'readyFadeIn'),out=animation(nodes.ready,'readyFadeOut')
  a.ready.hide({afterContent62:()=>after++})
  work.splice(0).forEach(fn=>fn());await microtasks()
  assert.deepEqual(taps,[true])
  out.finish();content.finish();await microtasks()
  assert.equal(nodes.ready.className,'');assert.deepEqual(taps,[true,false])
  assert.equal(refresh,1);assert.equal(after,1)
  a.ready.show();a.ready.hide();a.ready.show()
  work.splice(0).forEach(fn=>fn());await microtasks()
  assert.equal(nodes.baseContainer.className,'fadeout')
  assert.deepEqual(taps,[true,false,true,true])
  a.ready.hide();work.splice(0).forEach(fn=>fn());await microtasks()
  assert.equal(taps.at(-1),false)
  nodes.ready.ownerDocument=a.doc
  ctx.__mgMotion62(nodes.ready,'readyFadeIn',()=>{})
  await microtasks()
  ctx.location.hash='#/ArenaFreeRank'
  a.ready.show();nodes.ready.className='preNativeFadeIn'
  a.ready.hide();work.splice(0).forEach(fn=>fn());await microtasks()
  assert.equal(taps.at(-1),false)
  assert.equal(nodes.ready.className,'')
  ctx.location.hash='#/ArenaResult'
}
function start(promote=false,hidden=false){
  const test=fixture(),{page,ctx,app,views,q,r,location}=test
  const old={currentFreeRankClassType:'FREE_RANK_1',currentFreeRankClass:{requiredPoint:100,nextClass:'FREE_RANK_2'},freeRankArenaPoint:4}
  const current=promote?{currentFreeRankClassType:'FREE_RANK_2',freeRankArenaPoint:105,
    currentFreeRankClass:{requiredPoint:200,storyId:'400002-1',className:'第二层',storyTitle:'test'}}:
    {...old,freeRankArenaPoint:7}
  const model={oldArenaBattle:old,userArenaBattle:current,playerList:[{hp:100,hpRemain:40}],
    userArenaBattleResultList:[{...r,arenaBattleStatus:'WIN',completedAt:'2026/12/31 12:00:00',point:3,numberOfConsecutiveWins:1}],
    userQuestBattleResultList:[{...q,questBattleStatus:'SUCCESSFUL',turns:3,skillNum:0,connectNum:0}]}
  location.hash='#/ArenaResult'
  ctx.__mgEventResult50=a=>{a.questNativeResponse=model}
  const el=id=>app.doc.getElementById(id)
  const classes=new Map(),trace=[],hits=new Set()
  app.addClass=(e,key)=>{
    if(!classes.has(e.id))classes.set(e.id,new Set())
    classes.get(e.id).add(key)
  }
  app.removeClass=(e,key)=>classes.get(e.id)?.delete(key)
  app.doc.addEventListener=(event,fn)=>hits.add(fn)
  app.doc.removeEventListener=(event,fn)=>hits.delete(fn)
  ctx.__mgStory18=(_,id,count)=>trace.push([id,count])
  ctx.getComputedStyle=()=>({opacity:hidden?'0':'1'})
  app.ready.content={classList:{contains:()=>hidden}}
  const title=animation(el('resultTitle'),'simpleFadeIn'),points=animation(el('pointsWrap'),'simpleFadeIn')
  page.fetch();page.init()
  return {...test,title,points,el,view:views.last,classes,trace,hits}
}
async function live(){
  for(const promotion of [false,true])for(const skip of [false,true]){
    const {el,view,location,commands,app,title,points,classes,trace,hits}=start(promotion)
    await microtasks()
    assert(view.tapFlag,'accept taps without waiting for the title')
    assert(classes.get('touchScreen').has('cover62'))
    for(const hit of hits)hit({target:{closest:()=>el('tapBlock')}})
    assert.deepEqual(trace[0],['271_arenaTouch62',2])
    if(!skip){title.finish();await microtasks()}
    const taps=view.events(),screen=el('touchScreen')
    function touch(end){
      const point={identifier:1,clientX:0,clientY:0}
      taps['touchstart #touchScreen'].call(view,{originalEvent:{touches:[point]}})
      view.toggles({...tap,currentTarget:screen,originalEvent:{type:'touchend',touches:[],
        changedTouches:[{...point,clientX:end}]}})
    }
    touch(19);assert.equal(view.tapStep,'first')
    app.isScrolled=()=>true // stale scroll flag from the opponent popup
    if(skip){
      touch(1);assert.equal(view.tapStep,'second')
      for(const id of ['mainWrap','resultMirror','resultDate','replayBtn','resultTitle','enemyBtn'])
        assert(classes.get(id).has('skipAnim'))
      title.finish();points.cancel()
    }else points.finish()
    await microtasks()
    assert.equal(view.tapStep,'second')
    assert(!classes.get('touchScreen').has('cover62'))
    const bar=el('requireGuageInner'),progress=animation(bar,promotion?'arenaRank62':'arenaPoint62')
    const readyEl=app.ready.target
    const fade=animation(readyEl,'readyFadeIn')
    const rank=promotion?animation(el('nextMirrorAfter'),'nextMirrorAfterFadeIn'):null
    view.saving60=true;touch(0);assert(!view.guageUpFlag)
    view.saving60=false;touch(0)
    assert(view.guageUpFlag)
    await microtasks()
    assert.equal(location.hash,'#/ArenaResult')
    assert(classes.get('touchScreen').has('cover62'))
    assert(!classes.get('touchScreen').has('nodisp'))
    if(skip){
      app.g_popup_instance={};touch(0);assert(view.gauge62)
      app.g_popup_instance=null;touch(22);assert(view.gauge62)
      touch(0);assert.equal(view.gauge62,null)
      assert.equal(bar.style.width,promotion?'100%':'7%')
      assert.equal(el('leftCount').textContent,promotion?0:93)
    }
    progress.finish();await microtasks()
    if(promotion){
      assert(!view.tapFlag)
      if(skip){
        touch(0)
        assert(classes.get('rankupWrap').has('skipAnim'))
        assert(!view.leaving59,'reward needs its own confirmation')
        assert.equal(view.fastForward62,null)
      }
      rank.finish();await microtasks();assert(view.tapFlag)
      touch(0);await microtasks()
    }
    assert(view.leaving59)
    for(let i=0;i<5;i++)touch(1)
    assert(!commands.includes('game:272'))
    // No timer and no manual WebKit event injection. The real end signal
    // must be enough even when standard and prefixed events arrive late.
    fade.finish();await microtasks()
    event(readyEl,'animationend','readyFadeIn');event(readyEl,'webkitAnimationEnd','readyFadeIn')
    assert.equal(commands.filter(c=>c==='game:272').length,1)
    assert.equal(location.hash,promotion?'#/ArenaTop':'#/ArenaFreeRank')
    assert.equal(trace.filter(([id])=>id==='271_arenaSkip62').length,skip?1+Number(promotion):0)
    view.dispose62();assert.equal(hits.size,0)
  }
  // Starting during the global fade must not depend on afterContent62.
  const dropped=start(true,true)
  await microtasks()
  dropped.points.cancel();await microtasks()
  assert.equal(dropped.view.tapStep,'second')
  assert(dropped.classes.get('mainWrap').has('skipAnim'))
  dropped.view.toggles(tap);await microtasks()
  assert(dropped.classes.get('rankupWrap').has('skipAnim'))
  assert(!dropped.commands.includes('game:272'))
  dropped.view.dispose62()
  const f=start(),fade=animation(f.app.ready.target,'readyFadeIn')
  f.view.storyCheck('#/ArenaFreeRank');await microtasks()
  f.page.remove(()=>{})
  fade.finish();await microtasks()
  assert(!f.commands.includes('game:272'))
}
;(async()=>{
  await signals();await ready();await live()
  console.log('V62 result transitions, no animation, cancellation, missing DOM event, rank, taps, stale page and single 272 passed')
})().catch(e=>{console.error(e.stack);process.exitCode=1})
