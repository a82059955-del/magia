// node tools/test_cn_patrol29.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(process.argv[2]+'/js/'+p+'.js','utf8')
const buttons=read('view/gacha/GachaBtnView')
assert(buttons.includes('g.hideMiniChara();b.toastStop=!0'))
assert(buttons.includes('g.changeBg("web_black.jpg");g.stopNormalGachaMemoria();g.hideMiniChara()'))
function setup(rows,end=false){
 const tasks=[],redirects=[]
 const loc={hash:'#/PatrolResult',set href(v){redirects.push(v)},replace(v){redirects.push(v)}}
 const noop=()=>{},jq=()=>({on:noop,off:noop})
 const app={location:'PatrolResult',ready:{hide:noop},content:{append:noop},setStyle:noop,
  [end?'patrolEndResponse':'patrolStartResponse']:{userPatrolResultList:rows}}
 let page,view
 const bb={Model:{extend:noop},View:{extend:spec=>function(){
  Object.assign(this,spec,{listenTo:noop,remove:noop,off:noop,$el:{html:noop}})
  view=this;this.initialize()
 }}}
 const native={showMultiMiniChara:noop,hideMultiMiniChara:noop,setWebView:noop}
 vm.runInNewContext(read('patrol/PatrolResult'),{location:loc,window:{},$:jq,
  setTimeout(fn,delay){const t={fn,delay};tasks.push(t);return t},
  clearTimeout(t){if(t)t.cancelled=true},
  define(deps,f){page=f({template:()=>noop},bb,app,{},'','','',{},native)}})
 page.init()
 return {page,view,tasks,redirects}
}
const rows=[{charaId1:1001},{charaId1:2001}]
const timer=v=>v.tasks.find(t=>t.delay===4800)
const stalled=setup(rows)
timer(stalled).fn();stalled.view.removeView()
assert.deepEqual(stalled.redirects,['#/PatrolTop'])
const normal=setup(rows)
normal.view.animationTrigger({currentTarget:{id:'textBg2'}})
normal.tasks.find(t=>t.delay===500).fn()
assert(timer(normal).cancelled)
timer(normal).fn()
assert.deepEqual(normal.redirects,['#/PatrolTop'])
const left=setup(rows)
left.page.remove(()=>{});timer(left).fn()
assert.deepEqual(left.redirects,[])
assert.deepEqual(setup([]).redirects,['#/PatrolTop'])
assert(!timer(setup(rows,true)))
let proto
vm.runInNewContext(read('view/chara/CharaImgView'),{window:{},define(d,f){f({}, {View:{extend:v=>proto=v}})}})
let img,draws=0,id=10011
const card={model:{toJSON:()=>({cardId:id})},el:{querySelector:()=>img},template:({model})=>model.displayCardId,
 $el:{html(key){draws++;img={dataset:{nativeimgkey:'card_'+key+'_l'},parentNode:{style:{}}}}}}
proto.render.call(card);proto.render.call(card);assert.equal(draws,1)
id++;proto.render.call(card);assert.equal(draws,2)
assert.equal(img.parentNode.style.webkitAnimationDelay,undefined)
console.log('V29 patrol timeout, normal return, exit, missing rows, reward isolation, draw order and portrait passed')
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
