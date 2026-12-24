// Selection should neither enter a quest nor mutate a pending record.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync(process.argv[2]+'/entry.js','utf8')
const end=source.indexOf('window.mgQuest101={')
const code=source.slice(source.lastIndexOf(';(()=>{',end),source.indexOf('})()',end)+4)
class View{
 constructor(){this.style={};this.children=[]}
 set innerHTML(s){this.firstChild=new View();this.firstChild.firstChild=new View()}
 append(c){this.children.push(c)}
 addEventListener(){}
}
async function test(){
 for(const scenario of ['stale','valid','paid','scene','missing','disabled']){
  const row={questBattleId:1011011,userQuestBattleResultId:'ok',preparationOnly:scenario!=='paid',scene0StoryOnly:scenario==='scene'}
  let panel,fail=true,writes=0,moves=[]
  const c={location:{hash:'#/FormationQuest',replace:url=>moves.push(url)},
   webkit:scenario==='disabled'?{}:{messageHandlers:{magiaPacks:{}}},
   document:{getElementById(){},createElement:()=>new View(),body:{append:v=>panel=v}},
   iosGame:{checkPreparation:()=>scenario==='missing'?null:row,canCancelPreparation:r=>!!r?.preparationOnly,
    ordinaryPaid:()=>scenario==='paid',async flush(){writes++;if(fail)throw Error('disk')}}}
  c.window=c;vm.runInNewContext(code,c)
  assert.equal(c.mgQuest101.command('game:271,'+JSON.stringify({questId:scenario==='stale'?'other':'ok'})),true)
  const button=panel.firstChild.children.find(x=>x.textContent==='查看战斗资源')
  if(scenario!=='valid'){assert.equal(button,undefined);continue}
  assert.ok(button)
  const click=()=>button.onclick({stopPropagation(){}})
  await click();assert.equal(writes,1);assert.equal(moves.length,0)
  fail=false;await Promise.all([click(),click()])
  assert.equal(writes,2);assert.deepEqual(moves,['/magica/collection.html#battlePacks'])
 }
 console.log('PASS battle pack link: save failure, retry, duplicate tap and ineligible states')
}
test().catch(e=>{console.error(e);process.exitCode=1})
