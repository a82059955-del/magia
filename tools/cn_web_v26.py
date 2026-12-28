"""V26.1 native CN scenes and display lifetimes."""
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

def bundled_minis(root):
    # Keep the native synchronous command order for stock, self-contained sets.
    folder=Path(root).parent/'resource/image_native/mini/anime'
    result=[]
    for spec in sorted(folder.glob('mini_*_r.vfxj')):
        match=re.fullmatch(r'mini_([0-9]{6})_r',spec.stem)
        if not match:continue
        try:
            files=[folder/(spec.stem+suffix) for suffix in ('.ExportJson','0.plist','0.png')]
            if not all(f.is_file() and f.stat().st_size>24 for f in files):continue
            groups=json.loads(spec.read_bytes())['spark_gear_data']
            effects={item['name'] for group in groups for item in group.get('ef_list',[])}
            if not effects:continue
            for name in effects:
                if not re.fullmatch(r'[A-Za-z0-9_-]+\.vfxb',name):break
                with (folder/name).open('rb') as f:
                    if f.read(12)!=b'diuG\x04\0\0\0XFPS':break
            else:result.append(match[1])
        except (KeyError,ValueError,OSError,TypeError,AttributeError):
            continue
    return result

DISPLAY=r""" /* MG25_DISPLAY */ /* MG26_NATIVE */
 const stock26=new Set(MODELS26),minis26=new Set(MINIS26)
 let miniSerial22=0,backgroundTask=null,owner26=null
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
  if(minis26.has(id))return present()
  Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'22',op:'mini',id}))
   .then(ready=>{
    if(ready!==1||!valid())return
    if(window.requestAnimationFrame)window.requestAnimationFrame(present)
    else present()
   }).catch(e=>console.warn('mini26',id,e))
 }

 // StorySceneLayer calls this directly. These are notifications, never
 // completion replies for a reward, gacha, compose, or a story transition.
 let voice261=null
 if(typeof window.voiceCallback!=='function'){
  window.voiceCallback=function voiceCallback261(value){
   if(!owner26||owner26!==location.hash||!layers.has(312)||typeof value!=='string'||value.length>256)return
   const show=value.startsWith('show_')
   if(!show&&!value.startsWith('hide_'))return
   const cue=value.slice(5)
   if(!show&&(!voice261||(cue&&voice261!==cue)))return
   voice261=show?cue:null
   window.__mgStory18?.(show?'voiceShow261':'voiceHide261','')
   window.jQuery?.('#commandDiv').trigger('voiceCallback',[value])
  }
 }
 function popActor(){
  voice261=null
  owner26=null
  if(layers.delete(312)){send('game:312');sync()}
 }
 function generalStory(c,op){
  if(op===312){popActor();return true}
  if(op!==311){
   if(owner26===location.hash&&layers.has(312))send(c)
   return true
  }
  let data
  try{data=JSON.parse(c.slice(9))}catch{return true}
  const section=route()==='QuestBattleSelect'&&String(data?.id)==='0'&&/^\d{1,12}$/.test(String(data?.key))
  if(!section&&!/^\d{6}$/.test(String(data?.id)))return true
  popActor()
  owner26=location.hash;layers.add(312)
  if(!send(c)){owner26=null;layers.delete(312)}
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
    s=once(s,'new Set(MINIS26)','new Set('+json.dumps(bundled_minis(root))+')')
    s=once(s,'new Set(MODELS26)','new Set('+json.dumps(bundled_models(root))+')')
    s=once(s,'function dispatch(c,prepared=false)','function dispatch(c)')
    s=once(s,'430:431,432:433','432:433')
    s=once(s,'420:421,','')
    s=once(s,'if(op===430&&!prepared)','if(op===430)')
    s=once(s,'  if(op===431)++miniSerial22',"""  if(op===431){stopMini();return true}
  if(op===251)return compose25(c)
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
    s=once(s,"   const generation=++backgroundSerial","   backgroundTask=null;const generation=++backgroundSerial")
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
    p.write_text(s)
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
