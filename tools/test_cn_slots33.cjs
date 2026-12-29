// node tools/test_cn_slots33.cjs <web engine.js> <master.bin>
const fs=require('node:fs'),assert=require('node:assert/strict')
const src=fs.readFileSync(process.argv[2],'utf8').split('async function run(){')[0]
const {P,decode,S}=Function('return '+src+'return {P:require("./profiles"),S:require("./session"),decode}})()')()
const cat=decode(Uint8Array.from(fs.readFileSync(process.argv[3])).buffer)
const hub=Function(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaSlots.js','utf8')+';return slots33')()
const db=new Map()
let rev='',pack,now=Date.UTC(2026,11,1),fail=false,old={}
async function send(op,b={}){
 if(op==='rev')return rev
 if(op==='get')return db.get(b.slot)||''
 if(op==='legacy')return old
 if(op==='commit'){
   if(fail||b.rev!==rev)throw Error('conflict')
   for(const [k,v] of Object.entries(b.values))db.set(k,v)
   return rev=String(+rev+1)
 }
 if(op==='export'){pack=b;return true}
 if(op==='import')return pack
 throw Error(op)
}
const boot=(legacy={})=>hub(P,cat,send,async()=>legacy,()=>now)
;(async()=>{
 let h=await boot()
 const auto=await h.bind()('read','auto')
 const base=h.list().active
 assert.equal((await h.profile()).kind,'imported-progress')
 await h.manage('clock',{input:'2024-06-08T12:00:00'})
 const historical=await h.bind()('read','auto')
 const rows=new Map(JSON.parse(historical).records)
 const store=P.createStore({get:k=>rows.get(k)??null,set(k,v){rows.set(k,v);return true},list:()=>JSON.stringify([...rows.keys()])})
 const service=S.create({store,catalogs:{progress:cat},now:()=>now})
 const page=()=>service.dispatch('GET','/magica/api/page/GachaTop','{}').body
 const first=page()
 assert.equal(first.resultCode,'success')
 assert.equal(first.currentTime,'2024/06/08 12:00:00')
 now+=86400000
 assert.equal(page().currentTime,'2024/06/09 12:00:00')
 await h.manage('backup')
 await h.manage('clock',{})
 await h.manage('restoreBackup')
 assert.equal(await h.bind()('read','auto'),historical)
 await assert.rejects(h.manage('clock',{input:'2024-08-01T12:00:00'}))
 await h.manage('copy',{name:'副本'})
 await h.manage('clock',{})
 assert.equal((await h.profile()).contentClock,undefined)
 await h.manage('select',{id:base})
 assert.equal((await h.profile()).contentClock.anchor,Date.UTC(2024,5,8,12))
 await h.manage('reset')
 await h.manage('restore')
 assert.equal(await h.bind()('read','auto'),historical)
 for(const template of ['progress','full','new']){
   await h.manage('new',{name:template,template})
   await h.manage('export')
   assert.equal(pack.preset,template)
   if(process.argv[4]){
     const rows=new Map(Object.entries(pack.files).filter(([k])=>k.startsWith("state/")).map(([k,v])=>[k.slice(6,-5),v]))
     const android=require(process.argv[4]).createStore({get:k=>rows.get(k)??null,list:()=>JSON.stringify([...rows.keys()]),set(k,v){rows.set(k,v);return true}})
     assert.equal(android.selected(),template)
     assert.deepEqual(android.load(template).profile,await h.profile())
   }
   const before=await h.profile()
   await h.manage('import')
   assert.deepEqual(await h.profile(),before)
   console.log(template,'roundtrip ok')
 }
 await h.manage('snapshot')
 assert(pack.raw)
 await h.manage('import')
 const before=new Map(db)
 pack={raw:'{"format":1,"records":[]}'}
 await assert.rejects(h.manage('import'))
 assert.deepEqual(db,before)
 fail=true
 await assert.rejects(h.manage('copy',{name:'failed'}))
 assert.deepEqual(db,before)
 fail=false
 let stale=await boot()
 await h.manage('rename',{name:'ok'})
 await assert.rejects(stale.manage('rename',{name:'bad'}))
 db.clear();rev='';old={auto}
 h=await boot({auto:historical})
 assert.equal(h.list().items.length,2)
 assert.equal(await h.bind()('read','auto'),historical)
 assert.equal(await (await boot()).bind()('read','auto'),historical)
 console.log('migration, CAS, reset, copy, clock and rollback passed')
})().catch(e=>{console.error(e);process.exitCode=1})
