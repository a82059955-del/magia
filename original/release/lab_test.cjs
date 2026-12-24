const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const root=process.argv[2],engine=fs.readFileSync(path.join(root,'engine.js'),'utf8')
const {profileStore,P,decode,setupGame,S}=Function('return '+engine.split('async function run(){')[0]+'return {profileStore,P:require("./profiles"),decode,setupGame,S:require("./session")}})()')()
const bytes=fs.readFileSync(path.join(root,'master.bin')),catalog=decode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
let file='',full=false,exported
async function io(op,slot,value){
 assert.equal(slot,'auto')
 if(op==='read')return file
 if(full)throw Error('disk full')
 assert.ok(value.length>=100&&value.length<=40*1024*1024)
 file=value
}
global.window={webkit:{messageHandlers:{magiaSaves:{postMessage:({op,slot,value})=>io(op,slot,value)}}},mg97:{saved(){},failed(){},response(){}}}
global.document={body:{append(x){if(x.readOnly)exported=x.value}},getElementById(){},createElement(){return {style:{},remove(){},focus(){},select(){}}}}
async function run(){
 const start=()=>profileStore(P,catalog,io)
 const game=async()=>{
   const session=await setupGame(P,S,catalog)
   assert.equal(session.dispatch('GET','/magica/api/page/MyPage',{value:[]}).status,200)
   await window.iosGame.flush()
   await window.iosGame.backup()
   assert.ok(await window.iosGame.info())
   return window.iosGame.state().gameUser.level
 }
 assert.equal(await game(),100)
 const a=await start()
 await a.exportFile('legacy')
 for(const [name,level] of [['new',1],['full',100],['progress',100]]){
   await a.add(name,name)
   assert.equal(await (await start()).gameIO('read','backup'),'')
   assert.equal(await game(),level)
 }
 await a.add('copy','import',exported)
 assert.equal(await (await start()).gameIO('read','auto'),exported)
 const previous=file
 full=true
 await assert.rejects(a.select('legacy'),/disk full/)
 assert.equal(file,previous)
 full=false
 await a.select('legacy')
 assert.equal(await game(),100)
 console.log('PASS lab native slot constraints, presets, backups, export/import, failed switch')
}
run().catch(e=>{console.error(e);process.exitCode=1})
