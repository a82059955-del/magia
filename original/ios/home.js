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
   actor.scale.set(h*1.76*mgTalk.pref.scale/100/actor.internalModel.height)
   actor.position.set(w*(.5+mgTalk.pref.shift/100),-h*.065)
 }
 function portrait(){
   host.style.background='center bottom / contain no-repeat url(/magica/resource/image_native/card/image/card_'+roster[active.slice(0,4)].card+'_m.png)'
   host.dataset.render='portrait'
 }
 let pending=null
 function inHome(){
   return host?.isConnected && document.querySelector('#MyPage .live2dArea')===host &&
    !document.getElementById('magiaStory') && location.hash.split('?')[0]==='#/MyPage'
 }
 window.homeVoiceStop=()=>{
   pending=null
   if(host?.isConnected)mgTalk.stop()
 }
 function deliver(){
   if(!pending||!inHome()||pending.model!==active)return
   if(host.dataset.render!=='portrait'&&actor?.outfit!==active)return
   const event=pending
   pending=null
   if(mgTalk.fromGame(event.voice,event.source)){
     if(event.source!=='greeting')host.dataset.reactions=String(++tap)
   }
 }
 window.homeVoice=(voice,source,id)=>{
   if(!inHome()||typeof voice!=='string'||!/^vo_char_\d{4}_\d{2}_\d{2}$/.test(voice))return
   if(voice.slice(8,12)!==active.slice(0,4))return
   if(id!=null&&String(id).slice(0,4)!==active.slice(0,4))return
   pending={voice,source,model:active}
   if(host.dataset.pending!=='yes')deliver()
 }
 window.openTalk=()=>{pending=null;mgTalk.panel()}
 async function mount(id){
   const target=document.querySelector('#MyPage .live2dArea')
   if(!target||!window.magiaModels.includes(id))return
   if(host===target&&active===id)return
   const request=++seq
   observer?.disconnect()
   if(host!==target){host=target;tap=0}
   pending=null;host.dataset.pending='yes'
   mgTalk.stop();active=id;host.dataset.outfit=id
   mgTalk.attach({actor:()=>actor?.outfit===active?actor:null,host:()=>host,id:()=>active,layout:resize})
   portrait()
   try{
     if(!engine){
       PIXI.live2d.config.sound=false
       engine=new PIXI.Application({backgroundAlpha:0,resolution:Math.min(1.5,devicePixelRatio),autoDensity:true,antialias:true})
       engine.view.style.cssText='position:absolute;left:0;top:0;pointer-events:none;background:transparent'
       engine.view.addEventListener('webglcontextlost',()=>{engine.view.remove();portrait()})
       addEventListener('resize',resize)
       new MutationObserver(()=>{if(!host.isConnected){engine.stop();mgTalk.stop()}}).observe(document.body,{childList:true,subtree:true})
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
   finally{if(request===seq){delete target.dataset.pending;deliver()}}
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
   if(info.key&&info.key!=='idle')window.homeVoice(info.key,'greeting',id)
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
