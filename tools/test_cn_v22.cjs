// Run on the staged CN web root only. Mock WK callbacks, never touch real slots.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const root=process.argv[2],read=f=>fs.readFileSync(root+'/'+f,'utf8')
const js=read('entry.js'), engine=read('engine.js'), scene=read('js/quest/scene0/Top.js')
assert(!engine.includes('ios-probe-menu')&&!js.includes('离线工具'))
assert(!scene.includes('movieNeedPack')&&scene.includes('op:"opening"'))
assert(engine.includes('MG33_SLOTS')&&!engine.includes('drawTime21'))
assert(!engine.includes('MG21_UPSTREAM_188'))
async function draw(mode){
 let callback,restores=0,dispatches=0,popped=0
 const timers=new Map(),events={},phases=[]
 async function fire(ms){
   const fn=timers.get(ms)
   assert(fn,mode+' expected timer '+ms)
   timers.delete(ms);fn()
   await new Promise(resolve=>setImmediate(resolve))
 }
 const location={href:'#/GachaAnimation'},obj={gachaResultJson:{tips:{},id:1}}
 const div={on(name,f){callback=f},off(){callback=null}}
 const ctx={webkit:{messageHandlers:{magiaPacks:{postMessage(m){
   if(m.op==='gacha')return mode==='slow'?new Promise(()=>{}):Promise.resolve(mode==='absent'?0:1)
   assert.equal(m.op,'gachaState551')
   phases.push(m.phase)
   return mode==='timeout'&&m.phase===1?new Promise(()=>{}):Promise.resolve(1)
 }}}},location,$:()=>div,addEventListener(k,f){events[k]=f},removeEventListener(k){delete events[k]},
  setTimeout(f,ms){timers.set(ms,f);return ms},clearTimeout(ms){timers.delete(ms)},
  gameCommand(c){dispatches++;assert.match(c,/^game:231,/);return mode!=='missing'},
  define(_,factory){factory(null,null,obj,null,{setWebView(v){if(v)restores++},endGachaAnimation(){popped++}}).init()}}
 ctx.window=ctx
 vm.runInNewContext(read('js/gacha/GachaAnimation.js'),ctx)
 await fire(500)
 const late=callback
 if(mode==='absent'||mode==='slow'){
   if(mode==='slow')await fire(30000)
   assert.equal(dispatches,0);assert.equal(popped,0);assert.equal(restores,1)
   assert.deepEqual(phases,[6])
   assert.equal(location.href,'#/GachaResult');return
 }
 callback({},'unrelated');assert.equal(restores,0)
 if(mode==='ok')callback({},'GachaResult')
 else if(mode==='leave'){location.href='#/MyPage';events.hashchange()}
 else if(mode==='missing')await fire(0)
 else{
   await fire(700)
   for(let i=0;i<4;i++){
     await fire(i?30000:15000)
     assert.equal(restores,0)
     await fire(5000)
   }
   assert.deepEqual(phases,[0,1,1,1,1,5])
 }
 late({},'GachaResult')
 assert.equal(dispatches,1);assert.equal(restores,1);assert.equal(popped,mode==='ok'||mode==='missing'?0:1)
 assert.equal(location.href,mode==='leave'?'#/MyPage':'#/GachaResult')
}
Promise.all(['ok','missing','timeout','leave','absent','slow'].map(draw))
 .then(()=>console.log('Draw callbacks, late responses and layer probes passed')).catch(e=>{console.error(e);process.exitCode=1})
const slots=new Map()
global.window=global;global.document={cookie:''}
window.__mgIO33=async(op,slot,value)=>op==='read'?slots.get(slot)||'':slots.set(slot,value)
window.mg97={saved(){},failed(){},response(){}}
const src=engine.split('async function run(){')[0]
const api=Function('return '+src+'return {setupGame,S:require("./session"),P:require("./profiles"),decode,personal:require("./personalization")}})()')()
;(async()=>{
 const catalog=api.decode(Uint8Array.from(fs.readFileSync(root+'/master.bin')).buffer)
 const session=await api.setupGame(api.P,api.S,catalog)
 const page22=session.dispatch('GET','/magica/api/page/MainQuest','{}').body
 const sec=page22.userSectionList.find(s=>s.sectionId===102101)
 assert(sec.canPlay&&page22.userQuestBattleList.some(b=>b.questBattle.sectionId===102101))
 const lock={kind:'TEST',id:7}, saved={profile:{state:page22,battleSession:lock}}
 const apply=(action,params)=>api.personal.apply(saved,catalog,action,params,(_,v)=>v,Date.now())
 const row=page22.userCharaList.find(x=>x.userCardId&&x.userCardId!==page22.gameUser.leaderId)
 for(const [a,p] of [['changeLeader',{userCardId:row.userCardId}],['live2d',{charaId:row.charaId,live2dId:'00'}],['setBackground',{itemId:null}]]){
   assert.throws(()=>apply(a,p),/battle_in_progress/)
   assert.equal(saved.profile.battleSession,lock)
   const out=api.personal.apply({profile:{state:page22}},catalog,a,p,(_,v)=>v,Date.now())
   assert.equal(out.body.resultCode,'success')
 }
 assert.throws(()=>apply('editComment',{comment:'x'}),/battle_in_progress/)
 assert.throws(()=>apply('setBackground',{itemId:'unknown'}))
 const query=()=>session.dispatch('GET','/magica/api/page/GachaTop','{}').body
 const page=query(),ids=page.gachaScheduleList.map(s=>s.id)
 assert.equal(page.resultCode,'success');assert.equal(new Set(ids).size,ids.length)
 assert.deepEqual(query().gachaScheduleList.map(s=>s.id),ids)
 console.log('V22 iOS catalog, callback and menu checks passed. Gacha schedules',ids)
})().catch(e=>{console.error(e);process.exitCode=1})

