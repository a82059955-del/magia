// Usage: node voice97_test.cjs extracted/Payload/Magia.app/www/magica
const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
const read=n=>fs.readFileSync(process.argv[2]+'/'+n,'utf8')
const msgs=[],home=[]
const c={setTimeout,clearTimeout,console,AbortController,location:{hash:'#/CharaCollection'},
 document:{cookie:'mgSetting_vo=0.35',addEventListener(){},hidden:false},
 fetch(){throw Error('unexpected fetch')},addEventListener(){},calls:[],
 homeMenuCommand:()=>false,homeVoice:(...a)=>home.push(a),
 webkit:{messageHandlers:{magiaVoice:{async postMessage(m){msgs.push(m);return 'notInstalled'}}}}}
c.window=c;vm.createContext(c)
const entry=read('entry.js')
for(const s of [read('talk/cues.js'),read('talk/voice.js'),entry.slice(entry.indexOf('function gameCommand(c)'),entry.indexOf('if(!window.webkit)')),entry.slice(entry.lastIndexOf(';(()=>{',entry.indexOf('window.mgReading={')>0?entry.indexOf('window.mgReading={'):entry.length))])vm.runInContext(s,c)
async function test(){
 const key='vo_char_1002_00_33',second='vo_mock_pack_02'
 c.mgVoiceIndex.cues[second]=[2,'test fixture']
 c.gameCommand('game:120,'+key)
 await new Promise(r=>setImmediate(r))
 assert.equal(msgs[0].cue,key);assert.equal(msgs[0].volume,0.35);assert.equal(msgs[0].pack,'12')
 assert.equal(c.mgVoice.inspect().state,'notInstalled')
 c.gameCommand('game:481,'+JSON.stringify({voice:second}))
 assert.equal(msgs.at(-1).pack,'13');assert.equal(msgs.at(-1).cue,second)
 c.gameCommand('game:121');assert.equal(msgs.at(-1).op,'stop')
 c.location.hash='#/MyPage';c.gameCommand('game:120,'+key)
 assert.equal(home[0][0],key)
 await c.mgVoice.play([key,second]);assert.deepEqual(msgs.slice(-2).map(m=>m.cue),[key,second])
 c.document.cookie='mgSetting_vo=0'
 await c.mgVoice.play(key);assert.equal(msgs.at(-1).volume,0)
 c.document.cookie=''
 await c.mgVoice.play(key);assert.equal(msgs.at(-1).volume,0.5)
 const count=msgs.length
 c.document.hidden=true;await c.mgVoice.play(key);assert.equal(msgs.length,count)
 c.document.hidden=false;delete c.webkit.messageHandlers.magiaVoice
 await c.mgVoice.play(key);assert.equal(c.mgVoice.inspect().state,'unavailable')
 for(const [kind,data] of [['c',{charaId:1,chara:{name:'hidden'}}],['m',{pieceId:2,name:'hidden'}],['e',{enemyId:3,isClose:true}],['d',{id:null}]]){
   let x={dataset:{}};c.mg97.row(x,kind,data);assert.equal(x.dataset.label,'未解锁')
 }
 console.log('PASS mock voice commands, routing, stop, volume, missing bridge and locked metadata')
}
test().catch(e=>{console.error(e);process.exitCode=1})
