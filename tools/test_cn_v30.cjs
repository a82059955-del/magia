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
const js=read('entry.js').replace(/stock26=new Set\(\[.*?\]\)/,'stock26=new Set(["101450"])')
const events={},sent=[],frames=new Set(),timers=new Map()
const location={hash:'#/MyPage'}
const host={appendChild:x=>frames.add(x)}
const c={location,addEventListener:(k,f)=>events[k]=f,
 document:{body:{},getElementById:()=>host,head:{append(x){x.isConnected=true}},
 createElement:()=>({style:{},remove(){frames.delete(this)}})},
 mgLines:{vo_char_1014_50_33:['first@line'],vo_char_1014_50_34:['second']},
 mgTalk:{pref:{sub:true}},__mgDisplay20:x=>{sent.push(x);return true},
 webkit:{messageHandlers:{magiaPacks:{postMessage:async m=>m.op==='captions'?{vo_game_0002_01:'shop'}:6500}}},
 setTimeout(f,n){timers.set(f,n);return f},clearTimeout(f){timers.delete(f)}}
c.window=c
vm.runInNewContext(js.slice(js.indexOf('const mgDisplay20='),js.indexOf('function mgImage20'))+';window.cmd=mgDisplay20',c)
const flush=()=>new Promise(r=>setImmediate(r))
;(async()=>{
 await flush()
 c.cmd('game:311,{"id":"101450","key":"vo_char_1014_50_33"}')
 c.voiceCallback('show_a');await flush()
 assert.equal([...frames][0].textContent,'first\nline')
 assert.equal(JSON.parse(sent.at(-1).slice(9)).txtVisible,'false')
 const old=[...timers.keys()][0];assert.equal(timers.get(old),7300)
 c.cmd('game:481,{"voice":"vo_char_1014_50_34"}')
 c.voiceCallback('hide_a');old()
 assert.equal(frames.size,1);assert.equal([...frames][0].textContent,'second')
 c.voiceCallback('show_b');c.voiceCallback('hide_b');assert.equal(frames.size,0)
 location.hash='#/ShopTop';events.hashchange()
 c.cmd('game:311,{"id":"101799","key":"vo_game_0002_01"}')
 assert.equal([...frames][0].textContent,'shop')
 location.hash='#/MyPage';events.hashchange();assert.equal(frames.size,0)
 c.mgTalk.pref.sub=false;c.cmd('game:311,{"id":"101450","key":"vo_char_1014_50_33"}')
 assert.equal(frames.size,0)
 console.log('V30 back targets, native cue changes, stale hides, duration, shop and opt-out passed')
})().catch(e=>{console.error(e);process.exitCode=1})
