"""V27 native CN scenes and display lifetimes."""
from pathlib import Path
import json, re
from cn_web_v17 import once
from cn_web_v21 import between
from cn_web_v24 import stage as previous

def bundled_models(root):
    # Only use native home playback for complete CN models. A v4 .moc3
    # alongside the old path cannot stand in for a Cubism 2 .moc.
    models=[]
    for spec in sorted((Path(root).parent/'resource/image_native/live2d').glob('*/model.json')):
        folder=spec.parent
        if not re.fullmatch('[0-9]{6}',folder.name):continue
        try:
            data=json.loads(spec.read_bytes())
            if not isinstance(data,dict) or data.get('model')!='model.moc':continue
            with (folder/'model.moc').open('rb') as f:
                if f.read(3)!=b'moc':continue
            images=data.get('textures')
            if not isinstance(images,list) or not images:continue
            if all(isinstance(name,str) and re.fullmatch(r'model\.[0-9]+/texture_[0-9]+\.png', name)
                   and (folder/name).is_file() and (folder/name).stat().st_size>24 for name in images):
                models.append(folder.name)
        except (ValueError,OSError):
            continue
    return models

DISPLAY=r""" /* MG25_DISPLAY */ /* MG26_NATIVE */ /* MG27_NATIVE */
 const stock26=new Set(MODELS26)
 let memory27=0,miniSerial22=0,backgroundTask=null,owner26=null
 function stopMini(){
  ++miniSerial22
  if(layers.delete(431)){send('game:431');sync()}
 }
 function mini22(c){
  stopMini()
  if(!miniPage())return
  let data
  try{data=JSON.parse(c.slice(9))}catch{return}
  const id=String(data?.id),serial=miniSerial22,page=location.href
  if(!/^\d{6}$/.test(id))return
  const valid=()=>serial===miniSerial22&&page===location.href&&miniPage()
  function present(){
   if(!valid())return
   if(backgroundTask){backgroundTask.then(present,()=>{});return}
   if(!send(c))return
   layers.add(431);sync()
   window.__mgStory18?.('miniSent',id)
  }
  // Bundle and imported sets share the same native probe and delayed presentation.
  Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'22',op:'mini',id}))
   .then(ready=>{
    if(ready!==1||!valid())return
    if(window.requestAnimationFrame)window.requestAnimationFrame(present)
    else present()
   }).catch(e=>console.warn('mini26',id,e))
 }

 // StorySceneLayer calls this directly. These are notifications, never
 // completion replies for a reward, gacha, compose, or a story transition.
 let captionSerial27=0,voice261=null,homeKey27='',section27=0,sectionPlayed27=false,sectionSpoke27=false
 function homeCmd27(c,data){
  let key=data?.voice||data?.key
  if(typeof key==='string'&&!window.mgLines?.[key])key=key.replace(/_([0-9])$/,'_0$1')
  if(homeKey27)window.mgTalk?.caption27?.('')
  homeKey27=''
  if(typeof key!=='string'||!/^vo_char_[0-9_]+$/.test(key)||!window.mgTalk?.caption27||
      !window.mgLines?.[key]?.[0]||window.mgTalk.pref?.sub===false||data.txtVisible==='false')return c
  homeKey27=key
  const turn=++captionSerial27
  // A client that suppresses notifications with txtVisible=false still gets the line.
  setTimeout(()=>{
   if(turn===captionSerial27&&homeKey27===key&&owner26===location.hash&&route()==='MyPage')
    window.mgTalk?.caption27?.(key)
  },250)
  return c.slice(0,9)+JSON.stringify({...data,txtVisible:'false'})
 }
 function sectionVoice27(id){
  const turn=++section27
  sectionSpoke27=false
  const active=()=>turn===section27&&owner26===location.hash&&layers.has(312)&&!sectionSpoke27
  Promise.resolve().then(()=>active()&&window.webkit?.messageHandlers?.magiaPacks?.postMessage({key:'27',op:'sectionVoice',id}))
   .then(cue=>{
    if(!active()||typeof cue!=='string'||!/^vo_[A-Za-z0-9_-]{1,128}$/.test(cue))return
    setTimeout(()=>{
     if(active())sectionPlayed27=window.__mgSound19?.('game:120,'+cue)===true
    },450)
   }).catch(()=>{})
 }

 if(typeof window.voiceCallback!=='function'){
  window.voiceCallback=function voiceCallback261(value){
   if(!owner26||owner26!==location.hash||!layers.has(312)||typeof value!=='string'||value.length>256)return
   const show=value.startsWith('show_')
   if(!show&&!value.startsWith('hide_'))return
   const cue=value.slice(5)
   if(!show&&(voice261===null||(cue&&voice261!==cue)))return
   voice261=show?cue:null
   if(route()==='QuestBattleSelect'&&show)sectionSpoke27=true
   if(route()==='MyPage'){
    if(show)++captionSerial27
    if(show&&homeKey27)window.mgTalk?.caption27?.(homeKey27)
    if(!show)window.mgTalk?.caption27?.('')
   }
   window.__mgStory18?.(show?'voiceShow261':'voiceHide261','')
   window.jQuery?.('#commandDiv').trigger('voiceCallback',[value])
  }
 }
 function popActor(){
  voice261=null
  ++captionSerial27
  if(homeKey27)window.mgTalk?.caption27?.('')
  homeKey27=''
  ++section27
  if(sectionPlayed27)window.__mgSound19?.('game:121')
  sectionPlayed27=false
  owner26=null
  if(layers.delete(312)){send('game:312');sync()}
 }
 function generalStory(c,op){
  if(op===312){popActor();return true}
  if(op!==311){
   if(owner26===location.hash&&layers.has(312)){
    if(route()==='MyPage'&&op===481){
     try{c=homeCmd27(c,JSON.parse(c.slice(9)))}catch{return true}
    }
    send(c)
   }
   return true
  }
  let data
  try{data=JSON.parse(c.slice(9))}catch{return true}
  const section=route()==='QuestBattleSelect'&&String(data?.id)==='0'&&/^\d{1,12}$/.test(String(data?.key))
  if(!section&&!/^\d{6}$/.test(String(data?.id)))return true
  popActor()
  owner26=location.hash;layers.add(312)
  if(route()==='MyPage')c=homeCmd27(c,data)
  if(!send(c)){owner26=null;layers.delete(312)}
  else if(section)sectionVoice27(String(data.key))
  sync()
  return true
 }
 let composeCancel
 function compose25(c){
  if(!/^MemoriaCompose/.test(route()))return false
  if(composeCancel)return true
  const page=location.href,div=window.$('#commandDiv')
  let timer
  function cancel(){
   clearTimeout(timer);div.off('nativeCallback.mg25',cancel);composeCancel=null
  }
  composeCancel=cancel
  div.one('nativeCallback.mg25',cancel)
  // The POST has already committed. Only finish the UI, never retry compose.
  function complete(){
   if(composeCancel!==cancel)return
   cancel()
   if(location.href===page){
    window.gameCommand('game:400,true')
    div.trigger('nativeCallback',[{}])
   }
  }
  const sent=send(c)
  if(composeCancel===cancel)timer=setTimeout(complete,sent?15000:0)
  return true
 }
"""

