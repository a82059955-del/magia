// node tools/test_cn_v25.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const js=fs.readFileSync(process.argv[2]+'/entry.js','utf8')
const sent=[],events={},actors=[],timers=new Map(),frames=[],styles=new Set()
let reply,callback,tick=0,completed=0
const div={one(k,f){callback=f},off(){callback=null},trigger(){completed++}}
const loc={origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:'#/SubQuest',href:'page'}
const c={location:loc,document:{head:{append(el){styles.add(el);el.isConnected=true}},
 createElement(){return {style:{},remove(){this.isConnected=false;styles.delete(this)}}},
 getElementById:()=>null,addEventListener(){}},
 addEventListener:(k,f)=>events[k]=f,MutationObserver:class{observe(){}},navigator:{},
 setTimeout(f,n){timers.set(++tick,[f,n]);return tick},clearTimeout(n){timers.delete(n)},
 $:()=>div,gameCommand:s=>sent.push(s),mg99:{show:d=>actors.push(d.id),clear(){}},
 webkit:{messageHandlers:{gameCommand:{postMessage:s=>sent.push(s)},magiaPacks:{postMessage:()=>new Promise(r=>reply=r)}}},
 requestAnimationFrame:f=>frames.push(f),cancelAnimationFrame(){},}
c.window=c;vm.createContext(c)
vm.runInContext(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8'),c)
vm.runInContext(js.slice(js.indexOf('const mgDisplay20='),js.indexOf('function gameCommand(c)'))+';window.cmd=mgDisplay20',c)
const flush=()=>new Promise(r=>setImmediate(r))
;(async()=>{
 for(const op of [231,430,420,341,343,251,280,344])assert(!c.__mgDisplay20('game:'+op+',{}'))
 assert.equal(c.mgMedia21('game:231,{}'),false)
 c.cmd('game:341,[2001,2002,2004,2005,2006]')
 c.cmd('game:343,{"focusId":2002,"isRightRotation":true}')
 loc.hash='#/QuestBattleSelect/205902';events.hashchange()
 assert.deepEqual(sent.map(s=>s.split(',')[0]),['game:341','game:343','game:342'])
 assert(!styles.size)
 const section='game:311,{"id":"0","key":"205902"}'
 c.cmd(section);await flush();c.cmd('game:312');reply('200300');await flush();assert(!actors.length)
 c.cmd(section);await flush();reply('200300');await flush();assert.deepEqual(actors,['200300'])
 loc.hash='#/MemoriaCompose/1';events.hashchange()
 const compose='game:251,{"memoria":{"memoriaId":31,"status":{"current":{},"result":{}},"materialList":[12]}}'
 c.cmd(compose);c.cmd(compose)
 assert.equal(sent.filter(s=>s===compose).length,1)
 const timeout=()=>Array.from(timers.values()).find(x=>x[1]===15000)[0]
 const first=timeout();callback();first();assert.equal(completed,0)
 c.cmd(compose);const second=timeout();second();second();assert.equal(completed,1)
 c.cmd(compose);const third=timeout();loc.hash='#/CharaListTop';events.hashchange();third();assert.equal(completed,1)
 const mini='game:430,{"id":"302100","x":400,"y":390,"fade":0.3,"animeList":["wait"]}'
 assert(!js.includes('mountMini25'))
 assert(js.includes('MG251_NATIVE'))
 c.cmd(mini);await flush();c.cmd('game:431');reply(1);await flush();assert(!frames.length)
 c.cmd(mini);await flush();reply(0);await flush();assert(!frames.length)
 c.cmd(mini);await flush();reply(1);await flush();frames.shift()(0)
 assert.equal(sent.at(-1),mini)
 c.cmd('game:431');assert.equal(sent.at(-1),'game:431')
 c.cmd(mini);await flush();reply(1);await flush()
 loc.hash='#/MyPage';events.hashchange();frames.shift()(30)
 assert.equal(sent.filter(s=>s===mini).length,1)
 loc.hash='#/GachaAnimation'
 const draw='game:231,{"tips":{"type":2}}'
 assert(c.mgMedia21(draw));assert.equal(sent.at(-1),draw)
 console.log('V25.1 branch, compose, stale replies and native mini/draw passed')
})().catch(e=>{console.error(e);process.exitCode=1})