const sent=[],listeners={}
const ctx={location:{origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:'#/GachaTop'},
 document:{open(){},getElementById(){},addEventListener(){},head:{append(x){x.isConnected=true}},createElement:()=>({remove(){}})},
 navigator:{},MutationObserver:class{observe(){}},addEventListener(k,v){listeners[k]=v},setTimeout(){},
 webkit:{messageHandlers:{gameCommand:{postMessage:c=>sent.push(c)}}}}
ctx.window=ctx
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8'),ctx)
vm.runInContext(js.slice(js.indexOf('const mgCharacter38='),js.indexOf('function gameCommand(c)'))+';window.cmd=mgDisplay20',ctx)
assert(ctx.cmd('game:470,{"memoriaIdList":[1]}'))
ctx.webkit.messageHandlers.magiaPacks={postMessage:async m=>m.op==='mini'?1:0}
;(async()=>{
 const flush=()=>new Promise(resolve=>setImmediate(resolve))
 const mini='game:430,{"id":"302100"}'
 assert(ctx.cmd(mini));ctx.cmd('game:431');await flush();assert(!sent.includes(mini))
 assert(ctx.cmd(mini));await flush();assert(sent.includes(mini))
 ctx.location.hash='#/MyPage';listeners.hashchange()
 assert(sent.includes('game:431')&&sent.includes('game:471'))
 const timers=new Map()
 ctx.setTimeout=(f,ms)=>{timers.set(ms,f);return ms}
 ctx.clearTimeout=ms=>timers.delete(ms)
 ctx.gameCommand=c=>sent.push(c);ctx.removeEventListener=()=>{}
 let owner,callbacks=0
 const div={on:(k,f)=>owner=f,one(){},triggerHandler:()=>owner(),off:()=>owner=null}
 ctx.jQuery=()=>div
 ctx.nativeCallback=()=>callbacks++
 assert(ctx.mgMedia21('game:353,resource/movie/other/op_movie3.usm'))
 assert.equal(sent.at(-1),'game:351,resource/movie/other/op_movie3.usm')
 const before=sent.length
 await timers.get(4000)();assert.equal(callbacks,0)
 await timers.get(3000)()
 // Both probes found the movie layer gone. Never pop a second layer.
 assert.deepEqual(sent.slice(before),['game:400,true'])
 assert.equal(callbacks,1);assert.equal(owner,null)
})().catch(e=>{console.error(e);process.exitCode=1})
assert(ctx.__mgDisplay20('game:351,resource/movie/other/op_movie3.usm'))
assert(!ctx.__mgDisplay20('game:351,resource/movie/../bad.usm'))
assert(!ctx.__mgDisplay20('game:231,not_json'))
assert(ctx.__mgDisplay20('game:231,{"tips":{"type":2}}'))
const arena=read('js/view/arena/ArenaFreeRankView.js')
const fix=arena.slice(arena.indexOf('setTimeout(function(){\n var wrap='),arena.indexOf('},850)')+6)
const seen=[]
vm.runInNewContext(fix,{setTimeout:f=>f(),getComputedStyle:x=>x,a:{doc:{querySelector:()=>({
 querySelectorAll:()=>['1','0'].map(opacity=>({opacity,style:{setProperty:(key,val)=>seen.push([opacity,key,val])}}))
})}}})
assert.deepEqual(seen.map(x=>x[0]),['0','0','0'])
assert.deepEqual(seen[1],['0','opacity','1'])

