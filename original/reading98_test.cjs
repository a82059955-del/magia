// Exercise packaged entry.js against a minimal DOM, with real extracted game scripts.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const dir=process.argv[2],entry=fs.readFileSync(dir+'/entry.js','utf8')
let panel,point,last,reply,fail=false
const local=new Map(),voices=[]
class View{
 constructor(){this.children=[];this.nodes={};this.dataset={};this.style={};this.classList={contains:()=>false}}
 append(...items){this.children.push(...items)}
 replaceChildren(){this.children=[]}
 querySelector(s){return this.nodes[s]??=new View()}
 querySelectorAll(){return []}
 addEventListener(name,f){this[name]=f}
 closest(){return this}
 hasAttribute(n){return n==='data-n'&&this.dataset.n!=null}
 remove(){panel=null}
}
View.prototype.classList=null
const box={console,location:{hash:'#/StoryCollection'},setTimeout,clearTimeout,
 localStorage:{getItem:k=>local.get(k)??null,setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)},
 document:{createElement:()=>new View(),createTextNode:s=>s,getElementById:()=>panel,body:{append:x=>{panel=x}}},
 makeAdvStage:()=>({back(){},draw(){},destroy(){}}),mgVoice:{stop(){},play(v){voices.push(v)}},
 advLoad:async path=>({ok:true,json:()=>JSON.parse(fs.readFileSync(dir+path.slice(7),'utf8'))}),
 iosGame:{reading:()=>point,async saveReading(x){if(fail)throw Error('disk full');point=x}},
 nativeCallback:x=>{last=x},saveDataCallback:x=>{reply=x}}
box.document.cookie='';box.window=box;vm.createContext(box)
const client=entry.indexOf("window.mg99={")
if(client>0)vm.runInContext(entry.slice(entry.lastIndexOf(";(()=>{",client),entry.indexOf("})()",client)+4),box)
const i=entry.indexOf('window.mgReading={')
vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',i),entry.indexOf('})()',i)+4),box)
vm.runInContext(entry.slice(entry.indexOf('let advIndex,advAliases'),entry.indexOf('\n;(function()',entry.indexOf('async function showStory'))),box)
const tick=()=>new Promise(r=>setTimeout(r,12)),q=s=>panel.querySelector(s)
function click(s){panel.click({stopPropagation(){},target:typeof s==='string'?q(s):s})}
async function resume(){
 local.clear();reply=null
 assert.equal(box.mgReading.command('game:27,saveDataCallback'),true);await tick()
 assert.equal(reply.storyId,'101103-10')
 assert.equal(local.get('storedStoryIds'),'101103-10:000001-1')
 assert.equal(box.mgReading.command('game:264'),true);await tick()
}
async function run(){
 const opt={storyId:'101103-10',canSave:true,queue98:'101103-10:000001-1',voice98:'section_101103'}
 await box.showStory(opt)
 assert.equal(q('.bookmark').hidden,false)
 for(let n=0;n<82;n++)click('.next')
 assert.equal(q('aside').children.length,1)
 fail=true;click('.bookmark');await tick();assert.ok(panel);assert.equal(point,undefined)
 fail=false;click('.bookmark');await tick();assert.equal(last.isSaved,true);assert.equal(point.i,82)
 await resume();click(q('aside').children[0])
 assert.equal(voices.at(-1)[0],'vo_kyube_0001_17')
 click('.bookmark');await tick();assert.equal(point.g,'group_2')
 await resume();assert.equal(voices.at(-1)[0],'vo_kyube_0001_17')
 click('.log')
 const button=q('aside').children.at(-1).children[1]
 button.onclick({stopPropagation(){}});assert.equal(voices.at(-1)[0],'vo_kyube_0001_17')
 click('.log');click('.prev');assert.equal(q('aside').children.length,1)
 click(q('aside').children[0]);click('.next');click('.next')
 assert.equal(point,null);assert.equal(last.isSkipped,false)
 box.location.hash='#/QuestBattleSelect';await box.showStory(opt)
 assert.equal(q('.bookmark').hidden,true)
 assert.equal(box.mgReading.command('game:264'),false)
 assert.equal(box.mgReading.restore({group_1:[]},{...opt,id:opt.storyId,g:'group_1',i:4,path:[],answers:[]}),false)
 console.log('PASS 101103-10 branch, failed write, 2 resumes, voice log replay, rewind, finish, quest exclusion')
}
run().catch(e=>{console.error(e);process.exitCode=1})
// Run the original middlePlayBtn handler in both continuous and single modes.
const src=fs.readFileSync(dir+'/js/collection/StoryCollection.js','utf8')
const handler=src.slice(src.indexOf('middlePlayBtn:function')+14,src.indexOf(',continuousPlayBtn:function'))
const flatten=src.slice(src.indexOf('w=function(a){a=a.replace')+2,src.indexOf(';return{needModelIdObj:'))
for(const continuous of [false,true]){
 let callback,queued,started=0
 const ctx={C:'101103-10',l:continuous,f:{each:(a,fn)=>a.forEach(fn)},window:{},setTimeout(){},
  b:{isScrolled:()=>false,preNativeFadeIn:f=>f(),removeClassId(){}},
  h:{startStoredStory:()=>started++},x:a=>queued=[...a],
  localStorage:{getItem:k=>k==='storedStoryIds'?'prev,101103-10,second:next':null,removeItem(){}},
  $:()=>({off(){},on:(k,f)=>callback=f})}
 vm.createContext(ctx)
 vm.runInContext('var w='+flatten+';var go=('+handler+');',ctx)
 ctx.go({preventDefault(){},currentTarget:{classList:{contains:()=>true}}})
 assert.equal(started,1);callback(null,{isSkipped:false})
 assert.deepEqual(queued,continuous?['second','next']:['second'])
}
console.log('PASS original middlePlayBtn queue with continuous mode on and off')
