// node tools/test_cn_live521.cjs <staged www/magica>
// Run the packaged Pixi, Cubism core and display SDK with a real moc.
// Only the browser image transport, frame scheduler and local asset reads are simulated.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=file=>fs.readFileSync(path.join(process.argv[2],file))
const requests=new Map()
class Image{
 constructor(){this.width=this.height=1024;this.complete=false;this.style={}}
 set src(url){
  this.url=url
  requests.set(url,(requests.get(url)||0)+1)
  setImmediate(()=>{
   if(url.includes('missing'))this.onerror?.(Error('atlas missing'))
   else{this.complete=true;this.onload?.()}
  })
 }
 get src(){return this.url}
 remove(){this.parentNode=null;this.isConnected=false}
 addEventListener(){}
 removeEventListener(){}
}
class Canvas{
 getContext(){return {fillRect(){},clearRect(){},drawImage(){},getImageData(){return {data:new Uint8Array(16)}}}}
}
const base='http://test.local/home/100100/'
const ctx={console,performance,URL,atob,btoa,setTimeout,clearTimeout,
 document:{currentScript:{src:base+'core.js'},createElement:t=>t==='canvas'?new Canvas():new Image()},
 navigator:{userAgent:'node'},Image,HTMLImageElement:Image,HTMLCanvasElement:Canvas,HTMLVideoElement:class{},
 location:{href:base},requestAnimationFrame:()=>1,cancelAnimationFrame(){},fetch:async()=>({ok:false})}
