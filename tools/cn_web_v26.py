"""V31 native CN scenes and display lifetimes."""
from pathlib import Path
import json, re
from cn_web_v17 import once
from cn_web_v21 import between
from cn_web_v24 import stage as previous
from cn_story31 import finish_story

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

DISPLAY=r"""const mgDisplay20=(()=>{
 const layers=new Set()
 /* MG23_DISPLAY */ /* MG24_DISPLAY */ /* MG28_NATIVE */
 let bg='',style,backgroundSerial=0
 const miniPage=()=>/^(?:GachaTop|CharaList\w*)$/.test(route())
 const send=c=>window.__mgDisplay20?.(c)===true
 const route=()=>location.hash.slice(2).split(/[/?]/)[0]
 function sync(){
  if(!layers.size&&!bg){style?.remove();style=null;return}
  if(!style?.isConnected){
   style=document.createElement('style')
   style.textContent='html,body{background:transparent!important}'
   document.head.append(style)
  }
 }
 function current(){
  return /^(?:MemoriaTop|GachaTop|ShopTop|CharaList\w*|CharaEnhancementTree|QuestBattleSelect|MainQuest\w*|SubQuest|EventQuest|CharaQuest|DeckFormation|SupportSelect)$/.test(route())
 }
 const pairs={432:433,470:471,311:312,600:601,610:611,620:621,1000:1001}
 /* MG25_DISPLAY */ /* MG26_NATIVE */ /* MG27_NATIVE */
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
 let voice261=null
 if(typeof window.voiceCallback!=='function'){
  window.voiceCallback=function voiceCallback261(value){
   if(!owner26||owner26!==location.hash||!layers.has(312)||typeof value!=='string'||value.length>256)return
   const show=value.startsWith('show_')
   if(!show&&!value.startsWith('hide_'))return
   const cue=value.slice(5)
   if(!show&&(voice261===null||(cue&&voice261!==cue)))return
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
   if(owner26===location.hash&&layers.has(312)){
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
 // Both stages of the patrol cut-in use the client's multi-mini command.
 let patrolSerial29=0
 function patrol29(c){
  const ticket=++patrolSerial29,page=location.hash
  let rows
  try{rows=JSON.parse(c.slice(9))}catch{return}
  if(!Array.isArray(rows)||!rows.length||rows.length>5||!rows.every(r=>
   /^\d{6}$/.test(r?.id)&&Number.isInteger(r.index)&&r.index>=1&&r.index<=5&&
   [r.x,r.y].every(v=>Number.isFinite(v)&&Math.abs(v)<4096)))return
  const valid=()=>ticket===patrolSerial29&&page===location.hash
  const show=()=>{
   if(!valid())return
   if(backgroundTask){backgroundTask.then(show,()=>{});return}
   if(send(c)){layers.add(433);sync()}
  }
  Promise.all(rows.map(r=>Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage(
   {key:'22',op:'mini',id:String(r.id)})))).then(ok=>{if(ok.every(v=>v===1))show()}).catch(()=>{})
 }
 function dispatch(c){
  const op=Number(c.split(',',1)[0].slice(5))
  if(op===430){mini22(c);return true}
  if(op===431){stopMini();return true}
  if(op===432&&['PatrolResult','PatrolLumpResult'].includes(route())){patrol29(c);return true}
  if(op===433)++patrolSerial29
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
  if(['MyPage','CollectionTop','CharaCollection','BackgroundSet'].includes(route())){
   if(op===311){
    let data
    try{data=JSON.parse(c.slice(9))}catch{return true}
    if(stock26.has(String(data?.id))&&(!data.subId||stock26.has(String(data.subId)))){
     if(route()==='MyPage')window.mgNativeHome26?.()
     else window.mg99?.clear?.()
     return generalStory(c,op)
    }
    if(owner26)popActor()
    return false
   }
   if(owner26&&[312,481,482].includes(op))return generalStory(c,op)
  }
  if([311,312,481,482].includes(op)&&['ShopTop','QuestBattleSelect'].includes(route()))return generalStory(c,op)
  if(op===312&&owner26){popActor();return true}
  if(op===410||op===411){
   backgroundTask=null;const page28=location.hash,generation=++backgroundSerial
   window.mgBackground98?.cancel?.()
   if(op===411){
    if(bg)send(c)
    bg='';sync();return true
   }
   let asset
   try{asset=JSON.parse(c.slice(9))}catch{return true}
   const {filedir,filename}=asset
   if(!/^resource\/image_native\/bg\/(web|story|quest_top|quest)\/$/.test(filedir)||
      typeof filename!=='string'||!/^[-\w]{1,80}\.(jpg|png|ExportJson)$/.test(filename))return false
   const commit=()=>{
    if(generation!==backgroundSerial||page28!==location.hash)return
    if(bg===c&&layers.has(431))return
    if(send(c)){
     bg=c;sync();window.__mg16bg=6
     window.mgHomeRefresh23?.()
    }else fallback()
   }
   const fallback=()=>{
    if(generation!==backgroundSerial||page28!==location.hash)return
    if(layers.size&&bg)return
    if(bg)send('game:411')
    bg='';sync()
    window.mgBackground98?.change(asset)
   }
   // All validated static assets use the same native layer as animated backgrounds.
   if(!filename.endsWith('.ExportJson')){
    if(bg===c)return true
    if(!send(c)){bg='';sync();return false}
    bg=c;sync();window.__mg16bg=6;return true
   }
   const name=filedir.split('/')[3]+'/'+filename
   const task=Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'23',op:'background',name}))
     .then(ready=>ready===1?commit():fallback(),fallback)
     .finally(()=>{if(backgroundTask===task)backgroundTask=null})
   backgroundTask=task
   return true
  }
  if(layers.has(op)){
   send(c);layers.delete(op);sync();return true
  }
  if(op>=5&&op<=8)return layers.has(1001)&&send(c)
  if(op>=1002&&op<=1004)return layers.has(1001)&&send(c)
  if(op===481||op===482)return layers.has(312)&&send(c)
  if([432,470].includes(op)&&route()!=='GachaTop')return false
  if(!Object.hasOwn(pairs,op)||!current())return false
  if(op===1000&&route()!=='CharaEnhancementTree')return false
  if(op===311){
   let data
   try{data=JSON.parse(c.slice(9))}catch{return false}
   // QuestBattleSelect passes "0" plus the story key.
   if(!data||(!/^\d{6}$/.test(String(data.id))&&
     !(route()==='QuestBattleSelect'&&String(data.id)==='0'&&typeof data.key==='string')))return false
  }
  if(!send(c))return false
  layers.add(pairs[op]);sync();return true
 }
 function clear(){
  for(const op of layers)send('game:'+op)
  layers.clear();sync()
 }
 window.addEventListener('pagehide',()=>{++patrolSerial29;++backgroundSerial;stopMini();dispatch('game:491');composeCancel?.();popActor();clear();dispatch('game:411')})
 window.addEventListener('hashchange',()=>{
  ++patrolSerial29;stopMini();composeCancel?.()
  if(route()!=='SubQuest'&&layers.has(342))dispatch('game:342')
  if(owner26&&owner26!==location.hash)popActor()
  dispatch('game:491')
  if(route()!=='GachaTop')for(const op of [433,471])if(layers.has(op))dispatch('game:'+op)
  if(route()!=='MyPage'&&!current())clear()
  else if(route()!=='CharaEnhancementTree'&&layers.has(1001))dispatch('game:1001')
 })
 return dispatch
})()
"""

