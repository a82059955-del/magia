// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_actors7113.cjs <staged www/magica> [unpacked live2d_v4 directory] [--all]
'use strict'
const assert=require('node:assert/strict'),vm=require('node:vm')
const fs=require('node:fs'),path=require('node:path')
const read=p=>fs.readFileSync(path.join(process.argv[2],p),'utf8')
const source=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8')
const entry=read('entry.js'),ranges=JSON.parse(read('collection/ranges.json'))
const until=(from,to)=>{
 const a=entry.indexOf(from),b=entry.indexOf(to,a)
 assert(a>=0&&b>a,from)
 return entry.slice(a,b)
}
const noop=()=>{},style=()=>({setProperty(k,v){this[k]=v}})
const stage={clientWidth:1024,clientHeight:576}
const timers=new Map(),seen=[],actors=new Map()
let serial=0,canvas,full=false
const panel=()=>({...stage,style:style(),isConnected:true,remove(){this.isConnected=false},
 querySelector:()=>({dataset:{},append:noop,querySelectorAll:()=>[]})})
const host={...stage,classList:{contains:()=>full},prepend:noop}
const c=vm.createContext({console,URL,devicePixelRatio:1,performance:{now:()=>0},
 location:{hash:'#/CharaCollection',origin:'http://local'},route:()=> 'CharaCollection',
 document:{getElementById:()=>host,createElement:panel},
 addEventListener:noop,removeEventListener:noop,clearTimeout:n=>timers.delete(n),
 setTimeout(fn,ms){timers.set(++serial,{fn,ms});return serial},
 mgVoice:{play:noop,stop:noop},mgLines:{},mgLocalModels:new Set(),
 mgPatchedModels43:new Set(['210400','210402','101152','130200','210300']),
 async advLoad(url){
   seen.push(url)
   const id=/\/(\d{6})\/params.json$/.exec(url)?.[1]
   // Deliberately distinct test values; the large imported pack is optional.
   if(id)return {ok:id==='101152'||id==='130200'&&url.includes('/live2d/'),
    json:()=>({modelScale:id==='101152'?1.2:1.3,height:-130})}
   const key=/\/(\d{6})\.json$/.exec(url)?.[1]
   return {ok:!!key,json:()=>JSON.parse(read('talk/general42/'+key+'.json'))}
 },
 PIXI:{live2d:{config:{}},Application:class{
   constructor(){
     canvas=this
     this.stage={children:[],addChild(v){this.children.push(v)},
       addChildAt(v,i){this.children.splice(i,0,v)}}
     this.view={style:style()};this.renderer={resize:noop}
   }
   start(){} stop(){} destroy(){}
 }}
})
c.window=c
vm.runInContext(until('const mgCharacter38=', 'async function homeModel38'),c)
vm.runInContext(until('function makeAdvStage(panel,card)', ';(function(){'),c)
vm.runInContext(until(' let scene,serial=0',' function visible(rows,now,os)'),c)
c.mgPages38.show=noop
const params=id=>c.mgParams7113('http://local/magica/home/'+id+'/model.model3.json')
function actor(id){
 const refs=ranges[id][0],mouth=[]
 const a={outfit:id,mouth,poses:[],anchor:{set:noop},position:{set(x,y){this.x=x;this.y=y}},
   scale:{set(n){this.value=n}},destroy(){this.destroyed=true},expression:noop,
   motion(group,i){this.poses.push(refs.FileReferences.Motions[group][i].File)},
   internalModel:{width:2400,height:3100,settings:{json:refs},
     on(name,fn){if(name==='beforeModelUpdate')a.tick=fn},
     coreModel:{getParameterIndex:id=>id==='ParamMouthOpenY'?0:1,
       getParameterCount:()=>1,setParameterValueByIndex:(i,n)=>mouth.push(n)}}}
 actors.set(id,a);return a
}
c.mgLoad44=async url=>actor(url.split('/').at(-2))
const cue='vo_char_2104_00_01'
c.mgLines[cue]=['x','',0]
const flush=()=>new Promise(resolve=>setImmediate(resolve))
async function advance(ms){
 for(const [key,timer] of [...timers])if(timer.ms===ms){timers.delete(key);timer.fn()}
 await flush()
}
function checkRealMocs(){
 const ctx=vm.createContext({globalThis:undefined,WebAssembly:undefined,console:undefined},
                            {microtaskMode:'afterEvaluate'})
 for(const file of ['original/cn-offline/MagiaStoryModel719.js','Vendor/core.js'])
   vm.runInContext(source(file),ctx)
 // The small embedded set lacks sidecars. Use its actual 05 values.
 const bundled=[['100100',-80],['100102',-80],['100201',-65],
                ['101405',-20,.85],['101450',-90],['200100',-90]]
 const assets=bundled.map(([id,height,modelScale=1.3])=>[
   path.join(process.argv[2],'home',id),{height,modelScale}])
 const sample=['101100','101152','101400','101402','130200','210400','210402',
               '110200','110202','210300','200700','350100','350101']
 const ids=process.argv[4]==='--all'?
   fs.readdirSync(process.argv[3]).filter(id=>/^\d{6}$/.test(id)).sort():sample
 for(const id of sample)assert(ids.includes(id),id)
 if(process.argv[3])for(const id of ids){
   const dir=path.join(process.argv[3],id)
   assets.push([dir,JSON.parse(fs.readFileSync(path.join(dir,'params.json'),'utf8'))])
 }
 for(const [dir,sidecar] of assets)for(const h of [576,768]){
   const data=file=>file==='params.json'?JSON.stringify(sidecar):fs.readFileSync(path.join(dir,file),'utf8')
   const json=JSON.parse(data('model.model3.json'))
   const bytes=fs.readFileSync(path.join(dir,'model.moc3'))
   const native=ctx.mgStoryModel719(ctx.Live2DCubismCore,bytes,json,data,1024,h)
   const {drawables:d,canvasinfo:b}=native.model
   const a=actor('101152')
   a.params7113=sidecar
   a.internalModel={width:b.CanvasWidth,height:b.CanvasHeight,settings:{json},
     localTransform:{a:1,d:1,tx:0,ty:0},
     coreModel:{getDrawableCount:()=>d.count,getDrawableOpacity:i=>d.opacities[i]},
     getDrawableVertices:i=>Array.from(d.vertexPositions[i],(n,j)=>j%2?
       b.CanvasOriginY-n*b.PixelsPerUnit:b.CanvasOriginX+n*b.PixelsPerUnit)}
   c.mgPlace7113(a,1024,h,380,h/2)
   assert.equal(a.scale.value,native.frame.scale)
   assert(Math.abs(a.position.y-h/2-native.frame.top)<.0001)
   // Reference: normalize the sidecar in viewport units, project by W/H
   // and convert NDC to pixels. An unprojected offset crops hats at 16:9.
   const cy=h/2*(1-sidecar.height/(h/2)*(1024/h))
   assert(Math.abs(a.position.y+b.CanvasHeight*a.scale.value/2-cy)<.0001,dir)
   assert.equal(a.scale.value,512*(sidecar.modelScale??1.3)/b.CanvasWidth)
   const ids=native.model.parameters.ids,values=new Map()
   const model={coreModel:{getModel:()=>native.model,getParameterCount:()=>ids.length,
     getParameterIndex:name=>ids.indexOf(name),setParameterValueByIndex:(i,v)=>values.set(ids[i],v)},
     on(_key,fn){fn()}}
   c.mgPages38.bindPose7113(model,()=>({cheek:-1,soulGem:1}))
   if(ids.includes('ParamCheek'))assert.equal(values.get('ParamCheek'),-1)
   if(ids.includes('ParamSoulgem'))assert.equal(values.get('ParamSoulgem'),1)
   native.step(0,{mouth:1,lipSynch:0})
   if(ids.includes('ParamMouthOpenY'))assert.equal(native.model.parameters.values[ids.indexOf('ParamMouthOpenY')],0)
   native.release()
 }
 return assets.length
}
;(async()=>{
 // Irina's school outfit 305901 reuses 305900's cues but an installed
 // costume script, when present, must win over the base actor's poses.
 const bank='vo_char_3059_00_33',calls=[],poses=[],readScript=c.advLoad
 c.webkit={messageHandlers:{magiaPacks:{postMessage:async m=>{
   calls.push([m.op,m.id])
   return -1
 }}}}
 const play=()=>c.mgPages38.animate(bank,'305901',f=>poses.push([f.id,f.motion]),false)
 await play()
 assert.deepEqual(calls,[['generalPresent','305901']])
 assert.deepEqual(seen.splice(0),['/magica/resource/scenario/json/general/305900.json'])
 assert.deepEqual(poses.splice(0),[[305900,0]])
 c.webkit.messageHandlers.magiaPacks.postMessage=async()=>1
 c.advLoad=async url=>{
   seen.push(url)
   return {ok:true,json:()=>({story:{group_1:[{chara:[{voice:bank,id:305901,motion:100}]}]}})}
 }
 await play()
 assert.deepEqual(seen.splice(0),['/magica/resource/scenario/json/general/305901.json'])
 assert.deepEqual(poses.splice(0),[[305901,100]])
 c.mgPages38.cancelMotion()
 c.advLoad=readScript
 delete c.webkit
 for(const id of ['101152','130200','210300','210400','210402']){
   assert(ranges[id][0].FileReferences.Motions.Idle.length)
   assert(source('docs/resource-catalog/ios-resource-call-list.txt').includes('/live2d_v4/'+id+'/params.json'))
 }
 // A solo companion uses a shared bank. Only its own motions survive,
 // even when the final row in the real script contains just the lead.
 const solo=[]
 await c.mgPages38.animate('vo_char_1102_00_01','110202',frame=>{
   assert.equal(String(frame.id),'110202')
   if(Number.isInteger(frame.motion))solo.push(frame.motion)
 },false)
 for(let i=0;timers.size&&i<10;i++)await advance([...timers.values()][0].ms)
 assert.deepEqual(solo,[1,100,300,0])
 c.mgPages38.cancelMotion()
 const kaede=actor('101152'),yachiyo=actor('130200')
 kaede.params7113=await params('101152')
 yachiyo.params7113=await params('130200')
 assert.equal(await params('210300'),undefined)
 const requests=seen.length
 assert.equal(await params('../000'),undefined);assert.equal(seen.length,requests)
 assert.equal(yachiyo.params7113.modelScale,1.3)
 assert.equal(kaede.params7113.modelScale,1.2)
 await c.mgParams7113('/magica/resource/image_native/live2d/101152/model.model3.json')
 assert.match(seen.at(-1),/\/live2d\/101152\/params.json$/)
 const tap={clientWidth:480,clientHeight:516,offsetLeft:110,offsetTop:60,
   offsetParent:stage,style:style(),classList:{contains:s=>s==='live2dArea'}}
 const app={view:{style:style()},renderer:{resize(w,h){app.size=[w,h]}}}
 c.mgLayout45(tap,app,kaede,null,{x:380,y:288})
 assert.deepEqual(app.size,[1024,576]);assert.equal(app.view.style.top,'-60px')
 assert.equal(app.view.style.left,'-110px');assert.equal(tap.style['z-index'],'1')
 assert.equal(kaede.position.x,380)
 assert.equal(kaede.scale.value,1024*1.2/4800)
 const size=kaede.scale.value
 const y=kaede.position.y
 tap.offsetTop=-28;tap.clientHeight=700
 c.mgLayout45(tap,app,kaede,null,{x:380,y:288})
 assert.deepEqual(app.size,[1024,576]);assert.equal(app.view.style.top,'28px')
 assert.equal(kaede.position.y,y)
 tap.clientHeight=420;tap.offsetTop=156
 c.mgLayout45(tap,app,kaede,null,{x:380,y:288})
 assert.equal(kaede.scale.value,size)
 c.mgLayout45(tap,app,kaede,yachiyo,{x:540,y:288,subX:-60,subY:0})
 assert.equal(kaede.position.x,244);assert.equal(yachiyo.position.x,480)
 const earlier=yachiyo.position.y
 c.mgLayout45(tap,app,kaede,yachiyo,{x:812,y:168,subX:-300,subY:240})
 assert.equal(yachiyo.position.x,512);assert.equal(yachiyo.position.y,earlier+120)
 for(const [fullscreen,x,subX,left,right] of [[false,400,-80,104,320],[true,692,-60,396,632]]){
   full=fullscreen
   const data={id:'210400',subId:210402,x,y:288,subX,subY:0,key:cue}
   assert(c.command('game:311,'+JSON.stringify(data)))
   await flush();await advance(95)
   const [b,a]=canvas.stage.children
   assert.equal(a.outfit,'210400');assert.equal(b.outfit,'210402')
   assert.equal(a.position.x,left);assert.equal(b.position.x,right)
   assert.equal(a.alpha,1);assert.equal(b.alpha,1)
   a.tick();b.tick()
   assert.deepEqual(a.mouth,[]);assert.deepEqual(b.mouth,[0])
   assert.match(a.poses[0],/motion_100/)
   await advance(4900)
   a.tick();b.tick()
   assert.deepEqual(a.mouth,[0]);assert.deepEqual(b.mouth,[0])
   assert.match(b.poses.at(-1),/motion_200/)
   c.mgPages38.cancelMotion()
   a.tick();assert.deepEqual(a.mouth,[0])
   c.command('game:312')
   assert(a.destroyed&&b.destroyed)
 }
 const viewer=read('collection.js')
 const scope={engine:app,actor:kaede,mgTalk:{pref:{}},$:()=>stage,full:false}
 const js=viewer.slice(viewer.indexOf('const mgBounds45='),viewer.indexOf('function clear()'))
 vm.runInNewContext(js+';layout()',scope)
 assert.equal(kaede.scale.value,size)
 scope.full=true
 scope.layout()
 assert.equal(kaede.scale.value,Math.min(1024/2400,576/3100)*.95)
 const count=checkRealMocs()
 console.log('Actor checks passed: sidecars, CN positions, dual voices, fullscreen and '+count+' Web/story models at 16:9 and 4:3')
})().catch(error=>{console.error(error);process.exitCode=1})
