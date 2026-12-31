// node tools/test_cn_live521.cjs <staged www/magica>
// Run the packaged Pixi, Cubism core and display SDK with a real moc.
// Only the browser image transport, frame scheduler and local asset reads are simulated.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=file=>fs.readFileSync(path.join(process.argv[2],file))
const requests=new Map()
class Image{
 constructor(){this.width=this.height=1024;this.complete=false}
 set src(url){
  this.url=url
  requests.set(url,(requests.get(url)||0)+1)
  setImmediate(()=>{
   if(url.includes('missing'))this.onerror?.(Error('atlas missing'))
   else{this.complete=true;this.onload?.()}
  })
 }
 get src(){return this.url}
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
async function main(){
 await runtime.ready()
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
 console.log('V52.1 SDK ticker, Cubism moc/model release, failed atlas, concurrent sharing and retry passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