def mission35(source,bulk):
    # CN counts touchmove events even when the finger stays still. For reward
    # controls only, measure the actual excursion and keep CN's request locks.
    obj,common,button,event=('b','a','#allReserve','b') if bulk else ('a','b','.missionBtn','a')
    start='events:function(){var '+obj+'={};'
    touch="""if(COMMON.cgti==="touchend"){
      MAP["touchstart BUTTON"]=function(e){
        var t=e.originalEvent.touches;
        this.claim35=t.length===1?{id:t[0].identifier,x:t[0].clientX,y:t[0].clientY}:null
      };
      MAP["touchmove BUTTON"]=function(e){
        var t=e.originalEvent.touches,p=this.claim35;
        if(!p||t.length!==1||t[0].identifier!==p.id||Math.max(Math.abs(t[0].clientX-p.x),Math.abs(t[0].clientY-p.y))>=16)this.claim35=null
      };
      MAP["touchcancel BUTTON"]=function(){this.claim35=null};
    }""".replace('MAP',obj).replace('COMMON',common).replace('BUTTON',button)
    source=once(source,start,start+touch)
    check="""claimScrolled35:function(e){
      var p=this.claim35,t=e.originalEvent;
      this.claim35=null;
      if(!t||t.type!=="touchend")return COMMON.isScrolled();
      var end=t.changedTouches[0];
      return !p||!end||t.touches.length>0||end.identifier!==p.id||
        Math.max(Math.abs(end.clientX-p.x),Math.abs(end.clientY-p.y))>=16
    },""".replace('COMMON',common)
    fn='allReserve:function(b)' if bulk else 'missionBtn:function(a)'
    source=once(source,fn,check+fn)
    guard='a.isScrolled()||b.currentTarget.classList.contains("off")||0<this.tapCount' if bulk else '!b.isScrolled()&&!l'
    return once(source,guard,guard.replace(common+'.isScrolled()','this.claimScrolled35('+event+')'))