ctx.window=ctx.self=ctx
const sandbox=vm.createContext(ctx)
for(const file of ['pixi.js','core.js','display.js']){
 vm.runInContext(read('home/vendor/'+file).toString(),sandbox,{filename:file})
}
const entry=read('entry.js').toString()
vm.runInContext(entry.slice(entry.indexOf('async function mgLoad44'),entry.indexOf('const mgBounds45=')),sandbox)
const {live2d,Ticker,Texture,utils:{TextureCache,BaseTextureCache}}=ctx.PIXI
const factory=live2d.Live2DFactory,runtime=factory.runtimes[0]
const moc=read('home/100100/model.moc3')
const raw=()=>moc.buffer.slice(moc.byteOffset,moc.byteOffset+moc.byteLength)
const descriptor=textures=>({Version:3,FileReferences:{Moc:'model.moc3',Textures:textures}})
const source=base+'model.model3.json'
const settings=files=>new live2d.Cubism4ModelSettings({...descriptor(files),url:source})
const options={autoInteract:false,motionPreload:'IDLE'}
let created=0,cores=0,mocs=0,lateFailure=false
const create=runtime.createInternalModel
runtime.createInternalModel=function(...args){
 const internal=create.apply(this,args)
 created++
 const core=internal.coreModel,moc=internal.__moc
 const dropCore=core.release.bind(core),dropMoc=moc.release.bind(moc)
 core.release=()=>{cores++;dropCore()}
 moc.release=()=>{mocs++;dropMoc()}
 return internal
}
live2d.Live2DLoader.middlewares=[async req=>{
 req.result=req.type==='json'?descriptor(['first.png','missing.png']):raw()
}]
factory.live2DModelMiddlewares.unshift(async(_,next)=>{
 await next()
 if(lateFailure)throw Error('late failure')
})
function clean(){
 assert.equal(Ticker.shared.count,0)
 assert.equal(cores,created)
 assert.equal(mocs,created)
 assert.deepEqual(Object.keys(TextureCache),[])
 assert.deepEqual(Object.keys(BaseTextureCache),[])
}
// The SDK uses a single Cubism shader context across Pixi Applications.
// Drive the actual Live2DModel._render binding path and stub only the GPU draw.
async function homeReturn551(){
 const first=entry.indexOf(';(function(){\n const rows=[')
 const last=entry.indexOf('\n})()',entry.indexOf(' window.resetOutfit=',first))
 assert(first>0&&last>first)
 const listeners={},frames=[],timers=new Map(),events=[],invalid=[],glEvents={},portraits=[]
 let target,token=0,current,home,hold,release
 function dom(){
  if(target)target.isConnected=false
  target={isConnected:true,clientWidth:480,clientHeight:516,dataset:{},style:{},
   prepend(v){v.parentNode=this;v.isConnected=true;if(v instanceof Image)portraits.push(v)}}
 }
 const sdk=ctx.PIXI,shader=live2d.CubismShader_WebGL.getInstance()
 ctx.WebGLRenderingContext={UNPACK_FLIP_Y_WEBGL:37440}
 function surface(id){
  const gl={deleteBuffer(){},deleteTexture(){},deleteFramebuffer(){},pixelStorei(){},isContextLost:()=>false}
  const reset={reset(){}},matrix=new sdk.Matrix()
  return {
   CONTEXT_UID:id,gl,textureGC:{count:0},plugins:{},framebuffer:{viewport:{}},globalUniforms:{uniforms:{projectionMatrix:matrix}},
   batch:reset,state:reset,geometry:reset,shader:reset,
   texture:{reset(){},bind(tex){tex._glTextures[id]={texture:{},destroy(){}}}},
   render(stage){
    for(const m of stage.children){
     m.internalModel.draw=()=>{if(shader.gl!==gl)invalid.push(id)}
     m._render(this)
    }
   }
  }
 }
 const pixi=Object.create(sdk)
 Object.defineProperty(pixi,'Application',{value:class {
  constructor(){
   home=this
   this.stage=new sdk.Container()
   this.renderer=surface(97)
   this.view={addEventListener(k,f){glEvents[k]=f},style:{setProperty(){}},remove(){this.parentNode=null;this.isConnected=false},
    getBoundingClientRect:()=>({width:973,height:516})}
  }
  start(){} stop(){}
 }})
 const doc={cookie:'',body:{},getElementById(){},addEventListener(){},
  querySelector:s=>s.endsWith('.live2dArea')?target:null}
 class Observer{observe(){}disconnect(){}}
 const c={console,roster:{},PIXI:pixi,URL,devicePixelRatio:1,document:doc,location:{hash:'#/MyPage'},
  ResizeObserver:Observer,MutationObserver:Observer,Image,
  setTimeout(f,ms){timers.set(++token,{f,ms});return token},clearTimeout(n){timers.delete(n)},
  addEventListener(k,f){(listeners[k]??=[]).push(f)},requestAnimationFrame:f=>frames.push(f),
  getComputedStyle:()=>({visibility:'visible'}),looseModels18:new Set(['210300','210301']),
  mgTalk:{pref:{},attach(){},stop(){}},mgStagePacks:{ready:async()=>false},
  webkit:{messageHandlers:{magiaPacks:{postMessage:async()=>['210300','210301']}}},
  __mgStory18:(...args)=>events.push(args),mgLayout45(){},
  async homeModel38(id){
    const next=await ctx.mgLoad44(settings(['homeA.png','homeB.png','homeC.png']),options)
    current=next
    if(hold){hold=false;await new Promise(resolve=>release=resolve)}
    return next
  }}
 c.window=c
 function change(page){
   c.location.hash='#/'+page
   for(const f of listeners.hashchange)f()
 }
 async function settle(){
  for(let j=0;j<8;j++){
   await new Promise(resolve=>setImmediate(resolve))
   for(const cb of frames.splice(0))cb()
  }
 }
 const start=()=>c.homeCharacter({id:'210300',key:'idle'})
 dom()
 vm.runInNewContext(entry.slice(first,last+5),c)
 await c.mgHome.expansion
 start();await settle()
 assert.equal(current.parent,home.stage)
 assert.equal(Ticker.shared.count,1)
 assert.equal(shader.gl,home.renderer.gl)
 assert.equal(events.at(-1)[0],'homeCanvas')
 const before=current
 change('CollectionTop');change('CharaCollection')
 assert(before.internalModel.destroyed)
 assert.equal(Ticker.shared.count,0)
 assert.equal(home.stage.children.length,0)
 const other=await ctx.mgLoad44(settings(['homeA.png','homeB.png','homeC.png']),options)
 const gallery=surface(98)
 gallery.render({children:[other]})
 assert.equal(shader.gl,gallery.gl)
 other.destroy({children:true})
 dom();change('MyPage');await settle()
 assert.equal(home.stage.children.length,0) // 311 has not arrived yet
 start();await settle()
 assert.notEqual(current,before)
 assert.equal(current.parent,home.stage)
 assert.equal(shader.gl,home.renderer.gl)
 assert.equal(home.view.parentNode,target)
 assert.equal(Ticker.shared.count,1)
 assert.equal(events.filter(x=>x[0]==='homeBound').length,2)
 change('MainQuest')
 assert.equal(Ticker.shared.count,0)
 change('MyPage');await settle()
 assert.equal(Ticker.shared.count,1)
 // An external render changed the shader owner while the host was still present.
 shader.setGl(gallery.gl)
 c.mgHomeRefresh23()
 await settle()
 assert.equal(events.filter(x=>x[0]==='homeRebind').length,1)
 assert.equal(shader.gl,home.renderer.gl)
 // Late loose-model loads may release only their own actor, not a newer
 // request's shared Texture or its baseTexture.
 change('CollectionTop');dom();change('MyPage');hold=true;start();await settle()
 assert(release)
 change('CollectionTop');dom();change('MyPage');start();await settle()
 const winner=current
 release();await settle()
 assert(winner.textures.every(t=>t.valid&&t.baseTexture.valid))
 assert.equal(winner.parent,home.stage)
 assert.equal(Ticker.shared.count,1)
 assert.deepEqual(invalid,[])
 change('CollectionTop');dom();change('MyPage')
 const timeout=[...timers.values()].find(x=>x.ms===650)
 assert(timeout)
 timeout.f();await settle()
 assert.equal(home.stage.children.length,1)
 // A lost context can leave a fallback portrait on the same home node.
 // Neither live recovery nor native handoff owns its CSS background.
 const gameBackground='url("event-art.png")'
 target.style.background=gameBackground
 const lose=()=>glEvents.webglcontextlost({preventDefault(){}})
 lose();await settle()
 assert.equal(target.dataset.render,'portrait')
 assert.equal(portraits.length,1)
 assert.equal(portraits[0].parentNode,target)
 assert.equal(target.style.background,gameBackground)
 glEvents.webglcontextrestored();await settle()
 assert.equal(target.dataset.render,'live')
 assert.equal(portraits[0].isConnected,false)
 assert.equal(target.style.background,gameBackground)
 lose();await settle()
 assert.equal(portraits[1].parentNode,target)
 c.mgNativeHome26();await settle()
 assert.equal(portraits[1].isConnected,false)
 assert.equal(target.style.background,gameBackground)
 start();await settle()
 lose();c.mgNativeHome26();await settle()
 assert.equal(portraits.length,2) // late image callback after handoff
 assert.equal(target.style.background,gameBackground)
 start();await settle()
 change('CharaCollection');change('MyPage')
 const late=[...timers.values()].find(x=>x.ms===650)
 c.mgNativeHome26();late.f();await settle()
 assert.equal(home.stage.children.length,0)
 for(const t of Object.values(TextureCache)){
   t.baseTexture._glTextures={}
   t.destroy(true)
 }
 clean()
 console.log('V55.1 home/gallery GL rebind, shared ticker, late actor and native handoff passed')
}