// Neither an absent animation nor a pause on its first frame may hide an open chapter.
for(const view of ['MainQuest','SubQuest']){
 const css=read('css/quest/'+view+'.css')
 assert(css.includes('.chapter.open .sectionList{opacity:1;-webkit-animation:.2s quest_list_show;display:block}'))
 assert(css.includes('@-webkit-keyframes quest_list_show{0%{-webkit-transform:translate(20px)'))
 assert(css.includes('.chapter .sectionList{display:none}'))
 assert(css.includes('.section.off{display:none}'))
}
;(async()=>{
 const talk=read('talk/talk.js')
 const show=talk.slice(talk.indexOf('function show(line,'),talk.indexOf('function fromGame('))
 const key='vo_char_1001_00_01'
 let delay,requested
 const mock={document:{body:{append(){}},documentElement:{clientWidth:1024,clientHeight:576},
   createElement:()=>({style:{},dataset:{},isConnected:true,replaceChildren(){},append(){},remove(){}}),
   querySelectorAll:()=>[],getElementById:()=>null},performance:{now:()=>0},
  location:{hash:'#/MyPage'},addEventListener(){},mgLines:{[key]:'台词'},
  setTimeout:(_,ms)=>delay=ms,clearTimeout(){},gallery:false,cue:{voice:key},
  webkit:{messageHandlers:{magiaPacks:{postMessage:m=>{requested=m.cue;return 12500}}}}}
 mock.window=mock
 vm.createContext(mock)
 vm.runInContext(js.slice(js.indexOf('const mgCharacter38='),js.indexOf('const mgDisplay20=')),mock)
 vm.runInContext('let timer;'+show+';show("台词",cue.voice)',mock)
 await new Promise(r=>setImmediate(r))
 assert.equal(requested,key)
 assert.equal(delay,12950) // Active home renderer holds for voice length + 450ms.
 console.log('Main/sub chapter visibility and voice duration tests passed')
})().catch(e=>{console.error(e);process.exitCode=1})

// Run the staged recovery UI with a delayed WebView body and the native resume bridge.
async function recovery22(mode){
 const handlers={},actions=[],timers=[],panels=[]
 let row={userQuestBattleResultId:'saved',questBattleId:123,recoveryEpoch:0,preparationOnly:true}
 if(mode==='paid')row={...row,preparationOnly:false,usedAp:8,recoveryEpoch:1}
 const document={readyState:'loading',addEventListener:(k,f)=>handlers[k]=f,getElementById:k=>k==='magiaStory'?null:{}}
 const app={isScrolled:()=>false,PopupClass:class{
   constructor(opts,_,cb,close){this.opts=opts;this.popupModel={get:k=>opts[k]};this.close=close;panels.push(this);app.g_popup_instance=this}
   remove(){app.g_popup_instance=null}
 }}
 const m={document,require:()=>app,gameCommand(){},addEventListener:(k,f)=>handlers[k]=f,setTimeout:f=>timers.push(f),location:{hash:'#/MyPage',replace:()=>actions.push('leave')},
   __mgResumeQuest32:id=>{actions.push('run '+id);return true},
   iosGame:{checkPreparation:()=>row,canCancelPreparation:r=>!!r?.preparationOnly,ordinaryPaid:r=>r&&!r.preparationOnly,
     cancelPreparation:id=>actions.push('cancel '+id),abandonPaid:(id,q,e,confirm)=>actions.push([id,q,e,confirm].join('/')),
     flush:async()=>actions.push('flush')}}
 m.window=m
 const pos=js.indexOf('/* MG22_RECOVERY */')
 vm.runInNewContext(js.slice(js.lastIndexOf(';(()=>{',pos),js.indexOf('\n})()',pos)+5),m)
 m.mgQuest101.bind()
 assert(!actions.length&&!panels.length)
 document.body={};document.readyState='interactive'
 handlers.DOMContentLoaded();handlers.hashchange()
 assert.equal(panels.length,1);assert(!actions.length)
 const click=async title=>{
   const pop=app.g_popup_instance
   if(title===pop.opts.closeBtnText){pop.remove();pop.close();timers.shift()();return}
   assert.equal(pop.opts.decideBtnText,title)
   await pop.opts.decideBtnEvent()
 }
 if(mode==='paid'){
   await click('放弃战斗');assert(!actions.length)
   await click('确认放弃战斗');assert.deepEqual(actions,['saved/123/1/true','flush'])
 }else if(mode==='cancel'){
   await click('取消准备');assert(!actions.length)
   await click('确认取消准备');assert.deepEqual(actions,['cancel saved','flush'])
 }else if(mode==='stale'){
   row={...row,userQuestBattleResultId:'new'}
   await click('继续战斗');assert(!actions.length)
 }else{
   await click('继续战斗');await new Promise(r=>setImmediate(r))
   assert.deepEqual(actions,['run saved'])
 }
}
Promise.all(['paid','cancel','stale','resume'].map(recovery22)).then(()=>console.log('Recovery choices and stale ID passed')).catch(e=>{console.error(e);process.exitCode=1})
