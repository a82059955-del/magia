// node tools/test_cn_patrol29.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(process.argv[2]+'/js/'+p+'.js','utf8')
const buttons=read('view/gacha/GachaBtnView')
assert(buttons.includes('g.hideMiniChara();b.toastStop=!0'))
assert(buttons.includes('g.changeBg("web_black.jpg");g.stopNormalGachaMemoria();g.hideMiniChara()'))
const motion=fs.readFileSync(__dirname+'/result_motion62.js','utf8')
const flush=()=>new Promise(resolve=>setImmediate(resolve))
function setup(rows,end=false,bulk=false){
 const tasks=[],redirects=[],shown=[],seen=[],rewards=[]
 const route=bulk?'PatrolLumpResult':'PatrolResult'
 const loc={hash:'#/'+route,set href(v){redirects.push(v)},replace(v){redirects.push(v)}}
 const noop=()=>{},jq=()=>({on:noop,off:noop})
 const nodes={}
 for(const [id,name] of [['curtainWrapL','patrolResult_curtain'],['textBg2','patrolResult_textBg2_2']]){
  let finish
  const anim={animationName:name,playState:'running',finished:new Promise(resolve=>finish=resolve)}
  nodes[id]={id,getAnimations:()=>[anim],finish(){anim.playState='finished';finish()}}
 }
 const app={location:route,ready:{hide:noop},content:{append:noop},setStyle:noop,
  doc:{getElementById:id=>({id})},addClass:(el,name)=>seen.push([el.id,name]),
  [end?'patrolEndResponse':'patrolStartResponse']:rows&&{userPatrolResultList:rows,
   userPatrolList:rows.map((r,i)=>({patrolAreaId:r.patrolAreaId,patrolArea:{areaKey:i+1}}))}}
 let page,view
 const bb={Model:{extend:noop},View:{extend:spec=>function(){
  if(!spec.animationTrigger){rewards.push(true);this.removeView=noop;return}
  Object.assign(this,spec,{listenTo:noop,remove:()=>this.el.isConnected=false,off:noop,$el:{html:noop},
    el:{isConnected:true,querySelector:k=>nodes[k.slice(1)]}})
  view=this;this.initialize()
 }}}
 const native={showMultiMiniChara:v=>shown.push(JSON.parse(JSON.stringify(v))),hideMultiMiniChara:noop,setWebView:noop}
 const ctx=vm.createContext({location:loc,$:jq,__MAGIA_OFFLINE_DOCUMENT__:true,
  setTimeout(fn,delay){const t={fn,delay};tasks.push(t);return t},
  clearTimeout(t){if(t)t.cancelled=true},
  define(deps,f){page=f({template:()=>noop,each:(v,fn)=>v.forEach(fn),sortBy:v=>v},bb,app,{},'','','',{},native)}})
 ctx.window=ctx
 vm.runInContext(motion,ctx)
 vm.runInContext(read('patrol/'+route),ctx)
 page.init()
 return {page,view,tasks,redirects,nodes,seen,shown,rewards,loc}
}
const rows=[{patrolAreaId:1,charaId1:1001,charaId3:1003},{patrolAreaId:2,charaId1:2001}]
async function checkCutin(){
 for(const [end,bulk] of [[false,false],[true,false],[true,true]]){
  for(const empty of [null,[]])assert.deepEqual(setup(empty,end,bulk).redirects,['#/PatrolTop'])
  const f=setup(rows,end,bulk)
  await flush()
  assert.equal(f.tasks.length,0,'No forced navigation before the curtain finishes')
  assert.deepEqual(f.shown[0].map(r=>[r.index,r.id,r.animeList[0]]),
    [[1,'100100',end?'stance':'wait'],[3,'100300',end?'stance':'wait']])
  f.nodes.curtainWrapL.finish();await flush()
  assert.equal(f.tasks.length,0)
  assert.deepEqual(f.seen,[['textWrap','anim']])
  assert.deepEqual(f.shown[1].map(r=>r.animeList[0]),Array(2).fill(end?'reaction':'stance'))
  f.nodes.textBg2.finish();await flush()
  assert.deepEqual(f.tasks.map(t=>t.delay),[end?1000:500])
  f.tasks[0].fn();f.tasks[0].fn()
  assert.deepEqual(f.redirects,end?[]:['#/PatrolTop'])
  assert.equal(f.rewards.length,end?1:0)
  for(const step of [0,1,2]){
   const left=setup(rows,end,bulk)
   await flush()
   if(step>0){left.nodes.curtainWrapL.finish();await flush()}
   if(step>1){left.nodes.textBg2.finish();await flush()}
   left.page.remove(()=>{})
   left.nodes.curtainWrapL.finish();left.nodes.textBg2.finish();await flush()
   for(const t of left.tasks){assert(t.cancelled);t.fn()}
   assert.deepEqual(left.redirects,[])
   assert.equal(left.rewards.length,0)
   assert.equal(left.shown.length,step?2:1)
  }
 }
 console.log('Patrol start, return, bulk reward, late animation and teardown checks passed')
}
checkCutin().catch(e=>{console.error(e);process.exitCode=1})
let proto
vm.runInNewContext(read('view/chara/CharaImgView'),{window:{},define(d,f){f({}, {View:{extend:v=>proto=v}})}})
let img,draws=0,id=10011
const card={model:{toJSON:()=>({cardId:id})},el:{querySelector:()=>img},template:({model})=>model.displayCardId,
 $el:{html(key){draws++;img={dataset:{nativeimgkey:'card_'+key+'_l'},parentNode:{style:{}}}}}}
proto.render.call(card);proto.render.call(card);assert.equal(draws,1)
id++;proto.render.call(card);assert.equal(draws,2)
assert.equal(img.parentNode.style.webkitAnimationDelay,undefined)
console.log('V29 draw order and portrait passed')
const common=read('chara/CharaCommon')
if(common.includes('function cnMiniShow(')){
 const timers=new Map(),shown=[],location={href:'#/CharaListTop'}
 const ctx={location,a:{},b:{displayWidth:1200,shortSize:576,miniCharaStandPose:'wait'},
  d:{hideMiniChara(){},showMiniChara(c){shown.push(c.id)}},
  setTimeout(fn,ms){assert.equal(ms,50);timers.set(fn,fn);return fn},
  clearTimeout(fn){timers.delete(fn)}}
 vm.runInNewContext('var f=null;'+common.slice(common.indexOf('function cnMiniData()'),common.indexOf('a.playComposeEffect=')),ctx)
 const flush=()=>{for(const fn of timers.values())fn();timers.clear()}
 ctx.a.showMiniChara('100100');ctx.a.showMiniChara('100200')
 assert(!shown.length);flush();assert.deepEqual(shown,['100200'])
 ctx.a.showMiniChara('100300');ctx.a.hideMiniChara(true);flush()
 ctx.a.showMiniChara('100400');location.href='#/MyPage';flush()
 assert.deepEqual(shown,['100200'])
 console.log('CharaCommon 50ms, replacement, hide and navigation passed')
}
