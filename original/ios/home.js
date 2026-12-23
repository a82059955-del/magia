;(function(){
 const rows=/*HOME_CATALOG*/[]
 const data=new Map(rows.map(r=>[r.id,r]))
 const viewKey='magia_display_only'
 let displayOnly='',urls=[],expanded=false
 const expansion=mgStagePacks.ready('5').then(ok=>expanded=ok)
 const cookie='magia_prologue_103401'
 const read=k=>document.cookie.split('; ').find(s=>s.startsWith(k+'='))?.slice(k.length+1)
 const save=(k,v)=>{document.cookie=k+'='+v+'; Path=/magica/; SameSite=Strict; Max-Age=31536000'}
 if(read(cookie)==='seen')localStorage.setItem('watchPuellaHistoriaPrologue','true')
 window.rememberIntro=()=>save(cookie,'seen')
 let observer,host,active='',requested='101450',engine,actor,seq=0,tap=0
 displayOnly=data.has(read(viewKey))?read(viewKey):''
 const first=cid=>{const list=data.get(cid).models;return (list.find(m=>m[2])||list[0])[0]}
 const available=cid=>data.get(cid)?.models.filter(m=>m[2]||expanded).map(m=>m[0])||[]
 function clearUrls(list){for(const u of list.splice(0))URL.revokeObjectURL(u)}
 function resize(){
   if(!host?.isConnected||!actor)return
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   engine.renderer.resize(w,h)
   actor.scale.set(h*1.76*mgTalk.pref.scale/100/actor.internalModel.height)
   actor.position.set(w*(.5+mgTalk.pref.shift/100),-h*.065)
 }
 function portrait(){
   const cid=active.slice(0,4),card=roster[cid]?.card
   const image=card?'resource/image_native/card/image/card_'+card+'_m.png':data.get(cid).image
   host.style.background='center / contain no-repeat url(/magica/'+image+')'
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
   if(displayOnly){
     if(source==='touch'&&host.dataset.pending!=='yes'){
       mgTalk.say();host.dataset.reactions=String(++tap)
     }
     return
   }
   if(voice.slice(8,12)!==active.slice(0,4))return
   if(id!=null&&String(id).slice(0,4)!==active.slice(0,4))return
   pending={voice,source,model:active}
   if(host.dataset.pending!=='yes')deliver()
 }
 window.openTalk=()=>{pending=null;mgTalk.panel()}
 async function mount(id){
   const target=document.querySelector('#MyPage .live2dArea')
   if(!target||!id||!available(id.slice(0,4)).includes(id))return
   if(host===target&&active===id&&(target.dataset.render==='live'||target.dataset.pending==='yes'))return
   const request=++seq
   observer?.disconnect()
   if(host!==target){host=target;tap=0}
   pending=null;host.dataset.pending='yes'
   mgTalk.stop();active=id;host.dataset.outfit=id
   mgTalk.attach({actor:()=>actor?.outfit===active?actor:null,host:()=>host,id:()=>active,layout:resize})
   engine?.view.remove()
   engine?.stop()
   portrait()
   const tmp=[]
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
       const valid=()=>seq===request&&target.isConnected
       const remote=!mgLocalModels.has(id)
       const src=remote?await mgStagePacks.model(id,tmp,valid):mgStagePacks.local(id)
       if(!valid())return
       if(!src)throw Error('扩展模型不可用')
       const next=await PIXI.live2d.Live2DModel.from(src,{autoInteract:false,motionPreload:'IDLE'})
       if(!valid()){next.destroy({children:true,texture:remote,baseTexture:remote});return}
       if(actor){engine.stage.removeChild(actor);actor.destroy({children:true,texture:!!urls.length,baseTexture:!!urls.length})}
       clearUrls(urls);urls=tmp.splice(0)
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
   }catch(e){console.warn('Live2D',String(e));if(request===seq){engine?.view.remove();portrait();window.iosGame?.notice('模型读取失败，请校验 Live2D 资源包或切换服装')}}
   finally{clearUrls(tmp);if(request===seq){delete target.dataset.pending;deliver()}}
 }
 function outfits(){return available(requested.slice(0,4))}
 function key(){return 'magia_fit_'+requested.slice(0,4)}
 function standard(){return outfits().includes(requested)?requested:outfits()[0]}
 function restore(){
   const chosen=read(key())||read('magia_home_outfit')
   mount(outfits().includes(chosen)?chosen:standard())
 }
 let gameModel=''
 window.homeCharacter=info=>{
   gameModel=String(info.id)
   requested=displayOnly?first(displayOnly):gameModel
   if(!data.has(requested.slice(0,4)))return
   if(!available(requested.slice(0,4)).length)expansion.then(()=>{if(!expanded){requested=gameModel;displayOnly='';restore()}})
   restore()
   if(!displayOnly&&info.key&&info.key!=='idle')window.homeVoice(info.key,'greeting',gameModel)
 }
 expansion.then(()=>{if(expanded&&gameModel)restore()})
 function dress(id){
   if(!host?.isConnected||!outfits().includes(id))return
   save(key(),id);mount(id)
   const label=data.get(id.slice(0,4)).models.find(m=>m[0]===id)?.[1]
   iosGame.notice((label||'服装 '+id.slice(4))+' · '+(outfits().indexOf(id)+1)+' / '+outfits().length)
 }
 window.mgHome={
  rows,available,expansion,get selected(){return active.slice(0,4)},get outfit(){return active},
  async select(cid,leader,owned){
   if(!data.has(cid))return
   await expansion
   if(!available(cid).length)throw Error('请先在资源管理安装 Live2D 包')
   const previous=displayOnly
   displayOnly=owned?'':cid
   save(viewKey,displayOnly)
   if(owned&&cid!==leader){
    try{await iosGame.leader(cid)}catch(e){displayOnly=previous;save(viewKey,previous);throw e}
    return
   }
   requested=owned?(gameModel||first(cid)):first(cid)
   restore()
  },
  // MyPage owns the selection, the list order and the userLive2d/set request.
  gameOutfit(id){
   if(!inHome()||!/^\d{6}$/.test(String(id)))return
   id=String(id)
   if(id.slice(0,4)!==gameModel.slice(0,4))return
   if(!available(id.slice(0,4)).includes(id)){
    iosGame.notice('该服装的模型尚未安装')
    return
   }
   displayOnly=''
   save(viewKey,'')
   requested=gameModel=id
   save(key(),'')
   save('magia_home_outfit','')
   mount(id)
  },dress
 }
 window.changeOutfit=()=>{const ids=outfits();dress(ids[(ids.indexOf(active)+1)%ids.length])}
 window.resetOutfit=()=>dress(standard())
})()
