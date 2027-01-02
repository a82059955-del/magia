// node tools/test_cn_v25.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const js=fs.readFileSync(process.argv[2]+'/entry.js','utf8')
 .replace(/stock26=new Set\(\[.*?\]\)/,'stock26=new Set(["101450"])')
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
vm.runInContext(js.slice(js.indexOf('const mgCharacter38='),js.indexOf('function gameCommand(c)'))+';window.cmd=mgDisplay20',c)
const flush=()=>new Promise(r=>setImmediate(r))
;(async()=>{
 for(const op of [231,430,420,341,343,251,280,344])assert(!c.__mgDisplay20('game:'+op+',{}'))
 assert.equal(c.mgMedia21('game:231,{}'),false)
 c.cmd('game:341,[2001,2002,2004,2005,2006]')
 c.cmd('game:343,{"focusId":2002,"isRightRotation":true}')
 loc.hash='#/QuestBattleSelect/205902';events.hashchange()
 assert.deepEqual(sent.map(s=>s.split(',')[0]),['game:341','game:343','game:342'])
 assert(!styles.size)
 const request='game:311,{"id":"0","key":"205902"}'
 const section=request
 c.cmd(request);assert.equal(sent.at(-1),section);c.cmd('game:312');assert.equal(sent.at(-1),'game:312')
 c.cmd(request);assert.equal(sent.at(-1),section);assert(!actors.length)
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
 assert(js.includes('MG26_NATIVE'))
 c.cmd(mini);await flush();c.cmd('game:431');reply(1);await flush();assert(!frames.length)
 c.cmd(mini);await flush();reply(0);await flush();assert(!frames.length)
 c.cmd(mini);await flush();reply(1);await flush();frames.shift()(0)
 assert.equal(sent.at(-1),mini)
 c.cmd('game:431');assert.equal(sent.at(-1),'game:431')
 c.cmd(mini);await flush();reply(1);await flush()
 loc.hash='#/MyPage';events.hashchange();frames.shift()(30)
 assert.equal(sent.filter(s=>s===mini).length,1)
 const home='game:311,{"id":"101450","key":"idle"}'
 const shop='game:311,{"id":"101799"}'
 const voiced=[]
 c.jQuery=selector=>({trigger:(k,args)=>voiced.push([selector,k,args[0]])})
 c.cmd(home)
 c.voiceCallback('show_a');c.voiceCallback('show_b');c.voiceCallback('hide_a')
 assert.equal(voiced.length,2)
 c.voiceCallback('hide_b');c.voiceCallback('hide_b')
 assert.deepEqual(voiced.at(-1),['#commandDiv','voiceCallback','hide_b'])
 loc.hash='#/ShopTop';events.hashchange();c.voiceCallback('show_old');assert.equal(voiced.length,3)
 c.cmd(shop);c.voiceCallback('show_shop');assert.equal(voiced.length,4)
 loc.hash='#/MyPage';events.hashchange();c.cmd(home)
 c.voiceCallback('hide_shop');assert.equal(voiced.length,4)
 assert.deepEqual(sent.slice(-5),[home,'game:312',shop,'game:312',home])
 loc.hash='#/GachaTop';events.hashchange()
 const bundled=mini.replace('302100','403100')
 c.cmd(bundled);await flush();assert(!sent.includes(bundled))
 reply(1);await flush();frames.shift()(0);assert.equal(sent.at(-1),bundled)
 c.cmd('game:431')
 const background='game:410,{"filedir":"resource/image_native/bg/web/","filename":"web_0011.ExportJson"}'
 c.cmd(background);await flush();const bgReply=reply
 c.cmd(bundled);await flush();reply(1);await flush();frames.shift()(0)
 assert.equal(sent.at(-1),'game:431')
 bgReply(1);await flush();assert.deepEqual(sent.slice(-2),[background,bundled])
 c.cmd('game:431')
 loc.hash='#/MemoriaTop';events.hashchange()
 const memory='game:490,[1001,1002,1001,1111,1234]'
 c.cmd(background);await flush();c.cmd(memory)
 assert(!sent.includes(memory));reply(1);await flush()
 assert.deepEqual(sent.slice(-2),[background,memory])
 loc.hash='#/QuestBattleSelect/310024';events.hashchange()
 assert.equal(sent.at(-1),'game:491')
 const jpg='game:410,{"filedir":"resource/image_native/bg/story/","filename":"bg_adv_21251.jpg"}'
 c.cmd(jpg);c.cmd(request);await flush()
 c.voiceCallback("show_native");await flush();assert.equal(sent.at(-1),section)
 c.cmd("game:312");assert.equal(sent.at(-1),"game:312")
 loc.hash='#/MyPage';events.hashchange()
 c.mgTalk={pref:{sub:true}}
 c.cmd(home.replace('idle','vo_char_1014_50_01'))
 assert.equal(sent.at(-1),home.replace("idle","vo_char_1014_50_01"))
 c.cmd('game:481,{"voice":"vo_char_1014_50_02","txtVisible":"false"}')
 assert.equal(JSON.parse(sent.at(-1).slice(9)).txtVisible,'false')
 loc.hash='#/ShopTop';events.hashchange()
 c.cmd('game:311,{"id":"101799","key":"vo_game_0002_01","textFieldSizeY":260,"txtAdjustY":140}')
 assert.equal(JSON.parse(sent.at(-1).slice(9)).txtAdjustY,140)
 loc.hash='#/CharaCollection';events.hashchange()
 assert(c.cmd(home));assert.equal(sent.at(-1),home)
 assert.equal(c.cmd(home.replace('101450','999999')),false)
 assert.equal(sent.at(-1),'game:312')
 loc.hash='#/EventQuest';events.hashchange()
 const event=jpg.replace('/story/','/web/').replace('bg_adv_21251','web_0019')
 c.cmd(event);assert.equal(sent.at(-1),event)
 loc.hash='#/QuestBattleSelect/310012';events.hashchange()
 loc.hash='#/MemoriaTop';events.hashchange()
 const shown=sent.filter(x=>x===memory).length
 c.cmd(background);await flush();c.cmd(memory)
 loc.hash='#/MyPage';events.hashchange()
 const before=sent.length
 reply(1);await flush()
 assert.equal(sent.length,before);assert.equal(sent.filter(x=>x===memory).length,shown)
 loc.hash='#/QuestBattleSelect/310024';events.hashchange();c.cmd(request);await flush()
 loc.hash='#/GachaAnimation';events.hashchange()
 const after=sent.length
 for(const [fn,ms] of timers.values())if(ms===450)fn()
 assert.equal(sent.length,after)
 const draw='game:231,{"tips":{"type":2}}'
 assert(c.mgMedia21(draw));assert.equal(sent.at(-1),draw)
 loc.hash='#/PatrolResult';events.hashchange()
 const squad='game:432,[{"index":1,"id":"403100","x":500,"y":100,"animeList":["wait"]}]'
 c.cmd(squad);await flush();reply(1);await flush()
 assert.equal(sent.at(-1),squad)
 c.cmd(squad);await flush();c.cmd('game:433');reply(1);await flush()
 assert.equal(sent.at(-1),'game:433')
 assert.equal(sent.filter(v=>v===squad).length,1)
 const probes=[]
 c.webkit.messageHandlers.magiaPacks.postMessage=async req=>{probes.push(req.op+':'+req.id);return req.id==='000000'?0:1}
 const boss={index:1,id:'601100',x:320,y:220,scale:.4,fade:0,isReverse:true,animeList:['stance']}
 const ally={...boss,index:2,id:'200100',x:730,isReverse:false}
 const bossCommand='game:432,'+JSON.stringify([boss,ally])
 const enemyCommand='game:620,'+JSON.stringify({enemyList:[1,3,5,8].map(pos=>({miniCharId:710500,pos,hp:4000,align:'FIRE'}))})
 const deckCommand='game:600,[{"positionId":0,"miniCharId":305900,"isLeader":true}]'
 loc.hash='#/RegularEventGroupBattleTop';events.hashchange()
 c.cmd(bossCommand);c.cmd('game:432,'+JSON.stringify([{...boss,y:-20000}]))
 await flush()
 assert.deepEqual(probes,['enemyMini:601100','playerMini:200100'])
 assert.equal(sent.at(-2),bossCommand);assert.equal(JSON.parse(sent.at(-1).slice(9))[0].y,-20000)
 loc.hash='#/EventAccomplishEnemyDetail';events.hashchange()
 assert.equal(sent.at(-1),'game:433')
 c.cmd(enemyCommand);await flush()
 assert.equal(sent.at(-1),enemyCommand);assert.equal(probes.filter(k=>k==='enemyMini:710500').length,1)
 c.cmd('game:621');assert.equal(sent.at(-1),'game:621')
 c.cmd(enemyCommand);c.cmd('game:621');await flush()
 assert.equal(sent.at(-1),'game:621')
 for(const page of ['FormationQuest','EventAccomplishDeck','DeckFormation']){
  loc.hash='#/'+page;events.hashchange();c.cmd(deckCommand);await flush()
  assert.equal(sent.at(-1),deckCommand);assert.equal(probes.at(-1),'playerMini:305900')
  loc.hash='#/MyPage';events.hashchange();assert.equal(sent.at(-1),'game:601')
 }
 assert(!c.cmd(enemyCommand));assert(!c.cmd(bossCommand))
 loc.hash='#/RegularEventTop';events.hashchange()
 c.cmd('game:432,'+JSON.stringify([boss,{...ally,id:'000000'}]));await flush()
 assert.deepEqual(JSON.parse(sent.at(-1).slice(9)),[boss])
 c.webkit.messageHandlers.magiaPacks.postMessage=()=>new Promise(r=>reply=r)
 c.cmd('game:432,'+JSON.stringify([{...boss,id:'610100'}]));await flush()
 loc.hash='#/MyPage';events.hashchange();reply(1);await flush()
 assert.equal(sent.at(-1),'game:433')
 console.log('V29 stock home/shop, background order, branch, compose, stale replies and native mini/draw passed')
})().catch(e=>{console.error(e);process.exitCode=1})
