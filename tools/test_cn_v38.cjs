// node tools/test_cn_v38.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
const entry=read('entry.js'),calls=[],events={},nodes=new Set()
let now=0,task
const element=()=>({style:{},dataset:{},textContent:'',
 replaceChildren(){this.textContent=''},append(span){this.textContent+=span.textContent},
 remove(){nodes.delete(this);this.isConnected=false}})
const doc={cookie:'',documentElement:{clientWidth:844},createElement:element,getElementById:()=>null,
 head:{append(){}},body:{append(n){n.isConnected=true;nodes.add(n)}}}
const ctx={document:doc,location:{hash:'#/MyPage',pathname:'/magica/index.html'},performance:{now:()=>now},
 setTimeout(f,t){task=()=>{now+=t;f()};return 1},clearTimeout(){task=null},
 addEventListener(k,f){events[k]=f},mgVoice:{play:k=>calls.push(k),stop(){},inspect:()=>({current:null})},
 webkit:{messageHandlers:{magiaPacks:{postMessage:async()=>5000}}}}
ctx.window=ctx
vm.createContext(ctx)
for(const code of [read('talk/cues.js'),read('talk/lines.js'),entry.slice(entry.indexOf('const mgCharacter38='),entry.indexOf('const mgDisplay20=')),read('talk/talk.js')])
 vm.runInContext(code,ctx)
