// node tools/test_cn_v40.cjs <staged magica root> [general/220100.json]
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const read=f=>fs.readFileSync(process.argv[2]+'/'+f,'utf8')
const entry=read('entry.js')
const key='vo_char_2201_00_01'
const script=process.argv[3]?JSON.parse(fs.readFileSync(process.argv[3],'utf8')):{story:{
 group_1:[{autoTurnFirst:3.3,chara:[{id:220100,motion:1,voice:key}]},
          {autoTurnFirst:2,chara:[{id:220100,motion:100}]}]}}
let now=0,timer
const ctx={location:{hash:'#/CharaCollection'},document:{},performance:{now:()=>now},
 advLoad:async url=>{assert(url.endsWith('general/220100.json'));return {ok:true,json:async()=>script}},
 addEventListener(){},clearTimeout(){timer=null},setTimeout(f,t){timer=()=>{now+=t;timer=null;f()}}}
ctx.window=ctx
vm.runInNewContext(entry.slice(entry.indexOf('const mgCharacter38='),entry.indexOf('const mgDisplay20=')),ctx)
;(async()=>{
 const helper=ctx.mgPages38,poses=[]
 assert.equal(helper.line(key),'')
 await helper.animate(key,'220100',a=>poses.push(a.motion))
 assert.equal(poses[0],1)
 for(let i=0;timer&&i<30;i++)timer()
 assert(poses.includes(100))
 const stale=helper.animate(key,'220100',()=>assert.fail('stale motion'))
 helper.cancelMotion();await stale
 if(process.argv[3]){
   const keys=new Set(Object.values(script.story).flatMap(g=>g.flatMap(r=>r.chara.map(a=>a.voice))).filter(Boolean))
   let count=0
   for(const cue of keys){
     let fired=false
     await helper.animate(cue,'220100',()=>{fired=true})
     while(timer)timer()
     if(fired)count++
   }
   console.log('220100 motions',count,'of',keys.size)
   assert.equal(count,keys.size)
 }
 const src=read('engine.js').split('async function run(){')[0]
 const T=Function('return '+src+'return require("./offline-transport")})()')()
 const root={CNOfflineHost:{active:()=>true},XMLHttpRequest:class extends EventTarget{},URL,Event,setTimeout,clearTimeout,
  location:{href:'http://127.0.0.1:8982/magica/index.html#/MyPage'}}
 let copies=0
 const body={userCharaList:[Object.freeze({charaId:2201})],toJSON(){copies++;return {userCharaList:this.userCharaList}}}
 T.install(root,{session:{dispatch:()=>({status:200,body})}})
 const ajax=read('js/_common/ajaxControl.js')
 const settings=Function('window','c','let a={};'+ajax.slice(ajax.indexOf('if(window.XMLHttpRequest.mgObjects40'),ajax.indexOf('\n}',ajax.indexOf('if(window.XMLHttpRequest.mgObjects40'))+2)+';return a')
 assert.equal(settings(root,{location:'ShopTop'}).xhrFields,undefined)
 for(const page of ['MyPage','CollectionTop','CharaListTop','ShopTop']){
   const opts=settings(root,{location:page}),xhr=new root.XMLHttpRequest()
   xhr.open('GET','/magica/api/page/'+page)
   Object.assign(xhr,opts.xhrFields)
   await new Promise(resolve=>{xhr.addEventListener('load',resolve);xhr.send()})
   if(page==='ShopTop'){assert.equal(JSON.parse(xhr.responseText).userCharaList.length,1);assert.equal(copies,1)}
   else {assert.notEqual(xhr.response,body);assert.equal(xhr.response.userCharaList[0].charaId,2201);xhr.response.userCharaList[0].charaId=1;assert.equal(xhr.response.userCharaList[0].charaId,1);assert.equal(body.userCharaList[0].charaId,2201);assert.equal(copies,0);assert(opts.converters['binary json'])}
 }
 const jq=read('js/libs/jquery-3.7.1.min.js')
 const cn={XMLHttpRequest:class{},setInterval(){},console}
 cn.window=cn
 const head=jq.indexOf('(function(){',jq.indexOf('\n',jq.indexOf('\n')+1))
 vm.runInNewContext(jq.slice(head,jq.indexOf('/* cn-title-fit')),cn)
 const make=(id,level)=>({resultCode:'success',userCharaList:[{charaId:id,level}],userCardList:[{cardId:id*10+4,level}]})
 for(const [id,level] of [[2201,1],[2201,1],[2201,2],[4051,2],[2201,1]]){
   const expected=make(id,level)
   cn.__MAGIACN_TRANSLATE__(expected,null)
   const translated=cn.mgTranslatePage40(make(id,level))
   assert.equal(JSON.stringify(translated),JSON.stringify(expected))
   translated.userCharaList[0].level=999
   translated.userCardList[0].level=999
 }
 console.log('Timed motion, cancellation, JSON and text transports passed')
})().catch(e=>{console.error(e);process.exitCode=1})