async function main(){
 await runtime.ready()
 // A CN oneShot can keep the native motion when neither model provides
 // the requested face. The v4 descriptor check must not touch an atlas.
 let checked=0
 assert.equal(await ctx.mgLoad44(source,options,refs=>{
   checked++
   assert.equal(refs.Moc,'model.moc3')
   return false
 }),null)
 assert.equal(checked,1)
 assert.equal(requests.size,0)
 clean()
 for(let i=0;i<5;i++){
  await assert.rejects(ctx.mgLoad44(source,options),/atlas missing/)
  clean()
 }
 assert.equal(requests.get(base+'missing.png'),5)
 assert.equal(created,0)

 // A preexisting texture and a second scene loading the same atlas must survive.
 const borrowed=await Texture.fromURL(base+'first.png')
 await assert.rejects(ctx.mgLoad44(source,options))
 assert.equal(TextureCache[base+'first.png'],borrowed)
 assert.equal(borrowed.baseTexture.valid,true)
 borrowed.destroy(true)
 clean()

 const start=requests.get(base+'first.png')
 const [bad,ok]=await Promise.allSettled([
  ctx.mgLoad44(source,options),
  ctx.mgLoad44(settings(['first.png','second.png','third.png']),options)
 ])
 assert.equal(bad.status,'rejected')
 assert.equal(ok.status,'fulfilled',String(ok.reason))
 assert.equal(requests.get(base+'first.png'),start+1)
 assert.equal(Ticker.shared.count,1)
 assert.equal(ok.value.textures[0],TextureCache[base+'first.png'])
 assert.equal(ok.value.textures[0].baseTexture.valid,true)
 ok.value.destroy({texture:true,baseTexture:true})
 clean()

 lateFailure=true
 await assert.rejects(ctx.mgLoad44(settings(['first.png','second.png','third.png']),options),/late failure/)
 assert.equal(created,2)
 clean()
 lateFailure=false
 const idle=await ctx.mgLoad44(settings(['first.png','second.png','third.png']),{...options,autoUpdate:false})
 assert.equal(Ticker.shared.count,0)
 idle.destroy({texture:true,baseTexture:true})
 clean()
 // The shipped test moc really uses 0,1,2. A fourth, unused slot is
 // safe to ignore even on the first load. Never hide a used missing page.
 const extra=base.replace('100100','220100')
 let pages=['first.png','second.png','third.png','missing.png']
 ctx.fetch=async()=>({ok:true,json:async()=>descriptor(pages),arrayBuffer:async()=>raw()})
 const actor=await ctx.mgLoad44(extra+'model.model3.json',options)
 assert.equal(actor.textures.length,3)
 assert(!requests.has(extra+'missing.png'))
 actor.destroy({texture:true,baseTexture:true})
 clean()
 pages=['first.png','second.png','missing.png','third.png']
 await assert.rejects(ctx.mgLoad44(extra+'model.model3.json',options),/atlas missing/)
 assert.equal(requests.get(extra+'missing.png'),1)
 clean()
 await homeReturn551()
 console.log('V52.1 SDK ticker, Cubism moc/model release, failed atlas, concurrent sharing and retry passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
