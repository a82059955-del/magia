let cues,engine,actor,activeURLs=[],loading=null,imageURL='',renderID=0,chosenBG=''
function releaseImage(){if(imageURL)URL.revokeObjectURL(imageURL);imageURL='';chosenBG=''}
function disposeModel(){
 renderID++
 if(actor){actor.destroy({children:true,texture:true,baseTexture:true});actor=null}
 if(engine){engine.destroy(true,{children:true});engine=null}
 activeURLs.forEach(x=>URL.revokeObjectURL(x));activeURLs=[]
}
function addScript(file){
 return new Promise((ok,fail)=>{let s=document.createElement('script');s.src='Vendor/'+file+'.js';s.onload=ok;s.onerror=()=>fail(Error('无法载入 '+file));document.head.append(s)})
}
let startup
async function boot(){
 for(const file of ['core','pixi','display'])await addScript(file)
 PIXI.live2d.config.sound=false
}
function modelOptions(n){
 if(!files[5])return []
 return [...files[5].map.keys()].filter(k=>k.startsWith('live2d_v4/'+n)&&k.endsWith('/model.model3.json')).map(k=>k.split('/')[1]).filter(k=>k.slice(0,-2)===String(n)).sort()
}
async function createModel(num){
 await (startup??=boot())
 const pack=files[5],base='live2d_v4/'+num+'/',urls={}
 try{
  const config=JSON.parse(new TextDecoder().decode(await pack.load(base+'model.model3.json')))
  config.url='file:///models/'+num+'/model.model3.json'
  const refs=config.FileReferences
  const orig=Object.values(refs.Motions||{}).flat().filter(o=>o.File?.endsWith('.json')&&pack.map.has(base+o.File))
  refs.Motions={Idle:orig.slice(0,1),Tap:orig.slice(1)}
  refs.Expressions=(refs.Expressions||[]).filter(e=>pack.map.has(base+e.File))
  delete refs.DisplayInfo
  const paths=[refs.Moc,...refs.Textures,refs.Physics,refs.Pose,...orig.map(x=>x.File),...refs.Expressions.map(x=>x.File)].filter(Boolean)
  for(const f of new Set(paths)){
   const type=f.endsWith('.png')?'image/png':f.endsWith('.json')?'application/json':'application/octet-stream'
   const raw=await pack.load(base+f)
   urls[f]=URL.createObjectURL(new Blob([raw],{type}))
  }
  const settings=new PIXI.live2d.Cubism4ModelSettings(config)
  settings.resolveURL=f=>{if(!urls[f])throw Error('模型文件缺失');return urls[f]}
  const model=await PIXI.live2d.Live2DModel.from(settings,{autoInteract:false,autoUpdate:true,motionPreload:'IDLE'})
  model.number=num;model.faces=refs.Expressions;model.linked=Object.values(urls)
  return model
 }catch(e){Object.values(urls).forEach(x=>URL.revokeObjectURL(x));throw e}
}
function sizeModel(){
 const host=engine?.view.parentElement
 if(!host||!actor)return
 const w=host.clientWidth,h=host.clientHeight
 if(!w||!h)return
 engine.renderer.resize(w,h)
 actor.anchor.set(.5,0)
 actor.scale.set(h*1.56/actor.internalModel.height)
 actor.position.set(w/2,-h*.09)
}
function react(){
 if(!actor)return
 actor.motion('Tap',undefined,3)
 if(actor.faces.length)actor.expression(Math.floor(Math.random()*actor.faces.length))
}
async function showModel(host,num,face){
 if(!host||!host.isConnected||!num||!files[5])return
 const request=++renderID
 try{
  if(actor?.number!==num){
   if(loading)await loading.catch(()=>{})
   if(!host.isConnected||request!==renderID)return
   if(actor?.number!==num){
    const promise=createModel(num);loading=promise
    const next=await promise.finally(()=>{if(loading===promise)loading=null})
    if(request!==renderID||!host.isConnected){next.destroy({children:true,texture:true,baseTexture:true});next.linked.forEach(x=>URL.revokeObjectURL(x));return}
    if(!engine)engine=new PIXI.Application({backgroundAlpha:0,antialias:true,resolution:Math.min(2,devicePixelRatio),autoDensity:true})
    if(actor){engine.stage.removeChild(actor);actor.destroy({children:true,texture:true,baseTexture:true});activeURLs.forEach(x=>URL.revokeObjectURL(x))}
    activeURLs=next.linked;actor=next;engine.stage.addChild(actor)
   }
  }
  if(!host.isConnected||request!==renderID)return
  host.replaceChildren(engine.view);sizeModel();engine.start()
  if(face){const idx=actor.faces.findIndex(x=>x.Name===face||x.File.endsWith('/'+face));if(idx>=0)actor.expression(idx)}
  engine.view.onclick=react
 }catch(e){console.warn('Live2D',String(e));if(host.isConnected&&host.id==='guide')host.insertAdjacentHTML('beforeend','<small class="modelFail">此模型加载失败，请换装或换人</small>')}
}
if(typeof window!=='undefined'){
 window.addEventListener('resize',sizeModel)
 new MutationObserver(()=>{if(engine&&!engine.view.isConnected)engine.stop()}).observe(main,{childList:true,subtree:true})
}
async function artwork(el,key,path,background=false){
 const pack=files[key]
 if(!el||!pack||!pack.map.has(path))return
 try{
  if(!background||chosenBG!==path){
   const data=await pack.load(path)
   if(!el.isConnected)return
   releaseImage();imageURL=URL.createObjectURL(new Blob([data],{type:path.endsWith('.png')?'image/png':'image/jpeg'}));chosenBG=path
  }
  if(background){el.style.backgroundImage='url("'+imageURL+'")';el.style.backgroundSize='cover';el.style.backgroundPosition='center'}
  else el.src=imageURL
 }catch(e){console.warn(e)}
}
async function storyScene(i,j){
 const holder=main.querySelector?.('.canvas')
 if(!holder||holder.classList.contains('illustrated')||!files[4]&&!files[5])return
 try{
  cues??=inflate(unpack64('/*CUES*/'),'gzip').then(b=>JSON.parse(new TextDecoder().decode(b)))
  const rows=(await cues)[i]
  if(!holder.isConnected)return
  const [,bg,num,face]=rows.filter(x=>x[0]<=j).at(-1)||[]
  if(bg)artwork(holder,4,'bg/story/'+bg,true)
  if(num&&files[5]&&positions[i][j]!=='N'&&files[5].map.has('live2d_v4/'+num+'/model.model3.json')){
   const el=holder.querySelector('.visual')
   if(el.querySelector('.wide'))return
   await showModel(el,num,face)
  }
 }catch(e){console.warn(e)}
}