def selectable34(source):
    # Resolve the selected card before CN builds buttons, stats or the SD view.
    # Do not select a replacement character or submit a draw on a stale choice.
    anchor='this.selectablePieceIdList=this.selectableCardId=null;'
    normalize=r"""if(a.gachaType.indexOf("SELECTABLE")>=0&&a.gachaType.indexOf("MEMORIA")<0){
      this.dispCharaIndex=0;
      var pick34=b.selectableChara&&b.selectableChara[a.id];
      var card34=pick34?pick34.cardId:a.gachaGroup&&a.gachaGroup.cardId;
      var match34=Array.isArray(a.selectableCharaList)&&a.selectableCharaList.find(function(row){
        return row&&row.defaultCard&&/^[1-9][0-9]*$/.test(String(card34))&&String(row.defaultCardId)===String(card34)
      });
      b.selectableCharaData=b.selectableCharaData||{};
      delete b.selectableCharaData[a.id];
      if(match34&&(!pick34||String(pick34.gachaId)===String(a.id))){
        b.selectableCharaData[a.id]={cardName:match34.name,title:match34.title,cardId:Number(match34.defaultCardId)};
        b.selectableChara=b.selectableChara||{};
        b.selectableChara[a.id]=Object.assign({},pick34,{gachaId:a.id,cardId:Number(match34.defaultCardId)});
      }else{
        if(pick34)delete b.selectableChara[a.id];
        if(a.gachaGroup)a.gachaGroup=Object.assign({},a.gachaGroup,{cardId:null});
      }
    }"""
    source=once(source,anchor,anchor+normalize)
    return once(source,'var c=d.findWhere(a.selectableCharaList,{defaultCardId:this.selectableCardId}),c={attack:',
        'var c=(a.selectableCharaList||[]).find(row=>row&&String(row.defaultCardId)===String(this.selectableCardId));'
        'if(!c||!c.defaultCard){this.selectableCardId=null;return}c={attack:')


