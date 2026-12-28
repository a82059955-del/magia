// node tools/test_cn_v25.cjs <staged www/magica> [extracted model + atlas JSON]
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const js=fs.readFileSync(process.argv[2]+'/entry.js','utf8')
const sent=[],events={},actors=[],timers=new Map(),frames=[],parts=[],styles=new Set()
let reply,callback,tick=0,completed=0,canvas
class Matrix {
 constructor(a=[1,0,0,1,0,0]){[this.a,this.b,this.c,this.d,this.e,this.f]=a}
 multiply({a,b,c,d,e,f}){return new Matrix([this.a*a+this.c*b,this.b*a+this.d*b,this.a*c+this.c*d,this.b*c+this.d*d,this.a*e+this.c*f+this.e,this.b*e+this.d*f+this.f])}
}
const ctx=new Proxy({drawImage(...v){assert(v.slice(1).every(Number.isFinite));parts.push(v)},
 transform(...v){assert(v.every(Number.isFinite))}},{get:(o,k)=>o[k]||(()=>{})})
const div={one(k,f){callback=f},off(){callback=null},trigger(){completed++}}
const loc={origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:'#/SubQuest',href:'page'}
const c={location:loc,document:{head:{append(el){styles.add(el);el.isConnected=true}},
 createElement(){return {style:{},getContext:()=>ctx,remove(){this.isConnected=false;styles.delete(this)}}},
 getElementById:()=>({append(el){canvas=el;el.isConnected=true}}),addEventListener(){}},
 addEventListener:(k,f)=>events[k]=f,MutationObserver:class{observe(){}},navigator:{},
 setTimeout(f,n){timers.set(++tick,[f,n]);return tick},clearTimeout(n){timers.delete(n)},
 $:()=>div,gameCommand:s=>sent.push(s),mg99:{show:d=>actors.push(d.id),clear(){}},
 webkit:{messageHandlers:{gameCommand:{postMessage:s=>sent.push(s)},magiaPacks:{postMessage:()=>new Promise(r=>reply=r)}}},
 requestAnimationFrame:f=>frames.push(f),cancelAnimationFrame(){},DOMMatrix:Matrix,Image:class{set src(v){this.onload()}}}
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
 const mini='game:430,{"id":"302100","x":400,"y":390}'
 const basic={x:0,y:0,cX:1,cY:1,kX:0,kY:0}
 const sample=process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3])):{
  model:{armature_data:[{bone_data:[{...basic,name:'root',dI:0,display_data:[{name:'a.png',skin_data:[basic]}]}]}],
   texture_data:[],animation_data:[{mov_data:[{name:'stance',dr:21,mov_bone_data:[]}]}]},
  frames:{'a.png':{x:0,y:0,width:4,height:4,offsetX:0,offsetY:0,originalWidth:4,originalHeight:4}}}
 c.cmd(mini);await flush();c.cmd('game:431');reply(sample);await flush();assert(!canvas)
 c.cmd(mini);await flush();reply(sample);await flush();frames.shift()(0);frames.shift()(200)
 assert(parts.length>=2);assert(!sent.some(s=>s.startsWith('game:430')))
 c.cmd('game:431');assert(!canvas.isConnected)
 console.log('V25 branch transitions, callbacks, SD parts:',parts.length)
})().catch(e=>{console.error(e);process.exitCode=1})
