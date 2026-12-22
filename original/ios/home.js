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
   host.style.background='center bottom / contain no-repeat url(/magica/resource/image_native/card/image/card_'+roster[active.slice(0,4)].card+'_m.png)'
   host.dataset.render='portrait'
 }
 let captionTimer
 function react(){
   if(!actor)return
   const refs=actor.internalModel.settings.json.FileReferences
   const motions=refs.Motions.Tap.length,faces=refs.Expressions.length
   const cid=active.slice(0,4)
   const code=String(33+tap%8)
   const line=window.homeLines['vo_char_'+cid+'_'+active.slice(4)+'_'+code]||window.homeLines['vo_char_'+cid+'_00_'+code]
   if(line){
    document.getElementById('mgCaption')?.remove()
    const bubble=document.createElement('div')
    bubble.id='mgCaption'
    bubble.style.cssText='position:fixed;z-index:20001;bottom:6%;left:10%;width:44%;max-height:36vh;overflow:auto;pointer-events:none;padding:13px 22px;color:#562c49;font:19px/1.45 system-ui;background:#fffdf2f5;box-shadow:0 3px 18px #37153540;border:2px solid #d9b27c;border-radius:18px;text-align:left;white-space:pre-wrap'
    bubble.textContent=line[0].replace(/@/g,'\n').replace(/\[text\w+:(.*?)\]/g,'$1')
    host.appendChild(bubble)
    clearTimeout(captionTimer)
    captionTimer=setTimeout(()=>bubble.remove(),Math.max(4800,line[0].length*145))
   }
   const pose=refs.Motions.Tap.findIndex(x=>x.File.endsWith('motion_'+String(line?.[2]).padStart(3,'0')+'.motion3.json'))
   const face=refs.Expressions.findIndex(x=>x.File.endsWith('/'+line?.[1]))
   if(motions)actor.motion('Tap',pose>=0?pose:tap%motions,3)
   if(faces)actor.expression(face>=0?face:(tap+1)%faces)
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
 function outfits(){return magiaModels.filter(n=>n.startsWith(requested.slice(0,4)))}
 function key(){return 'magia_fit_'+requested.slice(0,4)}
 function standard(){return outfits().includes(requested)?requested:outfits()[0]}
 window.homeCharacter=info=>{
   const id=String(info.id)
   if(!roster[id.slice(0,4)])return
   requested=id
   const chosen=read(key())||read('magia_home_outfit')
   mount(outfits().includes(chosen)?chosen:standard())
 }
 function dress(id){
   if(!host?.isConnected||!id)return
   save(key(),id)
   mount(id)
   const label=roster[id.slice(0,4)].labels[id]
   iosGame.notice((label||'服装 '+id.slice(4))+' · '+(outfits().indexOf(id)+1)+' / '+outfits().length)
 }
 window.changeOutfit=()=>{const ids=outfits();dress(ids[(ids.indexOf(active)+1)%ids.length])}
 window.resetOutfit=()=>dress(standard())
})()
