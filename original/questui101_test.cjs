// Run the bundled Android command sender, iOS command bridge and dialogue handlers together.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const dir=process.argv[2],entry=fs.readFileSync(dir+'/entry.js','utf8')
let panel,last,callback,stored,fail=false,removed=0,native
class View{
 constructor(){this.children=[];this.nodes={};this.dataset={};this.style={};this.classList={contains:()=>false}}
 set innerHTML(v){this.firstChild=new View();this.firstChild.firstChild=new View()}
 append(...items){this.children.push(...items)}
 replaceChildren(){this.children=[]}
 querySelector(s){return this.nodes[s]??=new View()}
 querySelectorAll(){return []}
 addEventListener(name,f){this[name]=f}
 closest(){return this}
 remove(){panel=null}
}
const row={userQuestBattleResultId:'q1',questBattleId:1011011,preparationOnly:true}
const box={console,setTimeout,clearTimeout,webkit:{},calls:[],
 location:{hash:'#/FormationQuest',replace:s=>last=s},
 document:{cookie:'',createElement:()=>new View(),getElementById:id=>panel?.id===id?panel:null,body:{append:x=>panel=x}},
 makeAdvStage:()=>({back(){},draw(){},destroy(){}}),
 advLoad:async path=>({ok:true,json:()=>JSON.parse(fs.readFileSync(dir+path.slice(7),'utf8'))}),
 iosGame:{checkPreparation:()=>row,canCancelPreparation:r=>r.preparationOnly,
 cancelPreparation:id=>{assert.equal(id,'q1');removed++},async flush(){if(fail)throw Error('disk full')}},
 nativeCallback:x=>callback=x,saveDataCallback:x=>stored=x,
 define:(deps,fn)=>{native=fn({}, {}, {ua:{android:false}})}}
box.window=box;vm.createContext(box)
for(const k of ['mg99','mgReading','mgQuest101']){
 const i=entry.indexOf('window.'+k+'={')
 vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',i),entry.indexOf('})()',i)+4),box)
}
vm.runInContext(entry.slice(entry.indexOf('function gameCommand(c)'),entry.indexOf('if(!window.webkit)')),box)
vm.runInContext(entry.slice(entry.indexOf('let advIndex,advAliases'),entry.indexOf('\n;(function()',entry.indexOf('async function showStory'))),box)
vm.runInContext(fs.readFileSync(dir+'/js/_common/nativeCommand.js','utf8'),box)
async function run(){
 native.startQuest('q0')
 assert.equal(panel.firstChild.children.length,1)
 panel=null
 // New document after returning to home.
 const i=entry.indexOf('window.mgQuest101={')
 vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',i),entry.indexOf('})()',i)+4),box)
 native.startQuest('q1')
 const cancel=panel.firstChild.children[1],click=()=>cancel.onclick({stopPropagation(){}})
 fail=true;await Promise.all([click(),click()])
 assert.equal(removed,1);assert.equal(last,undefined)
 fail=false;await click();assert.equal(removed,1);assert.ok(last.endsWith('#/MainQuest'))
 panel=null;last=undefined
 box.location.hash='#/TopPage';native.checkQuestStored()
 await new Promise(r=>setTimeout(r,15));assert.equal(stored,null)
 box.location.hash='#/StoryCollection'
 const exit=()=>panel.click({stopPropagation(){},target:panel.querySelector('.exit')})
 const loading=box.showStory({storyId:'not-in-index'})
 await exit();await loading
 assert.equal(callback,undefined);assert.equal(last,undefined)
 fail=true;await exit();assert.equal(last,undefined)
 fail=false;await exit();assert.ok(last.endsWith('#/StoryCollection'));assert.equal(callback,undefined)
 panel=null
 await box.showStory({storyId:'101101-1',canSkip:true})
 await exit();assert.equal(callback.isSkipped,true)
 console.log('PASS actual Android startQuest, incorrect ID, double tap, failed write, retry, TopPage, missing story vs explicit skip')
}
run().catch(e=>{console.error(e);process.exitCode=1})
