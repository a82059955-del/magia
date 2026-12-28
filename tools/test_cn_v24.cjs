// Run against staged www/magica.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const js=fs.readFileSync(process.argv[2]+'/entry.js','utf8')
const pending=[],sent=[],events={},log=[]
const c={location:{hash:'#/ShopTop'},document:{head:{append(s){s.isConnected=true}},createElement(){return {remove(){}}}},
  addEventListener:(name,f)=>events[name]=f,__mgDisplay20(m){sent.push(m);return true},
  __mgStory18:(...x)=>log.push(x),mg99:{prefs:()=>({voice:true})},
  webkit:{messageHandlers:{magiaPacks:{postMessage:m=>new Promise(r=>pending.push([m,r]))}}}}
c.window=c
vm.createContext(c)
vm.runInContext(js.slice(js.indexOf('const mgDisplay20='),js.indexOf('function mgImage20'))+';window.cmd=mgDisplay20',c)
vm.runInContext(js.slice(js.indexOf('async function restoreVoice24'),js.indexOf('async function scenario(')),c)
const tick=()=>new Promise(r=>setImmediate(r))
;(async()=>{
 const shop='game:311,{"id":"101799","x":150}'
 c.cmd(shop);await tick();assert.equal(pending[0][0].op,'shop')
 c.location.hash='#/MyPage';events.hashchange();pending.shift()[1](1);await tick()
 assert.equal(sent.length,0)
 c.location.hash='#/ShopTop';events.hashchange();c.cmd(shop);await tick();pending.shift()[1](1);await tick()
 assert.equal(sent[0],shop.replace('311','420'))
 c.location.hash='#/MyPage';events.hashchange();assert.equal(sent.at(-1),'game:421')
 const rows=['abc','unique','dup','dup','mismatch'].map(t=>['speaker',t,null,null,null,[]])
 rows[0][5]=['original']
 const p=c.restoreVoice24('510061-1',{group_1:rows})
 pending.shift()[1]({group_1:[['abc',['changed']],['uni@que',['vo_game_0002_01']],['dup',['a']],['other',['b']]]})
 await p
 assert.deepEqual(rows.map(x=>x[5]),[['original'],['vo_game_0002_01'],[],[],[]])
 assert.equal(log.at(-1)[2],1)
 console.log('V24 shop stale reply, native teardown and unique voice matching passed')
})().catch(e=>{console.error(e);process.exitCode=1})
