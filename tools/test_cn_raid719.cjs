// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_raid719.cjs <staged www/magica>
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const read = name => fs.readFileSync(process.argv[2]+'/'+name+'.js','utf8')
const raid = read('js/event/singleraid/EventSingleRaidTop')
const common = read('js/_common/backboneCommon')
function part(source, start, end) {
  const i = source.indexOf(start), j = source.indexOf(end, i)
  assert(i >= 0 && j > i, start)
  return source.slice(i, j)
}
const location = {hash:''}
const host = {isConnected:true}
const opened = [], sent = []
let active
const ctx = {
  location, addEventListener(){},
  document:{getElementById:id=>id===active ? host : null,
    head:{append(){}}, createElement:()=>({remove(){}})},
  __mgDisplay20:c=>{sent.push(c); return true},
  mgQuest52:{stop(){}, open(data, stock, native, view){
    assert.equal(view,host)
    opened.push(data.key)
    native()
  }}
}
ctx.window = ctx
vm.runInNewContext(part(read('entry'),'const mgDisplay20=','function mgImage20')+';window.display=mgDisplay20',ctx)
const app = {routeSerial716:4}
Function('a','location',part(common,'a.onScreen716=function','var pendingOpening716'))(app,location)
for (const prefix of ['#','#/']) {
  for (const [name,view] of Object.entries({
    EventSingleRaidTop:'EventSingleRaidSelect', EventStoryRaidTop:'EventStoryRaidSelect',
    EventAccomplishTop:'EventAccomplishTop', EventDailyTowerTop:'EventDailyTower',
    EventTowerTop:'EventTower', EventTrainingCharaSelect:'EventTrainingCharaSelect'
  })) {
    app.location = name
    for (const [key,suffix] of [['512201',''],['507501','/507501?x=1']]) {
      location.hash = prefix+name+suffix
      assert(app.onScreen716(name,4))
      assert(!app.onScreen716(name,3))
      const cmd = 'game:311,'+JSON.stringify({key,type:1,id:'0',x:230,y:238,isOffset:true})
      active = null
      ctx.display(cmd)
      assert.equal(opened.length,0)
      active = view
      ctx.display(cmd)
      assert.deepEqual(opened.splice(0),[key],location.hash)
      ctx.display('game:312')
      assert.deepEqual(sent.splice(0),[cmd,'game:312'])
      location.hash = prefix+'MyPage/'+name
      assert(!app.onScreen716(name,4))
    }
  }
  for (const [name,push,pop] of [
    ['EventRaidTop',363,364],['EventBranchTop',371,373],['EventSingleRaidTop',381,384],
    ['EventStoryRaidTop',395,396],['EventWitchTopPage',381,384],['EventDungeonMap',391,392]
  ]) {
    location.hash = prefix+name
    ctx.display('game:'+push+',{}')
    ctx.display('game:'+pop)
    assert.deepEqual(sent.splice(0),['game:'+push+',{}','game:'+pop])
  }
  for (const name of ['EventTrainingTop','EventTrainingCharaSelect']) {
    const src = read('js/event/training/'+name)
    for (const fn of ['init','startCommand']) {
      const guard = part(src,fn+':function(){','return;').split('function(){')[1]
      const valid = Function('common','location',guard+'return;return true')
      assert(valid({location:name},{hash:prefix+name+'?a=1'}))
      assert(!valid({location:name},{hash:prefix+'MyPage/'+name}))
      assert(!valid({location:'MyPage'},{hash:prefix+name}))
    }
  }
  const deck = part(read('js/event/accomplish/EventAccomplishTop'),'function isDeck()','function startable()')
  const validDeck = Function('common','window',deck+';return isDeck')(
    {questBattleModel:{questBattle:{eventId:1027}}},{location})
  location.hash = prefix+'EventAccomplishDeck?x=1'
  assert(validDeck())
  location.hash = prefix+'EventAccomplishDeck/other'
  assert(!validDeck())
  for (const [file,name] of [['arenaMission/EventArenaMissionResult','EventArenaMissionResult'],
                            ['arenaranking/view/EventArenaResultView','EventArenaRankingResult']]) {
    const src = part(read('js/event/'+file),'live62:function(){',',\ntransparent62:')
    const view = {el:host}
    const live = Function('k','l','location','return ({'+src+'}).live62')(view,view,location)
    location.hash = prefix+name+'?a=1'
    assert(live.call(view))
    assert(!live.call({...view}))
    location.hash = prefix+name+'/other'
    assert(!live.call(view))
  }
  const pending = part(read('js/_common/ajaxControl'),'function cnStoryOutdated(','function cnStoryOccupied(')
  const stale = Function('c','location',pending+';return cnStoryOutdated')(
    {location:'EventDailyTowerTop',pageObj:host,prevPageObj:host},location)
  location.hash = prefix+'EventDailyTowerTop/normal/1'
  assert(stale({source:{}}))
  assert(!stale({source:host}))
}