def stage(root,audit=False):
    previous(root,audit=audit)
    d=Path(root)/'www/magica'
    p=d/'entry.js'
    s=p.read_text()
    s=between(s,' let shopTicket=',' function dispatch(c,prepared=false){',DISPLAY)
    s=once(s,'new Set(MODELS26)','new Set('+json.dumps(bundled_models(root))+')')
    s=once(s,'function dispatch(c,prepared=false)','function dispatch(c)')
    s=once(s,'430:431,432:433','432:433')
    s=once(s,'420:421,','')
    s=once(s,'if(op===430&&!prepared)','if(op===430)')
    s=once(s,'  if(op===431)++miniSerial22',"""  if(op===431){stopMini();return true}
  if(op===251)return compose25(c)
  if(op===490){
   if(!['MemoriaTop','GachaTop'].includes(route()))return false
   let ids
   try{ids=JSON.parse(c.slice(9))}catch{return true}
   if(!Array.isArray(ids)||!ids.length||ids.length>100||!ids.every(i=>/^[1-9][0-9]{0,8}$/.test(String(i))))return true
   const ticket=++memory27,page=location.hash
   const show=()=>{
    if(ticket!==memory27||page!==location.hash)return
    if(backgroundTask){backgroundTask.then(show,()=>{});return}
    if(layers.delete(491))send('game:491')
    if(send(c))layers.add(491)
    sync()
   }
   if(backgroundTask)backgroundTask.then(show,()=>{})
   else show()
   return true
  }
  if(op===491){++memory27;if(layers.delete(491))send(c);sync();return true}
  if(op===341&&route()==='SubQuest'){
   if(layers.delete(342))send('game:342')
   if(send(c))layers.add(342)
   sync();return true
  }
  if(op===343)return layers.has(342)&&route()==='SubQuest'&&send(c)
  if(owner26&&owner26!==location.hash)popActor()
  if(route()==='MyPage'){
   if(op===311){
    let data
    try{data=JSON.parse(c.slice(9))}catch{return true}
    if(stock26.has(String(data?.id))&&(!data.subId||stock26.has(String(data.subId)))){
     window.mgNativeHome26?.()
     return generalStory(c,op)
    }
    if(owner26)popActor()
    return false
   }
   if(owner26&&[312,481,482].includes(op))return generalStory(c,op)
  }
  if([311,312,481,482].includes(op)&&['ShopTop','QuestBattleSelect'].includes(route()))return generalStory(c,op)
  if(op===312&&owner26){popActor();return true}""")
    s=once(s,"  if(route()==='ShopTop'&&[311,312,481,482].includes(op))return shopCommand(c,op)","")
    s=once(s,"  if(route()!=='ShopTop')leaveShop()","  if(owner26&&owner26!==location.hash)popActor()")
    s=once(s,"'CharaCollection','BackgroundSet','ShopTop'","'CharaCollection','BackgroundSet'")
    s=once(s,"['#/BackgroundSet','#/ShopTop'].includes(location.hash.split('?')[0])","location.hash.split('?')[0]==='#/BackgroundSet'")
    s=once(s,"   const generation=++backgroundSerial","   backgroundTask=null;const page27=location.hash,generation=++backgroundSerial")
    s=once(s,"   Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'23',op:'background',name}))","   const task=Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'23',op:'background',name}))")
    s=once(s,'     .then(ready=>ready===1?commit():fallback(),fallback)',"""     .then(ready=>ready===1?commit():fallback(),fallback)
     .finally(()=>{if(backgroundTask===task)backgroundTask=null})
   backgroundTask=task""")
    s=once(s,"    if(send(c)){\n     bg=c;sync();","    if(bg===c&&layers.has(431))return\n    if(send(c)){\n     bg=c;sync();")
    for line in ["  if(op===422)return layers.has(421)&&send(c)","  if(op===430&&!miniPage())return false","   if(route()==='QuestBattleSelect'&&String(data?.id)==='0')return true"]:
        s=once(s,line,'')
    s=once(s,'++miniSerial22;leaveShop();clear()', 'stopMini();composeCancel?.();popActor();clear()')
    s=once(s,'  ++miniSerial22\n  if(owner26',"""  stopMini();composeCancel?.()
  if(route()!=='SubQuest'&&layers.has(342))dispatch('game:342')
  if(owner26""")
    s=once(s,"  if(!miniPage()&&layers.has(431))dispatch('game:431')",'')
    s=once(s,"   if(!host){\n     const mark=serial","   if(!host||!host.clientWidth||!host.clientHeight){\n     const mark=serial")
    s=once(s,'if(attempt<5)setTimeout','if(attempt<25)setTimeout')
    s=once(s,' const box=panel.querySelector(\'.stage\'),pool=new Map()',""" let observer25
 const box=panel.querySelector('.stage'),pool=new Map()""")
    s=once(s,'  app.renderer.resize(w,h)','  if(w&&h)app.renderer.resize(w,h);else return')
    s=once(s,"box.append(app.view);window.addEventListener('resize',fit);fit()", """box.append(app.view);window.addEventListener('resize',fit);fit()
    if(window.ResizeObserver){observer25=new ResizeObserver(fit);observer25.observe(panel)}""")
    s=once(s,'closed=true;clearTimeout(delay);transition','observer25?.disconnect();closed=true;clearTimeout(delay);transition')
    s=once(s,' window.mgHomeRefresh23=()=>{',' let homeTimer25\n window.mgHomeRefresh23=(retry=0)=>{\n   clearTimeout(homeTimer25)')
    s=once(s,"   if(!target||target.dataset.pending==='yes')return","""   if(!target||target.dataset.pending==='yes'||!target.clientWidth||!target.clientHeight){
     if(retry<24)homeTimer25=setTimeout(()=>window.mgHomeRefresh23(retry+1),100)
     return
   }""")
    s=once(s,"    }catch(e){if(valid())console.warn('扩展模型',id,e)}","""    }catch(e){if(valid())console.warn('扩展模型',id,e)}
    // An optional motion missing from the ZIP catalog must not suppress a loose model.
    if(!r.actor&&valid()&&looseModels18.has(id)){
     try{r.actor=await from(location.origin+'/magica/resource/image_native/live2d_v4/'+id+'/model.model3.json')}
     catch(e){if(valid())console.warn('live2d25',id,e)}
    }""")
    # Prevent a deferred web restore from painting over the CN home scene.
    s=once(s," let gameModel=''",""" let gameModel=''
 window.mgNativeHome26=()=>{
   gameModel=''
   clearTimeout(homeTimer25)
   if(host||actor)window.mgStoryStart21?.()
 }""")
    s=once(s,"  if(!current())clear()", "  if(route()!=='MyPage'&&!current())clear()")
    s=once(s,"   if(!inHome()||!actor||!engine){restore();return}","""   if(!inHome()||!actor||!engine||actor.outfit!==active){restore();return}
   if(engine.renderer.gl?.isContextLost())return
   const view=engine.view
   view.style.display='block'
   view.style.width=target.clientWidth+'px'
   view.style.height=target.clientHeight+'px'""")
    s=once(s,'observer=new ResizeObserver(resize)',"""observer=new ResizeObserver(()=>{
       if(request===seq&&inHome())window.mgHomeRefresh23()
     })""")
    s=once(s,"   engine.start();resize();engine.renderer.render(engine.stage)","""   engine.start();resize();engine.renderer.render(engine.stage)
   if(target.clientWidth&&view.getBoundingClientRect().width===0&&retry<24)
     homeTimer25=setTimeout(()=>window.mgHomeRefresh23(retry+1),100)""")
    if s.count('if(generation!==backgroundSerial)return')!=2:raise ValueError('background generation checks changed')
    s=s.replace('if(generation!==backgroundSerial)return','if(generation!==backgroundSerial||page27!==location.hash)return')
    s=once(s,'(?:GachaTop|ShopTop|','(?:MemoriaTop|GachaTop|ShopTop|')
    s=once(s,'432:433,470:471,490:491','432:433,470:471')
    s=once(s,'[432,470,490]','[432,470]')
    s=once(s,"  if(route()!=='GachaTop')for(const op of [433,471,491])","  dispatch('game:491')\n  if(route()!=='GachaTop')for(const op of [433,471])")
    s=once(s,"stopMini();composeCancel?.();popActor();clear()", "stopMini();dispatch('game:491');composeCancel?.();popActor();clear()")
    s=once(s,"   if(!filename.endsWith('.ExportJson')){", """   if(!filename.endsWith('.ExportJson')&&['QuestBattleSelect','SubQuest','MainQuest','CharaQuest','GachaTop'].includes(route())){
    if(bg===c)return true
    if(send(c)){bg=c;sync();window.__mg16bg=6;return true}
   }
   if(!filename.endsWith('.ExportJson')){""")
    p.write_text(s)
    p=d/'talk/talk.js'
    t=once(p.read_text(),'function show(line,key22){','function show(line,key22,host27){')
    t=once(t,'el.textContent=line;ctx.host().append(el)','el.textContent=line;(host27||ctx.host()).append(el)')
    t=once(t,'window.mgTalk={get currentCue()',"""let nativeCaption27
function caption27(key){
 nativeCaption27?.remove()
 nativeCaption27=null
 const host=document.getElementById('MyPage')
 if(!host||!key||!pref.sub||!window.mgLines?.[key]?.[0])return
 show(text(key),key,host)
 nativeCaption27=host.querySelector('#mgCaption')
}
window.mgTalk={caption27,get currentCue()""")
    t=once(t,'timer=setTimeout(()=>el.remove(),home?', 'if(host27){setTimeout(()=>el.remove(),Math.max(duration,30000));return}\n timer=setTimeout(()=>el.remove(),home?')
    p.write_text(t)
    p=d/'js/gacha/GachaAnimation.js'
    p.write_text(once(p.read_text(),'finish(true)},6000)','finish(true)},30000)'))
    p=d/'js/view/chara/CharaImgView.js'
    p.write_text(once(p.read_text(),'this.$el.html(this.template({model:this.model.toJSON()}));',r"""var m=this.model.toJSON();
m.displayCardId=m.displayCardId||m.cardId||m.card?.cardId;
this.$el.html(this.template({model:m}));
var img=this.el.querySelector('img[data-nativeimgkey]');
if(img&&window.mgImage20){
 window.mgImage20(img,{});
 img.addEventListener('load',function(){if(img.isConnected)img.parentNode.style.opacity='1'},{once:true})
}"""))
