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
async function test(){
 const opt={storyId:'103401-1_iTr7I',canSkip:true,canSave:true}
 await box.showStory(opt)
 const first=q('p').textContent
 assert.ok(first)
 click('.next');click('.next')
 const line=q('p').textContent
 click('.bookmark');await tick()
 assert.equal(point.id,opt.storyId)
 assert.ok(last.isSaved)
 box.mgReading.command('game:264');await tick()
 assert.equal(q('p').textContent,line)
 for(let n=0;n<500&&panel;n++){
   if(!q('aside').hidden)click(q('aside').children[0])
   else click('.next')
 }
 assert.ok(!panel)
 assert.equal(last.isSkipped,false)
 assert.equal(point,null)
 await box.showStory(opt)
 assert.equal(q('p').textContent,first)
 click('.exit');assert.equal(last.isSkipped,true)
 box.location.hash='#/QuestStoryOnly'
 await box.showStory(opt)
 assert.equal(q('.bookmark').hidden,true)
 click('.exit')
 last=null;let leaving=false
 box.mgQuest101={leave:async()=>{leaving=true}}
 box.advLoad=async()=>({ok:false})
 await box.showStory(opt)
 assert.equal(q('.exit').textContent,'返回')
 click('.exit');await tick()
 assert.equal(last,null);assert.equal(leaving,true)
 console.log('PASS 103401-1_iTr7I save, resume, read to end, reopen, deliberate skip, no quest bookmark, missing resource')
}
test().catch(e=>{console.error(e);process.exitCode=1})