// Exercise the actual installed mobile listener, including cancellation and
// removal. test_cn_raid719.py also taps the live templates in mobile WebKit.
const touch = part(raid,'function raidTouch719(','  const observer = new MutationObserver(sync);')
const cleanup = part(raid,"root.removeEventListener('touchend', raidTouch719);",'observer.disconnect();')
const bind = Function('a','root',touch+';return ()=>{'+cleanup+'}')
let clicks=0, blocked=false, drag=false, multi=false, listener=null
const button = {click(){++clicks}, closest:()=>blocked}
const root = {
  addEventListener(type,fn,opt){assert.equal(type,'touchend');assert(!opt.passive);listener=fn},
  removeEventListener(type,fn){if(listener===fn)listener=null},
  contains:b=>b===button
}
const unbind = bind({cgti:'touchend',isScrolled:()=>drag,isDoubleTouch:()=>multi},root)
const tap = (overrides={})=>listener({
  target:{closest:s=>s.includes('.missionBtn') ? button : null},
  preventDefault(){this.defaultPrevented=true}, touches:[], changedTouches:[{}], ...overrides
})
tap();tap();tap()
assert.equal(clicks,3)
drag=true;tap();drag=false
multi=true;tap();multi=false
blocked=true;tap();blocked=false
tap({defaultPrevented:true})
tap({touches:[{}]})
tap({target:{closest:()=>null}})
assert.equal(clicks,3)
unbind()
assert.equal(listener,null)
bind({cgti:'click'},root)
assert.equal(listener,null)
// Some maps offer the first mission only after one or two story receipts.
// Use a throwaway in-memory profile per period, never a device save.
function pages() {
  const {create,cut,cc,profile,now,r,src} = require('./test_cn_special50.cjs')
  const periods = Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(cc)
  const out = {}
  for (const event of periods.filter(p=>p.kind==='单人讨伐')) {
    const p = structuredClone(profile)
    p.contentClock = {version:1,mode:'historical',anchor:event.first,selectedAt:now}
    const {ctx} = create(p)
    function request(url,args) {
      const result = ctx.session.dispatch(args?'POST':'GET','/magica/api/'+url,JSON.stringify(args||{}))
      assert.equal(result.status,200,event.id)
      return result.body
    }
    const page = ()=>request('page/EventSingleRaidTop')
    const next = v=>v.offlineLegendAction||v.offlineFlowerAction||v.offlineBlueFirstAction
    const first = page()
    let action = next(first)
    for(let n=0;action && action.stage!=='formation' && n<3;n++) {
      const ticket = event.id===1129 ? (action.stage==='opening'?'offlinePlaybackTicket':'offlineBluePointTicket') :
                     event.id===1123 ? 'offlineFlowerTicket' : 'offlineLegendTicket'
      action = next(request('userQuestAdventure/regist',{adventureId:action.storyId,[ticket]:action.ticket}))
      assert(action)
    }
    if(action) assert.equal(action.stage,'formation')
    out[event.id] = action ? page() : first
  }
  return out
}
if(process.argv.includes('--pages')) process.stdout.write(JSON.stringify(pages()))
else console.log('V71.9 event actors, bare and slash hashes, page ownership and raid touch handlers passed')