def stage(root,audit=False):
    previous(root,audit=audit)
    d=Path(root)/'www/magica'
    # Work only on the staging copy. Keep the CN raw scenario tree and player.
    for bulk,name in enumerate(('MissionTopListView.js','MissionTopView.js')):
        mission=d/'js/view/mission'/name
        if mission.is_file():
            mission.write_text(mission35(mission.read_text(encoding='utf8'),bulk),encoding='utf8')
    top=d/'js/view/gacha/GachaTopView2.js'
    if top.is_file():
        top.write_text(selectable34(top.read_text(encoding='utf8')),encoding='utf8')
    collection=d/'js/collection/CharaCollection.js'
    collection.write_text(collection.read_text().replace('window.mg97.character(this.model.charaId),',''))
    archive=d/'js/collection/StoryCollection.js'
    archive.write_text(archive.read_text().replace('window.mg97.gallery(E);','').replace(',queue98:q,voice98:c||""',''))
    p=d/'entry.js'
    s=p.read_text()
    s=once(s,'/* MG31_DISPLAY_SLOT */',DISPLAY)
    # Discard the legacy page-wide blue background override on failed export lookup.
    s=''.join(line for line in s.splitlines(True) if not (
        "if(filename.endsWith('.ExportJson'))document.body.style.background=" in line and 'web_0002.jpg' in line))
    s=once(s,'new Set(MODELS26)','new Set('+json.dumps(bundled_models(root))+')')
    if 'class="portrait99"' in s:
        s=between(s,'<img class="portrait99"','<div class="stage"','')
        s=between(s,"   const card=panel.querySelector('.portrait99')","   host.prepend(panel)",'')
        s=once(s,'stage:makeAdvStage(panel,card)','stage:makeAdvStage(panel,null)')
        s=once(s,'if(focus===r.slot)card.hidden=true','if(card&&focus===r.slot)card.hidden=true')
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
    p.write_text(s.replace("(web|story|quest_top)","(web|story|quest_top|quest)"))
    # Treat the four chapter tabs as peers. Leave stage selection, story
    # playback, tutorial locks and event handlers on their existing paths.
    p=d/'js/_common/backboneCommon.js'
    p.write_text(once(p.read_text(),'FormationTop MainQuest ArenaTop CollectionTop',
                     'FormationTop MainQuest SubQuest CharaQuest EventQuest Scene0Top ArenaTop CollectionTop'))
    # Normalize sibling routes before the original router pushes a new entry.
    from cn_session32 import HISTORY
    p=d/'js/_common/router.js'
    anchor='else if(c){c=location.hash.split("/");if(2>=c.length)'
    p.write_text(once(p.read_text(),anchor,anchor.replace('c=location',HISTORY+'c=location')))
    p=d/'js/view/item/ItemImgPartsView.js'
    if p.exists():
        items=p.read_text()
        light='SET_SHOP_2011_L:"set_enhance_item_light_pack"'
        if light in items and 'SET_SHOP_2011_M' not in items:
            p.write_text(once(items,light,light+','+light.replace('_L:', '_M:')))
    p=d/'js/gacha/GachaAnimation.js'
    p.write_text(once(p.read_text(),'finish(true)},6000)','finish(true)},30000)'))
    # Legacy Android CharaCommon waits 50ms after hide. Only restore this
    # in the offline cnMiniShow rewrite, never delay all native 430 commands.
    p=d/'js/chara/CharaCommon.js'
    common=p.read_text()
    if 'function cnMiniShow(' in common:
        common=once(common,'function cnMiniShow(', 'var miniWait291;\nfunction cnMiniShow(')
        common=once(common,'  if(!same||force)d.hideMiniChara();\n  d.showMiniChara(c);',r"""  clearTimeout(miniWait291);
  if(same&&!force){d.showMiniChara(c);return}
  d.hideMiniChara();
  var page=location.href;
  miniWait291=setTimeout(function(){
    if(location.href===page&&String(f)===c.id)d.showMiniChara(c);
  },50);""")
        common=once(common,'a.hideMiniChara=function(a){d.hideMiniChara();',
                    'a.hideMiniChara=function(a){clearTimeout(miniWait291);d.hideMiniChara();')
        p.write_text(common)
    p=d/'js/patrol/PatrolResult.js'
    patrol=p.read_text()
    # Only arm on the start receipt. The original end/reward path owns settlement.
    patrol=once(patrol,'h.showMultiMiniChara(this.sdCharaList);a.ready.hide()',r"""if(n==="start"){
 var view=this;
 this.exit29=setTimeout(function(){
  if(p===view&&n==="start"&&a.location==="PatrolResult"&&location.hash.split("?")[0]==="#/PatrolResult")
   view.removeView()
 },4800)
}
h.showMultiMiniChara(this.sdCharaList);a.ready.hide()""")
    patrol=once(patrol,'removeView:function(){h.hideMultiMiniChara();',r"""removeView:function(){
if(this.closed29)return;
this.closed29=true;clearTimeout(this.exit29);
h.hideMultiMiniChara();""")
    patrol=once(patrol,'l=n=null;p&&p.removeView();',"""if(p){clearTimeout(p.exit29);p.closed29=true;p.off();p.remove();p=null}
l=n=null;""")
    patrol=once(patrol,'a.patrolStartResponse=null;a.patrolEndResponse=null;window.isLocal',r"""a.patrolStartResponse=null;a.patrolEndResponse=null;
if(n==="start"&&(!Array.isArray(l.userPatrolResultList)||!l.userPatrolResultList[0])){
 location.replace("#/PatrolTop");return
}
window.isLocal""")
    p.write_text(patrol)
    p=d/'js/view/chara/CharaImgView.js'
    p.write_text(once(p.read_text(),'this.$el.html(this.template({model:this.model.toJSON()}));',r"""var m=this.model.toJSON();
m.displayCardId=m.displayCardId||m.cardId||m.card?.cardId;
var prior=this.el.querySelector('img[data-nativeimgkey]');
if(prior&&m.displayCardId&&prior.dataset.nativeimgkey==='card_'+m.displayCardId+'_l'&&
   (!prior.complete||prior.naturalWidth))return this;
this.$el.html(this.template({model:m}));
var img=this.el.querySelector('img[data-nativeimgkey]');
if(img&&window.mgImage20)window.mgImage20(img,{});"""))
    finish_story(d)
