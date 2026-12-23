// Run the packaged adapters with a fake WebKit port and deterministic model lifetimes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(process.argv[2]+'/'+p,'utf8'),entry=read('entry.js')
const u=read('js/formation/DeckFormationUtil.js')
const m={questBattle:{questBattleId:1011011}}
const a={questBattleModel:m,questSupportModel:{},cnFiveOwnedQuest:{model:m,id:1011011}}
const b={a,_:{clone:x=>({...x})},location:{hash:'#/DeckFormation/quest'},__MAGIA_OFFLINE_DOCUMENT__:true}
b.window=b;vm.createContext(b)
vm.runInContext(u.slice(u.indexOf('function cnFiveOwnedDeck'),u.indexOf('t.prototype.setCurrentDeckType=')),b)
const team={deckType:11,questPositionHelper:5,questEpisodeUserCardId:'five',userCardId5:'five',questPositionId5:5,userPieceId051:'one'}
const tools=new b.t('quest')
assert.equal(tools.cnFiveOwnedHidden(team),'five')
assert.equal(tools.cnFiveOwnedLeader(team),true)
const out=b.cnFiveOwnedStart(team,'quest')
assert.equal(out.userCardId5,undefined);assert.equal(out.userPieceId051,undefined)
assert.equal(team.userPieceId051,'one')
out.questPositionHelper=9;tools.cnFiveOwnedRestore(out,team)
assert.equal(out.userPieceId051,'one');assert.equal(out.questPositionId5,9)
a.questSupportModel=null
assert.equal(tools.cnFiveOwnedSolo(team),true)
m.previewOnly=true;assert.equal(!!tools.cnFiveOwnedSolo(team),false)
assert.equal(tools.cnFiveOwnedSolo({...team,deckType:20}),false)
console.log('PASS Android fifth slot, temporary bench, new position, leader, gear and preview exclusion')
const messages=[],tick=()=>new Promise(r=>setImmediate(r))
let reply,observe,stops=0,removed=0
const host={isConnected:true,style:{},dataset:{},prepend(){},clientHeight:400,clientWidth:630}
const el={set(){}}
class App{
 constructor(){
  this.view={style:{},remove(){},addEventListener(){}}
  this.stage={addChild(){},removeChild(){},addChildAt(){}}
  this.renderer={resize(){},render(){}}
 }
 start(){} stop(){}
}
const context={console,URL,fetch(){},addEventListener(){},devicePixelRatio:2,
 location:{hash:'#/MyPage'},document:{cookie:'',body:{},getElementById(){},addEventListener(){},querySelector:s=>s.includes('live2dArea')?host:null},
 webkit:{messageHandlers:{magiaVoice:{postMessage(msg){messages.push(msg);return msg.op==='stop'?Promise.resolve():new Promise(r=>reply=r)}}}},
 mgStagePacks:{ready:async()=>true,model:async id=>id},mgLocalModels:new Set(),roster:{},
 mgTalk:{attach(){},pref:{scale:100,shift:0},stop(){stops++;context.mgVoice.stop('talk')}},
 MutationObserver:class{constructor(cb){observe=cb}observe(){}},ResizeObserver:class{observe(){}disconnect(){}},
 PIXI:{Application:App,live2d:{config:{},Live2DModel:{from:async()=>({anchor:el,internalModel:{height:500},scale:el,position:el,destroy(){removed++}})}}},
 iosGame:{notice:s=>{throw Error(s)}}
}
context.window=context;vm.createContext(context)
vm.runInContext(read('talk/voice.js'),context)
const begin=entry.indexOf(';(function(){\n const rows=[')
vm.runInContext(entry.slice(begin,entry.indexOf('\n})()',begin)+5),context)
async function run(){
 const c=context
 await c.mgHome.expansion
 const unit=c.mgHome.rows.find(x=>x.models.length>2&&x.models.some(m=>m[0]===x.id+'00'))
 const id=unit.id+'00',alt=unit.models.find(r=>r[0]!==id)[0]
 const sub=c.mgHome.rows.find(r=>r.id!==unit.id).models[0][0]
 c.homeCharacter({id,subId:sub});await tick()
 assert.equal(host.dataset.partner,sub)
 c.mgHome.gameOutfit(alt);await tick()
 assert.equal(host.dataset.partner,undefined)
 assert.equal(c.mgHome.outfit,alt)
 c.mgHome.gameOutfit(id);await tick()
 assert.equal(host.dataset.partner,sub)
 const clip=c.mgVoice.play('vo_char_1001_00_01')
 const before=stops
 host.isConnected=false;observe();observe();observe()
 assert.equal(stops,before+1)
 assert.equal(messages.length,1)
 assert.ok(removed>=4)
 reply('ended');await clip
 c.mgVoice.play('vo_char_1001_00_02','talk')
 c.mgTalk.stop();assert.equal(messages.at(-1).op,'stop');reply('stopped')
 console.log('PASS duo→solo→duo, release on detach, other voice preserved, own voice stopped')
}
run().catch(e=>{console.error(e);process.exitCode=1})
class NodeView{
 constructor(){this.style={};this.children=[];this.nodes={};this.dataset={}}
 append(...args){this.children.push(...args)}
 remove(){this.isConnected=false}
 addEventListener(name,fn){this[name]=fn}
 setAttribute(){}
 attachShadow(){return this}
 querySelector(k){return this.nodes[k]??=new NodeView()}
 replaceChildren(){this.children=[]}
}
async function gallery(){
 const body=new NodeView(),items=Array.from({length:31},(_,i)=>({dataset:{archive:'c'+i,label:'角色'+i,unlocked:'1'}}))
 const gallery={location:{hash:'#/CharaCollection',pathname:'/magica/index.html'},document:{
   cookie:'',body,createElement:()=>new NodeView(),querySelectorAll:()=>items,getElementById(){},addEventListener(){}
 },mgArt97:{choose(){}},addEventListener(){},removeEventListener(){},AbortController,
 fetch:async url=>({ok:true,arrayBuffer:async()=>read(url.slice(8)).length}),
 AudioContext:class{
   constructor(){this.state='running'}
   createGain(){return {connect(){},gain:{setTargetAtTime(){}}}}
   createAnalyser(){return {connect(){},getFloatTimeDomainData(){}}}
   createBufferSource(){return {start(){},connect(){},stop(){},disconnect(){}}}
   async decodeAudioData(){return {duration:90}}
 }}
 gallery.window=gallery;vm.createContext(gallery)
 const mark=entry.indexOf('window.mg97={')
 vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',mark),entry.indexOf('})()',mark)+4).replace('window.mg97={','window.mg97={browse,'),gallery)
 const go=()=>{gallery.mg97.browse();return body.children.at(-1).children}
 const [head,content,footer]=go()
 head.children[0].value='角色';head.children[0].oninput()
 footer.children[2].onclick()
 content.scrollTop=38;content.scroll()
 const [again,body2,footer2]=go()
 assert.equal(again.children[0].value,'角色')
 assert.equal(body2.scrollTop,38)
 assert.ok(footer2.children[1].textContent.includes('2 / 3'))
 gallery.location.hash='#/PieceCollection'
 assert.equal(go()[0].children[0].value,'')
 console.log('PASS archive search, page, scroll restore and per-route separation')
 vm.runInContext(read('music/player.js'),gallery)
 const music=gallery.mgMusic
 music.command('game:100,bgm00_system01');await tick()
 assert.equal(music.inspect().status,'播放中')
 music.panel()
 const buttons=body.children.at(-1).querySelector('nav').children
 buttons[1].onclick();await tick()
 assert.equal(music.inspect().id,'bgm00_system02')
 buttons.at(-1).onclick();await tick()
 assert.equal(music.inspect().id,'bgm00_system01')
 assert.equal(music.inspect().status,'播放中')
 console.log('PASS original two track requests and preview close restores game BGM')
}
gallery().catch(e=>{console.error(e);process.exitCode=1})
