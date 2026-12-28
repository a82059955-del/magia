// Exercise the actual staged browser code with reordered WK replies.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const js=fs.readFileSync(process.argv[2]+'/entry.js','utf8')
const sent=[],pending=[],styles=new Set(),events={},shop=[],fallback=[]
const ctx={location:{hash:'#/MyPage',href:'home'},document:{
 head:{append(el){el.isConnected=true;styles.add(el)}},createElement(){return {remove(){styles.delete(this)}}}},
 addEventListener(k,f){events[k]=f},__mgDisplay20(c){sent.push(c);return true},
 mg99:{command:c=>shop.push(c)},mgBackground98:{change:d=>fallback.push(d.filename)},
 webkit:{messageHandlers:{magiaPacks:{postMessage:m=>new Promise(resolve=>pending.push({m,resolve}))}}}}
ctx.window=ctx
vm.runInNewContext(js.slice(js.indexOf('const mgDisplay20='),js.indexOf('function mgImage20'))+';window.cmd=mgDisplay20',ctx)
const tick=()=>new Promise(resolve=>setImmediate(resolve))
const bg=name=>'game:410,'+JSON.stringify({filedir:'resource/image_native/bg/web/',filename:name})
;(async()=>{
 const a=bg('web_0011.ExportJson'),b=bg('web_ev_1064_20255.ExportJson')
 ctx.cmd(a);ctx.cmd(b);await tick()
 assert.equal(pending[1].m.name,'web/web_ev_1064_20255.ExportJson')
 pending.pop().resolve(1);pending.pop().resolve(1);await tick()
 assert.deepEqual(sent,[b]);assert.equal(styles.size,1)
 ctx.cmd(a);await tick();ctx.cmd('game:411');pending.pop().resolve(1);await tick()
 assert.equal(sent.at(-1),'game:411');assert.equal(styles.size,0)
 ctx.cmd(a);await tick();pending.pop().resolve(0);await tick()
 assert.deepEqual(fallback,['web_0011.ExportJson'])
 ctx.location.hash='#/ShopTop'
 const keeper='game:311,{"id":"101799"}'
 ctx.cmd(keeper);ctx.cmd('game:312');assert.deepEqual(shop,[]);assert.deepEqual(sent.slice(-2),[keeper,'game:312'])
 ctx.location.hash='#/CharaListComposeMagia'
 const mini='game:430,{"id":"302100"}'
 ctx.cmd(mini);await tick();pending.pop().resolve(1);await tick()
 assert(sent.includes(mini))
 ctx.location.hash='#/MyPage';events.hashchange();assert(sent.includes('game:431'))
 const quest=bg("bg_quest_11024.png").replace("/web/","/quest/")
 ctx.cmd(quest);assert.equal(sent.at(-1),quest)
 assert(!js.includes("voiceTurn23"))
 console.log("Background races, native shop, mini and quest paths passed")
})().catch(e=>{console.error(e);process.exitCode=1})
