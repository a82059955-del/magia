// CI without the private game pack: exercise the persistence boundary.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const create=Function(fs.readFileSync(path.join(__dirname,'profiles_ui.js'),'utf8')+';return profileStore')()
const P={createStore:io=>({load:()=>JSON.parse(io.get('snapshot'))})}
const map=new Map(),sample=JSON.stringify({format:1,records:[['snapshot',JSON.stringify({profile:{state:{gameUser:{level:1}}}})]]})
let fail=''
async function io(op,key,v){
 if(op==='read')return map.get(key)||''
 if(key===fail)throw Error('disk full')
 map.set(key,v)
}
;(async()=>{
 map.set('auto',sample)
 const store=await create(P,{},io)
 await store.add('A','import',sample)
 const other=await create(P,{},io)
 await other.gameIO('write','backup',sample)
 assert.equal(await store.gameIO('read','backup'),'')
 assert.equal(await other.gameIO('read','backup'),sample)
 fail='profiles'
 await assert.rejects(other.select('legacy'),/disk full/)
 assert.equal((await create(P,{},io)).db.active,other.db.active)
 await assert.rejects(other.add('B','import','{}'))
 assert.equal(map.get('auto'),sample)
 console.log('PASS independent backup and interrupted profile switch')
})().catch(e=>{console.error(e);process.exitCode=1})
