// Run with a staged www/magica. Exercise the real player with a minimal DOM.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const root=process.argv[2],id='103401-1_iTr7I'
const read=name=>fs.readFileSync(root+'/'+name,'utf8')
const entry=read('entry.js'), top=read('js/quest/puellaHistoria/Top.js')
const start=entry.indexOf('function makeAdvStage('),end=entry.indexOf(';(function(){',start)
assert(start>0&&end>start)
const callback=top.split('storyId:"'+id+'",callback:function(){')[1].split('}})};')[0]
const common=read('js/_common/backboneCommon.js')
const listener=common.split('a.playStory=function')[1].split('on("nativeCallback",')[1].split(');setTimeout')[0]
async function run(mode){
 let panel,broken=mode==='retry'||mode==='fallback',seen=false
 const events=[],calls=[],visibility=[]
 const document={open(){},addEventListener(){},getElementById:key=>key==='magiaStory'?panel:null,
  body:{append(p){panel=p}},createElement(){
   const nodes={}
   return {style:{},dataset:{},classList:{contains:()=>false},querySelectorAll:()=>[],
    querySelector(s){return nodes[s]??={style:{},querySelectorAll:()=>[],insertBefore(){},closest(){return this}}},
    addEventListener(k,f){this[k]=f},remove(){panel=null}}
  }}
 const ctx={document,addEventListener(){},navigator:{},clearTimeout,setTimeout(){},
  location:{origin:'http://127.0.0.1:8982',pathname:'/magica/index.html'},
  MutationObserver:class{observe(){}},webkit:{messageHandlers:{
   mgTrace17:{postMessage:e=>events.push(e)},mgWebVisibility15:{postMessage:s=>visibility.push(s)}}},
  mg99:{prefs:()=>({voice:false})},mgReading:{replay:()=>false},
  matchMedia:()=>({matches:true}),removeEventListener(){},Image:class{style={}},
  advLoad:async path=>({ok:!broken,json:()=>JSON.parse(read(path.slice(8)))}),
  gameCommand(){},localStorage:{setItem(k,v){assert.equal(k,'watchPuellaHistoriaPrologue');seen=v==='true'}},
  nativeCallback(result){calls.push(result);ctx.listener({},result)}}
 ctx.window=ctx
 vm.createContext(ctx)
 vm.runInContext(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8'),ctx)
 ctx.__MAGIA_OFFLINE_DOCUMENT__=true;document.open()
 if(mode==='fallback')vm.runInContext(read('intro.js'),ctx)
 vm.runInContext(entry.slice(start,end),ctx)
 ctx.e=id;ctx.l=()=>({off(){ctx.listener=null}});ctx.c={setWebView(){}}
 ctx.g=vm.runInContext('(function(){'+callback+'})',ctx)
 ctx.listener=vm.runInContext('('+listener+')',ctx)
 ctx.listener({},{});assert(ctx.listener&&!seen)
 ctx.gameCommand('game:400,false')
 await ctx.showStory({storyId:id})
 ctx.gameCommand('game:400,false')
 assert.deepEqual(visibility.slice(0,2),['hide','show'])
 assert.equal(visibility.at(-1),'show')
 const click=s=>panel.click({stopPropagation(){},target:panel.querySelector(s)})
 if(mode==='retry'){
  assert.equal(events.at(-1).phase,'failed');assert(!seen&&!calls.length)
  broken=false;await click('.exit')
 }
 assert.equal(events.at(-1).phase,'drawn')
 assert(events.some(e=>e.phase===(mode==='fallback'?'fallback':'loaded')&&e.count>0))
 assert(!seen&&!calls.length)
 if(mode==='finish'){
  for(let i=0;i<148;i++)panel.click({stopPropagation(){},target:{closest:()=>null}})
 }else click('.exit')
 assert(!panel&&seen);assert.equal(calls.length,1)
 assert.equal(calls[0].isSkipped,mode!=='finish');assert.equal(ctx.location.hash,'#/MyPage')
 assert.equal(events.at(-1).phase,'home')
 ctx.gameCommand('game:400,false');assert.equal(visibility.at(-1),'hide')
 console.log('Story passed:',mode)
}
;(async()=>{for(const mode of ['finish','skip','retry','fallback'])await run(mode)})()
