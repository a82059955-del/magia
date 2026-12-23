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
const scene={questBattleId:10420101,sectionId:104201,questBattleType:'NONE',sceneZeroStoryIds:'902101-010,902101-020,902101-030,902101-040,902101-050,902101-060'}
const app={storage:{userSectionList:{findWhere:({sectionId})=>sectionId===scene.sectionId?{toJSON:()=>({sectionId})}:null}},responseSetStorage(){}}
const command=box.mgQuest101
const click=b=>b.onclick({stopPropagation(){}})
let paid=0,changes,unlock,notes=[]
box.require=()=>app
box.addEventListener=(k,fn)=>{if(k==='hashchange')changes=fn}
box.setTimeout=(fn,n)=>{assert.equal(n,850);unlock=fn}
Object.assign(box.iosGame,{
 notice:x=>notes.push(x),
 ordinaryPaid:r=>r?.canAbandon,
 abandonPaid(id,q,e,confirm){
  assert.deepEqual([id,q,e,confirm],['q1',1011011,0,true])
  paid++
 },
 resumeScene(id,q,prep){
  assert.deepEqual([id,q,prep],['scene',scene.questBattleId,true])
  return {userQuestBattleResultList:[{questBattle:scene}]}
 }
})
async function run(){
 box.location.hash='#/MyPage'
 Object.assign(row,{preparationOnly:false,canAbandon:true,usedAp:5,recoveryEpoch:0})
 command.bind()
 const buttons=()=>panel.firstChild.children
 await click(buttons()[0])
 assert.equal(paid,0)
 changes()
 const exit=buttons()[1]
 assert.equal(exit.textContent,'退出本场')
 await click(exit);await click(exit)
 assert.equal(paid,0);assert.equal(exit.disabled,true)
 unlock();fail=true;await click(exit)
 assert.equal(paid,1);assert.equal(exit.textContent,'重试保存');assert.equal(last,undefined)
 fail=false;await click(exit)
 assert.equal(paid,1);assert.ok(last.endsWith('#/MyPage'))
 console.log('PASS retain, explicit confirmation, rapid tap guard, retry save without repeat exit')
 const i=entry.indexOf('window.mgQuest101={')
 vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',i),entry.indexOf('})()',i)+4),box)
 Object.assign(row,{userQuestBattleResultId:'scene',questBattleId:scene.questBattleId,scene0StoryOnly:true,preparationOnly:true,canAbandon:false})
 box.mgQuest101.bind()
 assert.equal(buttons().length,3)
 await click(buttons()[1])
 assert.equal(box.location.href,'#/QuestStoryOnly')
 assert.equal(app.questStoryOnlyModel.questBattleModel,scene)
 box.location.hash='#/QuestStoryOnly'
 let n=0,parts=[],reads=0
 const load=box.advLoad
 box.advLoad=async path=>{reads++;return load(path)}
 const k={getIsScene0Info:()=>({isScene0:true})}
 app.playStory=arg=>{parts.push(arg.storyId);if(parts.length<6)arg.callback()}
 box.define=(deps,fn)=>{box.reader=fn({}, {},app,{}, {},{},k)}
 vm.runInContext(read('js/quest/QuestStoryOnly.js'),box)
 box.reader.init()
 await new Promise(resolve=>setImmediate(resolve))
 assert.deepEqual(parts,scene.sceneZeroStoryIds.split(','))
 assert.equal(reads,2)
 for(const id of ['914101-030','914101-032','902113-020_homura']){
  const model=app.questStoryOnlyModel={questBattleModel:{...scene,sceneZeroStoryIds:'902101-010,'+id}}
  await command.storyReady(model,()=>n++)
  assert.equal(n,0);assert.equal(box.location.href,'#/Scene0Top')
  assert.ok(notes.at(-1).includes(id))
 }
 const old=app.questStoryOnlyModel={questBattleModel:scene}
 const waiting=command.storyReady(old,()=>n++)
 app.questStoryOnlyModel=null;await waiting
 assert.equal(n,0)
 await command.storyReady({questBattleModel:{startStory:'103401-1'}},()=>n++)
 assert.equal(n,1)
 console.log('PASS Android QuestStoryOnly six-part order, cached chunk, missing scripts, stale page, non-Scene0 routing')
}
run().catch(e=>{console.error(e);process.exitCode=1})
function read(path){return fs.readFileSync(dir+'/'+path,'utf8')}
