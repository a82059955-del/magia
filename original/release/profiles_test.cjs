const fs=require('node:fs'),assert=require('node:assert/strict')
const path=require('node:path'),root=process.argv[2]
const src=fs.readFileSync(path.join(root,'engine.js'),'utf8')
new Function(src)
const {profileStore,P,setupGame,S:SESSION,decode}=Function('return '+src.split('async function run(){')[0]+'return {profileStore,setupGame,S:require("./session"),P:require("./profiles"),decode}})()')()
const buf=fs.readFileSync(path.join(root,'master.bin'))
const catalog=decode(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length))
async function main(){
 const slots=new Map()
 let fail=''
 async function io(op,k,v){
   if(op==='read')return slots.get(k)??''
   if(k===fail)throw Error('disk full')
   slots.set(k,v)
 }
 const launch=()=>profileStore(P,catalog,io)
 const a=await launch()
 const m=new Map(),store=P.createStore({get:k=>m.get(k)??null,set(k,v){m.set(k,v);return true},list:()=>JSON.stringify([...m.keys()])})
 store.save('progress',P.createInitial(catalog,'progress',Date.now()),0)
 store.select('progress')
 const old=JSON.stringify({format:1,records:[...m],reading:{scene:123}})
 slots.set('auto',old);slots.set('backup',old)
 assert.equal(await a.read('legacy'),old)
 for(const [type,kind,level] of [['new','new',1],['progress','imported-progress',100],['full','full-unlock',100]]){
   await a.add(type,type)
   const b=await launch(),value=await b.gameIO('read','auto')
   const records=new Map(JSON.parse(value).records)
   const p=P.createStore({get:k=>records.get(k)??null,list:()=>JSON.stringify([...records.keys()])}).load('progress').profile
   assert.equal(p.kind,kind);assert.equal(p.state.gameUser.level,level)
   global.window={webkit:{messageHandlers:{magiaSaves:{postMessage:({op,slot,value})=>io(op,slot,value)}}},mg97:{saved(){},failed(){},response(){}}}
   global.document={getElementById(){},createElement(){return {style:{},remove(){}}}}
   const session=await setupGame(P,SESSION,catalog)
   const page=session.dispatch('GET','/magica/api/page/MyPage',{value:[]})
   assert.equal(page.status,200,kind)
   await window.iosGame.flush()
   assert.equal(await b.gameIO('read','backup'),'')
   await b.gameIO('write','backup',value)
   assert.equal(await b.gameIO('read','backup'),value)
 }
 await a.exportFile('legacy')
 assert.equal(slots.get('export'),old)
 await a.add('导入','import',slots.get('export'))
 assert.equal(await (await launch()).gameIO('read','auto'),old)
 const active=a.db.active
 await assert.rejects(a.add('损坏','import','{"format":1,"records":[]}'))
 await assert.rejects(a.add('损坏','import','{'))
 await assert.rejects(a.archive(active))
 await a.rename(active,'副本')
 await a.archive('legacy');await assert.rejects(a.select('legacy'));await a.archive('legacy')
 fail='profiles'
 await assert.rejects(a.select('legacy'),/disk full/)
 await assert.rejects(a.add('中断','new'),/disk full/)
 assert.equal((await launch()).db.active,active)
 assert.equal(slots.get('auto'),old);assert.equal(slots.get('backup'),old)
 fail=''
 await a.select('legacy')
 assert.equal(await (await launch()).gameIO('read','auto'),old)
 slots.set('profiles','{}')
 await assert.rejects(launch())
 console.log('PASS presets, restart, isolated backups, migration, archive, interrupted writes, corrupt input')
}
main().catch(e=>{console.error(e);process.exitCode=1})
