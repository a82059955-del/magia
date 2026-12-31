// node tools/test_cn_home54.cjs <staged www/magica>
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const entry=fs.readFileSync(path.join(process.argv[2],'entry.js'),'utf8')
const bridge=fs.readFileSync(path.join(__dirname,'../original/cn-offline/MagiaSpy.mm'),'utf8')
for(const phase of ['homeBound','homeRebind','homeCanvas','homeLost'])
 assert(bridge.includes('@"'+phase+'"'),phase+' must be accepted by the native logger')
function section(start,end){
 const a=entry.indexOf(start),b=entry.indexOf(end,a)
 assert(a>=0&&b>a,start)
 return entry.slice(a,b)
}
async function atlas(){
 const src='https://localhost/magica/resource/image_native/live2d_v4/220100/model.model3.json'
 const textures=['model.2048/texture_00.png','model.2048/texture_01.png']
 const calls=[],events=[]
 let indices=[0,0],released=0,available=1
 const live2d={
  Cubism4ModelSettings:class {constructor(file){this.textures=file.FileReferences.Textures}},
  Live2DModel:{from(settings){
   const files=typeof settings==='string'?textures:settings.textures
   calls.push(files.length)
   if(files.length>available)throw Error('atlas missing')
   return {textures:files}
  }}
 }
 const ctx={URL,PIXI:{live2d},__mgStory18:(...args)=>events.push(args),
  Live2DCubismCore:{Moc:{fromArrayBuffer:()=>({_release(){released++}})},
   Model:{fromMoc:()=>({drawables:{textureIndices:indices},release(){released++}})}},
  async fetch(url){
   assert([src,new URL('model.moc3',src).href].includes(String(url)))
   return {ok:true,arrayBuffer:async()=>new ArrayBuffer(8),
    json:async()=>({FileReferences:{Moc:'model.moc3',Textures:textures}})}
  }}
 ctx.window=ctx
 vm.runInNewContext(section('async function mgLoad44','const mgBounds45='),ctx)
 assert.equal((await ctx.mgLoad44(src)).textures.length,1)
 assert.deepEqual(calls,[1]) // no initial 404
 assert.deepEqual(events.pop(),['loaded','220100_atlas54',1])
 indices=[0,1]
 await assert.rejects(ctx.mgLoad44(src),/atlas missing/)
 available=2
 assert.equal((await ctx.mgLoad44(src)).textures.length,2)
 assert.deepEqual(calls,[1,2,2])
 assert.equal(textures.length,2)
 assert.equal(released,6)
}
function canvas(){
 let timer,draws=0
 const reports=[],host={dataset:{render:'live'},clientWidth:0,clientHeight:400,
  prepend(v){v.parentNode=this;v.isConnected=true}}
 const view={hidden:true,style:{setProperty(){}},getBoundingClientRect:()=>({width:host.clientWidth,height:400})}
 const ctx={seq:1,host,document:{querySelector:()=>host},location:{hash:'#/MyPage'},
  active:'220100',gameModel:{},partner:null,resumeActors551(){},
  actor:{outfit:'220100',worldAlpha:1,internalModel:{},
   textures:[{valid:true,baseTexture:{valid:true,_glTextures:{1:{texture:{}}}}}],glContextID:1},
  engine:{start(){},renderer:{CONTEXT_UID:1,render(){draws++},gl:{isContextLost:()=>false}},view},
  setTimeout:f=>(timer=f),clearTimeout:()=>{timer=null},inHome:()=>true,resize(){},
  getComputedStyle:()=>({visibility:'visible'}),__mgStory18:(...args)=>reports.push(args)}
 ctx.window=ctx
 vm.runInNewContext('let homeTimer25;'+section('let reported54='," window.addEventListener('hashchange'"),ctx)
 ctx.mgHomeRefresh23()
 assert(timer)
 assert.deepEqual(reports,[])
 host.clientWidth=320
 timer()
 assert(view.isConnected&&!view.hidden&&draws===1)
 assert.deepEqual(reports,[['homeBound','220100',1],['homeCanvas','220100',320]])
 host.clientWidth=0
 ctx.mgHomeRefresh23()
 ctx.seq++
 timer()
 assert.equal(draws,1)
 ctx.mgHomeRefresh23()
 for(let i=0;i<24;i++)timer()
 assert.equal(timer,null)
 assert.deepEqual(reports.slice(2),[['homeLost','220100',0]])
 host.clientWidth=640
 ctx.mgHomeRefresh23()
 assert.deepEqual(reports.pop(),['homeCanvas','220100',640])
}
atlas().then(()=>{canvas();console.log('V54 atlas selection, delayed layout, stale callbacks and canvas recovery passed')})
 .catch(error=>{console.error(error);process.exitCode=1})
