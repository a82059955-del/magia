// node tools/test_cn_v485.cjs staged/www/magica /path/to/master.bin
// Run on the output of native_engine482, optimize39 and exchange40.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const dir=process.argv[2],read=name=>fs.readFileSync(dir+'/'+name,'utf8')
const source=read('engine.js'),end=source.indexOf('async function run(){',source.indexOf('const decode=function readCompactCatalog'))
assert(end>0)
const {r,decode,matchesQuest485}=eval(source.slice(0,end)+'return {r:require,decode,matchesQuest485}})()')
const catalog=decode(new Uint8Array(fs.readFileSync(process.argv[3]||dir+'/master.bin')).buffer)
const P=r('./profiles'),S=r('./session'),now=Date.now()
const data=new Map(),open=()=>P.createStore({get:k=>data.get(k)??null,set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
const store=open(),profile=P.createInitial(catalog,'progress',now)
store.save('progress',profile,0);store.select('progress')
const session=S.create({store,catalogs:{progress:catalog},now:()=>now})
class NativeXHR extends EventTarget{open(){}}
const root={CNOfflineHost:{active:()=>true},XMLHttpRequest:NativeXHR,Event,URL,setTimeout,clearTimeout,
  fetch,Promise,Response,location:{href:'https://local.invalid/magica/index.html'}}
let route=(...args)=>session.dispatch(...args)
r('./offline-transport').install(root,{session:{dispatch:(...args)=>route(...args)}})
const j=read('js/libs/jquery-3.7.1.min.js')
const context=vm.createContext({window:root,XMLHttpRequest:root.XMLHttpRequest,console,setInterval(){},clearInterval(){}})
const original=vm.runInContext('JSON.parse',context),openBefore=NativeXHR.prototype.open
vm.runInContext(j.slice(j.indexOf('(function(){\n    var cn ='),j.indexOf('/* cn-title-fit-')),context)
assert.equal(vm.runInContext('JSON.parse',context),original)
assert.equal(NativeXHR.prototype.open,openBefore)
global.window=root
// A translation may change presentation strings only. Check every value
// on real page responses, including prices, quantities, IDs and flags.
function sameData(a,b,key=''){
 if(a===b)return
 if(typeof a==='string'&&typeof b==='string'&&!/(Id|Code|Ids|Type|Status|At|Flag|Key|Num|Count|Rate|Url|Path)$/i.test(key))return
 if(!a||!b||typeof a!=='object'||typeof b!=='object')assert.equal(a,b,key)
 assert.equal(Array.isArray(a),Array.isArray(b),key)
 assert.equal(Object.keys(a).length,Object.keys(b).length,key)
 for(const k of Object.keys(a))sameData(a[k],b[k],k)
}
const parse=v=>JSON.parse(JSON.stringify(v))
function xhr(path,type='',body=null){
 const x=new root.XMLHttpRequest()
 x.open(body?'POST':'GET','/magica/api/'+path,false)
 x.responseType=type
 x.send(body)
 assert.equal(x.status,200,path+' '+JSON.stringify(x.response)?.slice(0,130))
 return type==='json'?x.response:JSON.parse(x.responseText)
}
async function draw(ready,cancel=false){
 const commands=[],sent=[],visible=[],timers=new Map()
 let callback,changed,start
 const ctx={location:{href:'#/GachaAnimation'},isBrowser:false,
   setTimeout(fn,ms){timers.set(ms,fn);return ms},clearTimeout(ms){timers.delete(ms)},
   webkit:{messageHandlers:{magiaPacks:{postMessage({op}){assert.equal(op,'gacha');return new Promise(resolve=>{start=resolve})}}}},
   gameCommand(cmd){sent.push(cmd);return true},
   addEventListener(name,fn){changed=fn},removeEventListener(){},
   $:()=>({on(name,f){callback=f},off(){}}),
   define(names,factory){this.gacha=factory(null,null,{gachaResultJson:{drawId:42}},null,
    {setWebView:v=>visible.push(v),endGachaAnimation:()=>commands.push('end')})}}
 ctx.window=ctx
 ctx.define=ctx.define.bind(ctx)
 vm.runInNewContext(read('js/gacha/GachaAnimation.js'),ctx)
 ctx.gacha.init()
 timers.get(500)()
 assert(timers.has(30000))
 if(cancel){ctx.location.href='#/MyPage';changed()}
 start(ready)
 await new Promise(resolve=>setImmediate(resolve))
 if(cancel||!ready){
   assert.equal(sent.length,0)
   assert.equal(ctx.location.href,cancel?'#/MyPage':'#/GachaResult')
   return
 }
 assert.equal(sent.length,1)
 assert(sent[0].startsWith('game:231,'))
 assert.equal(JSON.parse(sent[0].slice(9)).drawId,42)
 assert.equal(ctx.location.href,'#/GachaAnimation')
 callback(null,'GachaResult');callback(null,'GachaResult')
 assert.deepEqual(visible,[false,true])
 assert.equal(ctx.location.href,'#/GachaResult')
 assert(!timers.has(90000))
}
async function main(){
 for(const ready of [1,true,0,false])await draw(ready)
 await draw(1,true)
 console.log('Gacha preparation, single 231 dispatch, completion and cancel passed')
 const q=catalog.tables.questBattle[2052011]
 const raw={resultCode:'success',user:{loginName:'TOTENTANZ'},questBattle:q,
   userCardList:[],userCharaList:[],list:[q],itemId:'CURE_AP_50',quantity:3}
 const before=JSON.stringify(raw),expected=root.mgParseDisplay485(before)
 assert.notEqual(expected.questBattle.missionMaster1.description,q.missionMaster1.description)
 assert.equal(JSON.stringify(original(before)),before)
 assert(matchesQuest485(expected.questBattle,q,JSON.stringify))
 const invalid=parse(expected.questBattle)
 invalid.ap=12345
 assert(!matchesQuest485(invalid,q,JSON.stringify))
 const ajax=read('js/_common/ajaxControl.js')
 const cached=vm.runInContext('('+ajax.slice(ajax.indexOf('function H(a,b)'),ajax.indexOf('function F(a,b)'))+')',context)
 const translated=cached({...raw},'MainQuest')
 assert.equal(translated.questBattle.missionMaster1.description,expected.questBattle.missionMaster1.description)
 assert.equal(JSON.stringify(raw),before)
 const model=root.mgCopyDisplay485({...raw})
 assert.equal(model.user.loginName,'小丘比')
 model.questBattle.ap=999
 assert.equal(JSON.stringify(raw),before)
 let request
 route=(method,path,body)=>{request=body;return {status:200,body:raw}}
 for(const type of ['','json']){
   const result=xhr('page/MyPage',type)
   assert.equal(result.user.loginName,'小丘比')
   result.list[0].sectionId=0
   assert.equal(JSON.stringify(raw),before)
   assert.deepEqual(parse(xhr('quest/native/get',type)),parse(raw))
 }
 const fetched=await root.fetch('/magica/api/page/ShopTop')
 assert.deepEqual(await fetched.json(),parse(expected))
 for(const path of ['gacha/draw','patrol/start','userItem/use','user/changeName','quest/start']){
   xhr(path,'',before)
   const payload=JSON.parse(request)
   delete payload._offlineDrawId;delete payload._offlinePatrolFrom
   assert.deepEqual(payload,parse(raw))
   assert.equal(JSON.stringify(raw),before)
 }
 const pages=['MyPage','GachaTop','ShopTop','CharaListTop','CharaListCompose','MemoriaTop','PieceArchive','MissionTop','ItemListTop','CharaQuest','StoryCollection','PatrolTop','CollectionTop']
 for(const name of pages){
   const body=JSON.stringify({value:['user','gameUser','userCharaList','userCardList','userItemList','userPieceList','userQuestBattleList','userSectionList','userDailyChallengeList']})
   const reply=session.dispatch('POST','/magica/api/page/'+name,body)
   assert.equal(reply.status,200,name+' '+reply.body.errorCode)
   const saved=JSON.stringify(reply.body),head=JSON.stringify([...data])
   route=()=>reply
   const ui=xhr('page/'+name,'json',body)
   assert.equal(ui.resultCode,'success')
   sameData(JSON.parse(saved),parse(ui))
   const text=xhr('page/'+name,'',body)
   sameData(JSON.parse(saved),text)
   assert.equal(JSON.stringify(reply.body),saved)
   if(ui.gameUser)ui.gameUser.level=12345
   if(ui.userCharaList?.length)ui.userCharaList[0].charaId=0
   assert.equal(JSON.stringify(reply.body),saved)
   assert.equal(JSON.stringify([...data]),head)
   console.log(name,'isolated')
 }
 for(const template of ['progress','full']){
   const p=P.createInitial(catalog,template,now),raw=JSON.stringify(p)
   assert.equal(JSON.stringify(original(raw)),raw)
   assert.equal(JSON.stringify(p),raw)
   const bank=open(),old=bank.load('progress')
   bank.save('progress',p,old.revision)
   assert.deepEqual(open().load('progress').profile,parse(p))
 }
 console.log('raw parser, native requests, copies, XHR, fetch, profile round trips passed')
}
main().catch(e=>{console.error(e.stack);process.exitCode=1})
