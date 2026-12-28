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
 ctx.cmd(keeper);ctx.cmd('game:312');assert.deepEqual(shop,[keeper,'game:312']);assert(!sent.includes(keeper))
 ctx.location.hash='#/CharaListComposeMagia'
 const mini='game:430,{"id":"101400"}'
 ctx.cmd(mini);await tick();pending.pop().resolve(1);await tick()
 assert.equal(sent.at(-1),mini)
 ctx.location.hash='#/MyPage';events.hashchange();assert.equal(sent.at(-1),'game:431')
 const source=js.slice(js.indexOf('    const turn=++voiceTurn23'),js.indexOf('  }else window.mgVoice?.stop()',js.indexOf('    const turn=++voiceTurn23')))
 const calls=[]
 Object.assign(ctx,{voiceTurn23:0,closed:false,mode:'line',panel:{isConnected:true},current:()=>ctx.line,
   mgVoice:{stop(){},play:c=>calls.push(...c)},mg99:{prefs:()=>({voice:true})}})
 for(const section of ['000001','101101']){
   ctx.line=section;ctx.voice='fullvoice/section_'+section+'/vo_full_'+section+'-1-1'
   vm.runInNewContext('(()=>{'+source+'})()',ctx)
 }
 assert.equal(pending[0].m.op,'voice')
 pending.pop().resolve('vo_mg23_b');pending.pop().resolve('vo_mg23_a');await tick()
 assert.deepEqual(calls,['vo_mg23_b'])
 console.log('V23 background races, shop, training mini and delayed story voice passed')
})().catch(e=>{console.error(e);process.exitCode=1})
