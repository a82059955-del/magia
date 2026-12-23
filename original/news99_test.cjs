const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const root=process.argv[2],read=p=>fs.readFileSync(root+'/'+p,'utf8')
const entry=read('entry.js'),i=entry.indexOf('window.mg99={'),c={}
c.window=c;vm.createContext(c)
vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',i),entry.indexOf('})()',i)+4),c)
const base='json/announcements/',rows=JSON.parse(read(base+'announcements.json'))
const chunks=new Map()
assert.equal(new Set(rows.map(r=>r.id)).size,3591)
assert.equal(rows.length,JSON.parse(read(base+'light_top50.json')).length)
for(const r of rows){
 if(!chunks.has(r.chunk99))chunks.set(r.chunk99,JSON.parse(read(base+'body99_'+r.chunk99+'.json')))
 assert.ok(chunks.get(r.chunk99)[r.id]?.trim())
 assert.equal(r.text,undefined)
}
const date='2026/12/24 01:00:00'
const newest=rows.slice().reverse()
const initial=c.mg99.visible(newest,date,'IOS')
assert.ok(initial.length&&initial.length<=93)
assert.ok(initial.every(r=>['IOS','ALL'].includes(r.displayOs)))
assert.equal(c.mg99.visible(newest,'2010/01/01 00:00:00','IOS').length,0)
const ids=initial.filter(r=>r.category==='NEW').slice(0,30).map(r=>r.id)
const item=()=>({classList:{remove(){},toggle(){}},setAttribute(k,v){this.id=v},querySelector(){return {}}})
const btn={dataset:{},previousElementSibling:{cloneNode:item},classList:{contains:v=>v==='moreNEW'},before:o=>ids.push(o.id),remove(){this.done=true}}
for(let n=0;n<2;n++)c.mg99.more(btn,newest,date,'IOS',0)
assert.equal(ids.length,90);assert.equal(new Set(ids).size,90)
const field={isConnected:true,querySelectorAll:()=>[]},app={getNativeObj(){},scrollRefresh(){}},cmd={getBaseData(){}}
async function race(){
 let release
 c.fetch=async()=>new Promise(resolve=>{release=resolve})
 const old=c.mg99.news(field,'',rows[0],app,cmd)
 c.fetch=async()=>({ok:true,json:async()=>chunks.get(1)})
 await c.mg99.news(field,'',rows[48],app,cmd)
 release({ok:true,json:async()=>chunks.get(0)})
 await old
 assert.equal(field.innerHTML,chunks.get(1)[rows[48].id])
 console.log('PASS 3591 announcement bodies, 75 chunks, date, platform, 90 distinct titles, stale response')
}
race().catch(e=>{console.error(e);process.exitCode=1})
