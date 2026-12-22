;(function(){
 const cookie='magia_prologue_103401'
 const read=k=>document.cookie.split('; ').find(s=>s.startsWith(k+'='))?.slice(k.length+1)
 const save=(k,v)=>{document.cookie=k+'='+v+'; Path=/magica/; SameSite=Strict; Max-Age=31536000'}
 if(read(cookie)==='seen')localStorage.setItem('watchPuellaHistoriaPrologue','true')
 window.rememberIntro=()=>save(cookie,'seen')
 let observer,host,active='',requested='101450',engine,actor,seq=0,tap=0
 function resize(){
   if(!host?.isConnected||!actor)return
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   engine.renderer.resize(w,h)
   actor.scale.set(h*1.76/actor.internalModel.height)
   actor.position.set(w*.5,-h*.065)
 }
 function portrait(){
   host.style.background='center bottom / contain no-repeat url(/magica/home/portrait.png)'
   host.dataset.render='portrait'
 }
 function react(){
   if(!actor)return
   const refs=actor.internalModel.settings.json.FileReferences
   const motions=refs.Motions.Tap.length,faces=refs.Expressions.length
   if(motions)actor.motion('Tap',tap%motions,3)
   if(faces)actor.expression((tap+1)%faces)
   host.dataset.reactions=String(++tap)
 }
 async function mount(id){
   const target=document.querySelector('#MyPage .live2dArea')
   if(!target||!window.magiaModels.includes(id))return
   if(host===target&&active===id)return
   const request=++seq
   observer?.disconnect()
   if(host!==target){
     host?.removeEventListener('touchend',react)
     host=target
     host.addEventListener('touchend',react)
   }
   active=id;host.dataset.outfit=id
   portrait()
   try{
     if(!engine){
       PIXI.live2d.config.sound=false
       engine=new PIXI.Application({backgroundAlpha:0,resolution:Math.min(1.5,devicePixelRatio),autoDensity:true,antialias:true})
       engine.view.style.cssText='position:absolute;left:0;top:0;pointer-events:none;background:transparent'
       engine.view.addEventListener('webglcontextlost',()=>{engine.view.remove();portrait()})
       addEventListener('resize',resize)
       new MutationObserver(()=>{if(!host.isConnected)engine.stop()}).observe(document.body,{childList:true,subtree:true})
     }
     if(actor?.outfit!==id){
       const next=await PIXI.live2d.Live2DModel.from(location.origin+'/magica/home/'+id+'/model.model3.json',{autoInteract:false,motionPreload:'IDLE'})
       if(seq!==request||!target.isConnected){next.destroy();return}
       if(actor){engine.stage.removeChild(actor);actor.destroy({children:true,texture:true,baseTexture:true})}
       actor=next;actor.outfit=id;actor.anchor.set(.5,0)
       engine.stage.addChild(actor)
     }
     host.prepend(engine.view)
     observer=new ResizeObserver(resize)
     observer.observe(host)
     resize()
     engine.start()
     engine.renderer.render(engine.stage)
     host.style.background='none'
     host.dataset.render='live'
   }catch(e){console.warn('Live2D',String(e));if(request===seq){engine?.view.remove();portrait()}}
 }
 window.homeCharacter=info=>{
   const id=String(info.id)
   if(!window.magiaModels.includes(id))return
   requested=id
   const chosen=read('magia_home_outfit')
   mount(window.magiaModels.includes(chosen)?chosen:id)
 }
 window.changeOutfit=()=>{
   const ids=window.magiaModels
   if(!host?.isConnected)return
   const id=ids[(ids.indexOf(active)+1)%ids.length]
   save('magia_home_outfit',id)
   mount(id)
 }
 window.resetOutfit=()=>{save('magia_home_outfit','');mount(requested)}
})()
