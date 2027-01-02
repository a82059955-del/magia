// SPDX-License-Identifier: GPL-3.0-only
// Run against the staged web root. Use the actual CN guide template, close
// handler and slide arrays, with no network or full game profile required.
'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const web=path.resolve(process.argv[2])
const read=name=>fs.readFileSync(path.join(web,name),'utf8')
const _=require(path.join(web,'js/libs/underscore-min.js'))
const source=name=>{
  const js=read('js/'+name+'.js')
  new Function(js)
  return js
}
const dir='regularEvent/groupBattle/'
const common=source('_common/backboneCommon'), top=source(dir+'RegularEventGroupBattleTop')
const union=source(dir+'RegularEventGroupBattleSelectUnion'), boss=source(dir+'view/BossPageView')
const deck=source('formation/DeckFormation')
const slice=(s,start,end)=>{
  const i=s.indexOf(start), j=s.indexOf(end,i+start.length)
  assert(i>=0&&j>i,start)
  return s.slice(i,j)
}
const probes=[],guides=[],messages=[]
let lookup,timeout,attached=true
const window={webkit:{messageHandlers:{magiaPacks:{postMessage(req){
  probes.push(req)
  return lookup(req)
}}}}}
const a={routeSerial716:1,isScrolled:()=>false,doc:{documentElement:{contains:()=>attached},
  getElementsByClassName:()=>[{appendChild(){}}]},addClass(){},removeClass(){},
  PopupClass:function(opts,_,render,close){
    if(opts.popupType==='tutorial'){render();guides.at(-1).close=close}
    else messages.push(opts.content)
  }}
const tutorial=source('view/tutorial/TutorialPopupView')
const methods=Function('define','return '+tutorial)((deps,build)=>build(_,{
  View:{extend:obj=>obj}},a,null,null,read('template/tutorial/TutorialNavi.html')))
function View(model){
  this.el={querySelector:()=>({style:{}}),querySelectorAll:()=>[{}]}
  this.$el={html:text=>guides.push({model,text})}
  this.off=this.remove=()=>{}
  this.initialize(model)
}
Object.assign(View.prototype,methods)
const group=slice(common,'(function(){\n var cached;\n a.groupGuide7116=', 'a.announceOpen=')
Function('a','window','require','setTimeout','clearTimeout',group)(
  a,window,(_,cb)=>cb(View),fn=>{timeout=fn},()=>{})
const master={regularEventId:2034,regularEventGroupBattle:{maxBattleCount:3}}
const e={preventDefault(){},currentTarget:{dataset:{eventType:'groupBattle'}}}
const firstJoin=Function('a','k','O','return '+slice(top,'var l=function(){a.eventFirstNavi',';D=!1').slice(6))
const hint=Function('b','f','return ({'+slice(boss,'eventNaviPopup:function(a){',',selectDifficulty:')+'}).eventNaviPopup')(a,_)
const owner={pageJson:{eventMaster:master},battleDetailModel:{boss:{name:'<boss>',currentHp:100}},el:{}}
const card=i=>'navi_0'+i
const image=(id,i)=>'/magica/resource/image_web/regularEvent/groupBattle/'+id+'/'+card(i)+'.png'
function check(id,slides){
  const view=guides.shift()
  assert(view)
  assert.deepEqual([...view.text.matchAll(/<img src='([^']+)'/g)].map(m=>m[1]),slides.map(i=>image(id,i)))
  assert.equal((view.text.match(/class='indiIcon'/g)||[]).length,slides.length)
  assert.equal(view.model.eventId,id)
  view.close()
}
const flush=()=>new Promise(r=>setImmediate(r))
async function test(){
  assert(top.includes('a.groupGuideButton7116(this.el.querySelector("#helpBtn"),k.regularEventId,15)'))
  assert(union.includes('b.groupGuideButton7116(this.el.querySelector("#helpBtn"),h.regularEventId,7)'))
  assert(deck.includes('a.groupGuideButton7116(this.el.querySelector("#regularEventNaviBtn"),L.regularEventId,16)'))
  assert(!boss.includes('probe.src='))
  // Non-Kimochi events are synchronous and retain all of their own artwork.
  a.eventFirstNavi(['navi_01'],1164,'dailytower',null,true)
  assert(guides.shift().text.includes('/event/dailytower/1164/navi_01.png'))
  assert.equal(probes.length,0)
  let resumed=0
  const start=firstJoin(a,master,()=>resumed++)
  for(let mask=0;mask<=31;mask++){
    a.routeSerial716++
    master.regularEventId=mask===31?2039:2034
    const id=master.regularEventId
    lookup=async()=>mask
    const buttons=[15,7,16].map(bits=>{
      const el={style:{}}
      a.groupGuideButton7116(el,id,bits)
      assert.equal(el.style.visibility,'hidden')
      return {el,bits}
    })
    const old=resumed
    start()
    await flush()
    for(const {el,bits} of buttons)assert.equal(el.style.visibility,(mask&bits)?'':'hidden')
    const expected=[1,2,3,4].filter(i=>mask&(1<<(i-1)))
    if(expected.length){assert.equal(resumed,old);check(id,expected)}
    assert.equal(resumed,old+1)
    await Promise.all([hint.call(owner,e),hint.call(owner,e)])
    if(mask&16)check(id,[5])
    else{
      const html=messages.shift()
      assert(html.includes('&lt;boss&gt;')&&html.includes('每日正式挑战次数：3'))
    }
    assert.deepEqual(probes.splice(0),[{key:'52',op:'groupGuide7116',id:String(id)}])
    assert.equal(guides.length+messages.length,0)
  }
  // Missing/old native bridges and unanswered probes must not block O().
  for(const bad of [()=>{throw Error()},async()=>{throw Error()},async()=>-1,async()=>32,async()=>'31',()=>new Promise(()=>{})]){
    a.routeSerial716++;lookup=bad
    const old=resumed
    start();await flush()
    timeout();await flush()
    assert.equal(resumed,old+1)
  }
  a.routeSerial716++
  lookup=async()=>31
  start()
  a.routeSerial716++
  attached=false
  await hint.call(owner,e)
  await flush()
  assert.equal(guides.length+messages.length,0)
  console.log('Group guides: 32 installed slide sets, original CN template, Android hint and guarded continuations passed')
}
test().catch(err=>{console.error(err);process.exitCode=1})
