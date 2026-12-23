const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(process.argv[2]+'/collection.js','utf8')
const start=src.indexOf('let watchingAAC='),end=src.indexOf('async function refresh()',start)
assert.ok(start>=0&&end>start)
const elements={status:{},progress:{}},actions=[],calls=[]
const box={$:k=>elements[k],action:(n,f)=>actions.push([n,f]),invoke:(...a)=>calls.push(a)}
vm.createContext(box)
vm.runInContext(src.slice(start,end)+';this.watch=()=>watchingAAC',box)
function render(phase,key='12'){
 actions.length=0
 box.renderAAC(key,{ready:true,aac:{phase,done:14,total:105,skip:3}})
}
render('running')
assert.equal(box.watch(),true)
assert.match(elements.status.textContent,/14\/105 · 已转 11 · 跳过 3/)
assert.equal(elements.progress.value,14)
actions[0][1]('12')
for(const phase of ['paused','space']){
 render(phase,'13')
 assert.equal(box.watch(),false)
 actions[0][1]('13')
}
assert.deepEqual(calls,[['12','aacPause'],['13','aacResume'],['13','aacResume']])
render('done');assert.equal(actions.length,0);assert.equal(box.watch(),false)
render('index');assert.equal(box.watch(),true)
render('running','5');assert.equal(actions.length,0);assert.equal(box.watch(),false)
console.log('PASS conversion progress, pause, resume, storage and non-voice pack separation')
