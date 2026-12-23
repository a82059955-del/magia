// Usage: node original/voice104_test.cjs extracted/Payload/Magia.app/www/magica
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
const calls=[],pending=[],timers=new Set(),tick=()=>new Promise(r=>setImmediate(r))
class View{
 constructor(){this.style={};this.children=[]}
 append(...args){this.children.push(...args)}
 replaceChildren(){this.children=[]}
}
const c={fetch(){},addEventListener(){},document:{cookie:'',addEventListener(){},
 createElement:()=>new View(),createTextNode:s=>s},
 setTimeout(fn,ms){assert.equal(ms,45000);timers.add(fn);return fn},
 clearTimeout(fn){timers.delete(fn)},
 webkit:{messageHandlers:{magiaVoice:{postMessage(msg){
  calls.push(msg)
  if(msg.op==='play')return new Promise(r=>pending.push(r))
 }}}}}
c.window=c;vm.createContext(c)
vm.runInContext(read('talk/voice.js'),c)
const entry=read('entry.js'),at=entry.indexOf('window.mgReading={')
vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',at),entry.indexOf('})()',at)+4),c)
async function test(){
 const a='vo_kyube_0001_17',b='vo_full_000001-1-6',v=c.mgVoice
 const box=new View()
 c.mgReading.log(box,[[1,'one',0,0,0,[a]],[2,'two',0,0,0,[b,a]]],String)
 const click=i=>box.children[i].children[1].onclick({stopPropagation(){}})
 const status=i=>box.children[i].children[2]
 c.document.cookie='x=1;mg99_voice=0'
 click(0);await v.play(a,'talk');await v.play(b,'archive')
 assert.match(status(0).textContent,/已关闭语音/);assert.equal(calls.length,0)
 c.document.cookie='mg99_voice=1;mgSetting_vo=0'
 click(0);click(1);await tick()
 assert.equal(calls[1].op,'stop');assert.equal(calls[2].volume,0)
 pending.shift()('ended');await tick()
 assert.equal(status(0).hidden,true);assert.equal(v.inspect().current,b)
 v.stop('archive');assert.equal(calls.length,3)
 pending.shift()('protectedAudio');await tick()
 assert.equal(calls.at(-1).cue,a)
 pending.shift()('notInstalled');await tick()
 assert.match(status(1).textContent,/音频受保护.*音量为零\n.*未安装语音包/)
 assert.equal(timers.size,0)
 c.document.cookie='mgSetting_vo=1.2.3'
 const timed=v.play([a,b]);assert.equal(calls.at(-1).volume,0.5)
 for(const fn of timers)fn()
 await timed;assert.equal(v.inspect().state,'timeout');assert.equal(calls.at(-1).op,'stop')
 pending.shift()('ended');await tick();assert.equal(v.inspect().state,'timeout')
 const old=v.play(b,'archive');v.stop('archive');await old
 assert.equal(timers.size,0);assert.equal(v.inspect().state,'idle')
 click(0);v.stop();await tick()
 assert.match(status(0).textContent,/已中止/)
 console.log('PASS disabled playback, log results, volume, stale replies, scoped cancellation and watchdog')
}
test().catch(e=>{console.error(e);process.exitCode=1})
