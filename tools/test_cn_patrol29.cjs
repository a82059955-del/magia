// node tools/test_cn_patrol29.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(process.argv[2]+'/js/'+p+'.js','utf8')
const buttons=read('view/gacha/GachaBtnView')
assert(buttons.includes('g.hideMiniChara();b.toastStop=!0'))
assert(buttons.includes('g.changeBg("web_black.jpg");g.stopNormalGachaMemoria();g.hideMiniChara()'))
// Legacy event-only WebKit path. Keep real animation and reward browser
// coverage in test_cn_patrol71122.py. No wall clock advances a cut-in.
function setup(rows,end=false){
 const tasks=[],redirects=[],frames=new Map(),sent=[]
 const loc={hash:'#/PatrolResult',set href(v){redirects.push(v)},replace(v){redirects.push(v)}}
 const noop=()=>{},jq=()=>({on:noop,off(){return this}})
 const app={location:'PatrolResult',ready:{hide:noop},content:{append:noop},setStyle:noop,
  addClass:noop,onScreen716:s=>s===app.location,
  [end?'patrolEndResponse':'patrolStartResponse']:{userPatrolResultList:rows}}
 const nodes=new Map()
 function node(selector){
  if(!nodes.has(selector)){
   const events=new Map()
   nodes.set(selector,{id:selector.slice(1),querySelector:node,isConnected:true,
    getClientRects:()=>visible?[1]:[],getBoundingClientRect:()=>({width:100}),offsetWidth:100,
    classList:{add(name){sent.push(name)}},
    addEventListener(k,fn){events.set(k,fn)},removeEventListener(k){events.delete(k)},
    finish(name){for(const fn of [...events.values()])fn({target:this,animationName:'patrolResult_'+name})}})
  }
  return nodes.get(selector)
 }
 let page,view,visible=false,id=0
 const bb={Model:{extend:noop},View:{extend:spec=>function(){
  Object.assign(this,spec,{listenTo:noop,remove:noop,off:noop,$el:{html:noop},el:node('#wrapper')})
  view=this;this.initialize()
 }}}
 const native={showMultiMiniChara(rows){sent.push(rows[0].animeList[0])},hideMultiMiniChara(){sent.push('hide')},setWebView:noop}
 vm.runInNewContext(read('patrol/PatrolResult'),{location:loc,window:{},$:jq,document:{},
  getComputedStyle:()=>({opacity:1}),requestAnimationFrame(fn){frames.set(++id,fn);return id},
  cancelAnimationFrame(id){frames.delete(id)},
  setTimeout(fn,delay){const t={fn,delay};tasks.push(t);return t},
  clearTimeout(t){if(t)t.cancelled=true},
  define(deps,f){page=f({template:()=>noop,each:(rows,fn)=>rows.forEach(fn)},bb,app,{},'','','',{},native)}})
 page.init()
 return {page,view,tasks,redirects,sent,node,paint(show){
  visible=show;const jobs=[...frames.values()];frames.clear();jobs.forEach(fn=>fn())
 }}
}
async function testCutin(){
 const rows=[{charaId1:1001},{charaId1:2001}]
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 const normal=setup(rows)
 normal.paint(false)
 assert.deepEqual(normal.sent,['wait'])
 assert.deepEqual(normal.tasks,[])
 normal.paint(true)
 normal.node('#curtainWrapL').finish('unrelated')
 normal.node('#curtainWrapR').finish('curtain')
 await flush()
 assert.deepEqual(normal.sent,['wait','open71122'])
 normal.node('#curtainWrapL').finish('curtain')
 await flush()
 assert.deepEqual(normal.sent,['wait','open71122','stance'])
 for(const [sel,key] of [['#textBg2','textBg2_2'],['.bg2:not(.effect)','textBg2_1'],['.bg1','textBg1'],['.text','text']])
  normal.node(sel).finish(key)
 await flush()
 assert.deepEqual(normal.tasks.map(t=>t.delay),[500])
 normal.tasks[0].fn();normal.tasks[0].fn()
 assert.deepEqual(normal.redirects,['#/PatrolTop'])
 const left=setup(rows,true)
 left.paint(true)
 left.node('#curtainWrapL').finish('curtain')
 left.node('#curtainWrapR').finish('curtain')
 left.page.remove(()=>{})
 await flush()
 assert.deepEqual(left.sent,['stance','open71122','hide'])
 assert.deepEqual(left.redirects,[])
 assert.deepEqual(setup([]).redirects,['#/PatrolTop'])
 assert.deepEqual(setup([],true).redirects,['#/PatrolTop'])
 console.log('Patrol visible layout, two doors, event isolation, reading pause, teardown and missing rows passed')
}
testCutin().catch(err=>{console.error(err);process.exitCode=1})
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