const api=ctx.mgPages38
const total=Object.keys(ctx.mgLines).length
let long=0
for(const key of Object.keys(ctx.mgLines)){
 const text=api.line(key),{parts:pages,size}=api.caption7113(text?ctx.mgLines[key][0]:'',418,260)
 if(text.split('\n').length>3)long++
 assert(pages.every(p=>p.split('\n').length*1.4*size<=260))
 assert.equal(pages.join('').replaceAll('\n',''),text.replaceAll('\n',''))
}
assert(long>0)
const key='vo_char_1001_00_01'
const cmd=k=>'game:311,'+JSON.stringify({id:'100100',key:k,txtVisible:'true'})
assert.equal(JSON.parse(api.native(cmd(key)).slice(9)).txtVisible,'false')
let lines=''
while(nodes.size){
 lines+=[...nodes][0].textContent
 assert(task);task()
}
assert.equal(lines.replaceAll('\n',''),api.line(key).replaceAll('\n',''))
assert.equal(api.native(cmd('idle')),cmd('idle'))
// A short stock cue needs no Web text. Long and marked captions change
// only txtVisible, and a disabled subtitle must cancel any previous one.
const stock='vo_char_9999_00_01',extra='vo_char_9999_00_02'
// Seed the synthetic cues in this model's script as well as its text index.
ctx.mgNativeGroups7114['100100'][stock]=2
ctx.mgNativeGroups7114['100100'][extra]=2
ctx.mgLines[stock]=['一@二@三','',0]
ctx.mgLines[extra]=['一@二@三@[textRed:第四段]','',0]
assert.equal(api.native(cmd(stock)),cmd(stock))
assert.equal(nodes.size,0)
assert.equal(api.native(cmd(extra)),cmd(extra).replace('"true"','"false"'))
assert.equal([...nodes][0].textContent.replaceAll('\n',''),'一二三第四段')
const off=cmd(extra).replace('"true"','false')
assert.equal(api.native(off),off)
assert.equal(nodes.size,0)
delete ctx.mgLines[stock];delete ctx.mgLines[extra]
ctx.mgTalk.attach({host:()=>doc.body,actor:()=>null,id:()=> '100103',layout(){}})
ctx.mgLines.vo_char_1001_03_01=['另一套服装','',0]
assert(ctx.mgTalk.fromGame(key,'direct'))
assert.equal(calls.at(-1),key)
assert.equal(ctx.mgTalk.fromGame('vo_char_1002_00_01','direct'),false)
ctx.mgTalk.stop()
assert.equal(nodes.size,0)
ctx.location.hash='#/CharaCollection'
api.show(key,true);api.show('vo_char_1001_03_01',true);api.hide(key)
assert.equal(nodes.size,1)
events.hashchange();assert.equal(nodes.size,0)
const detail=read('js/view/collection/CollectionDetailView.js')
const lookup=Function('window','return '+detail.slice(detail.indexOf('l=function(a,d){var suffix')+2,detail.indexOf(';return m.View.extend({id:"cardDetail"')))(ctx)
assert.equal(lookup('01',{live2dList:[{live2dId:'100101',voicePrefixNo:'01'},{live2dId:'100102',voicePrefixNo:'02'}]}).voicePrefixNo,'01')
assert.equal(lookup('03',{charaId:1001}).voicePrefixNo,'03')
const render=Function(entry.slice(entry.indexOf('function mgImage20'),entry.indexOf('function gameCommand(c)'))+';return mgImage20')()
const img={dataset:{nativeimgkey:'card_10012_l'},getAttribute(){return this.src},closest:()=>null}
render(img,{});assert(img.src.endsWith('/card_10012_l.png'))
img.onerror();render(img,{});assert(img.src.endsWith('/card_10012_m.png'))
img.dataset.nativeimgkey='card_10022_l';render(img,{});assert(img.src.endsWith('/card_10022_l.png'))
console.log('Passed dialogue, motion owner, costume, image and page checks',total,long)
// Use the staged master and an in-memory full slot. Never touch device data.
;(async()=>{
 const src=read('engine.js').split('async function run(){')[0]
 const {P,decode,slots33}=Function('return '+src+'return {P:require("./profiles"),decode,slots33}})()')()
 const cat=decode(Uint8Array.from(fs.readFileSync(process.argv[2]+'/master.bin')).buffer)
 const db=new Map()
 let rev=''
 async function send(op,b){
   if(op==='rev')return rev
   if(op==='legacy')return {}
   if(op==='get')return db.get(b.slot)||''
   assert.equal(op,'commit')
   assert.equal(b.rev,rev)
   for(const [k,v] of Object.entries(b.values))db.set(k,v)
   return rev=String(+rev+1)
 }
 const hub=await slots33(P,cat,send,async()=>({}))
 await hub.manage('new',{template:'full',name:'V38'})
 const rows=new Map(JSON.parse(db.get('auto_'+hub.list().active)).records)
 const store=P.createStore({get:k=>rows.get(k)??null,set(){throw Error('read only')},list:()=>JSON.stringify([...rows.keys()])})
 const {userCharaList:chars,userCardList:cards,userLive2dList:looks}=store.load('progress').profile.state
 const data=JSON.parse(entry.match(/const rows=(\[\{"id":"1001".*\])/)[1])
 const directory=new Set(data.flatMap(row=>row.models.map(m=>m[0])))
 const ranges=JSON.parse(read('collection/ranges.json'))
 const banks=new Set(Object.keys(ctx.mgVoiceIndex.cues).map(k=>k.slice(0,-3)))
 // The web index omits physical costume recordings. Only entirely absent
 // banks can use the base cue without a checked same-group alias.
 const physical=JSON.parse(require('node:zlib').gunzipSync(
   fs.readFileSync(__dirname+'/../original/cn-offline/VoiceKeys43.json.gz')))
 const recorded=new Set(physical.map(k=>k.slice(0,k.lastIndexOf('_'))))
 let absent=0,standard=0,partial=0
 for(const row of chars){
   assert(data.some(c=>c.id===String(row.charaId)))
   assert(fs.existsSync(process.argv[2]+'/collection/'+row.charaId+'.png'))
 }
 for(const {charaId,live2dId} of looks){
   const id=String(charaId)+live2dId,bank=cat.tables.live2d[charaId+':'+live2dId].voicePrefixNo
   assert.equal(ctx.mgVoiceIndex.banks[id],bank)
   if(!directory.has(id)&&!ranges[id])absent++
   const prefix='vo_char_'+charaId+'_'
   if(!banks.has(prefix+bank)&&banks.has(prefix+'00')){
     if(recorded.has(prefix+bank))partial++
     else standard++
     for(const slot of ['01','33','34','35','36','37','38','39','40','41']){
       const base=prefix+'00_'+slot,requested=prefix+bank+'_'+slot
       if(!ctx.mgVoiceIndex.cues[base]||ctx.mgLines[requested])continue
       const expected=ctx.mgVoiceAliases43?.[requested]||(recorded.has(prefix+bank)?requested:base)
       assert.equal(api.resolve(requested),expected)
       assert.equal(api.command('game:120,'+requested),'game:120,'+expected)
       assert.equal(JSON.parse(api.command('game:481,'+JSON.stringify({id,voice:requested})).slice(9)).voice,expected)
     }
   }
 }
 assert.equal(api.resolve('vo_char_3900_00_01'),'vo_char_3900_00_01')
 assert(!recorded.has('vo_char_1001_99'))
 assert.equal(api.resolve('vo_char_1001_99_01'),'vo_char_1001_00_01')
 console.log('Full slot',chars.length,cards.length,looks.length,'outside web model index',absent,'default bank fallback',standard,'physical banks outside web index',partial)
})().catch(e=>{console.error(e);process.exitCode=1})
