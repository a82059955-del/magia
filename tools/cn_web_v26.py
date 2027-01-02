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

def quest_poses52(root, models):
    """Index only native pose names. Installed oneShot scripts can override the base."""
    base=Path(root).parent/'resource/image_native/live2d'
    def numbers(path, pattern):
        if not path.is_dir():return []
        return sorted(int(m[1]) for p in path.iterdir()
                      if (m:=re.fullmatch(pattern,p.name)) and p.is_file() and p.stat().st_size)
    return {model:[numbers(base/model/'exp',r'mtn_ex_(\d{3})\.exp\.json'),
                   numbers(base/model/'mtn',r'motion_(\d{3})\.mtn')] for model in models}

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
    if((ready!==1&&ready!==true)||!valid())return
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
  mgQuest52.stop()
  voice261=null
  owner26=null
  if(layers.delete(312)){send('game:312');sync()}
 }
 function generalStory(c,op){
  if(op===312){popActor();return true}
  if(op!==311){
   if(owner26===location.hash){
    if(layers.has(312)){
     if(op===481)mgCharacter38.dispatch(c,send)
     else send(c)
    }else if(op===481)mgCharacter38.sectionVoice(c,mgQuest52)
   }
   return true
  }
  let data
  try{data=JSON.parse(c.slice(9))}catch{return true}
  const section=route()==='QuestBattleSelect'&&String(data?.id)==='0'&&/^\d{1,12}$/.test(String(data?.key))
  if(!section&&!/^\d{6}$/.test(String(data?.id)))return true
  popActor()
  // Only a oneShot resolves its actor from the section key. Normal
  // scenes still send their original command synchronously.
  if(section&&String(data.type)==='1'){
   owner26=location.hash
   mgQuest52.open(data,stock26,()=>{
    if(send(c))layers.add(312)
    else owner26=null
    sync()
   })
   return true
  }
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
 // These stock screens use the same native preview layers as patrol
 // and deck editing. Prepare each side's SD files before displaying it.
 const previews=new Map()
 function leavePreview(stop){
  if(!previews.delete(stop))return false
  if(layers.delete(stop)){send('game:'+stop);sync()}
  return true
 }
 function preview7117(c,op){
  if(previews.has(op))return leavePreview(op)
  const routes={432:['RegularEventTop','RegularEventGroupBattleTop'],
   600:['DeckFormation','FormationQuest','EventAccomplishDeck'],
   620:['EventAccomplishEnemyDetail','RegularEventAccomplishTop']}
  if(!routes[op]?.includes(route()))return false
  let data
  try{data=JSON.parse(c.slice(9))}catch{return true}
  const rows=op===620?data?.enemyList:data
  if(!Array.isArray(rows)||!rows.length||rows.length>9)return true
  const stop=pairs[op],page=location.hash
  let state=previews.get(stop)
  if(state&&state.page!==page){leavePreview(stop);state=null}
  if(!state){
   state={page,ready:new Map(),order:Promise.resolve()}
   previews.set(stop,state)
  }
  const active=()=>state===previews.get(stop)&&page===location.hash
  function prepare(row){
   const id=String(op===432?row?.id:row?.miniCharId)
   if(!/^\d{6}$/.test(id))return false
   if(op===432&&(!Number.isInteger(row.index)||row.index<1||row.index>9||
      !Number.isFinite(row.x)||!Number.isFinite(row.y)))return false
   if(op===600&&(!Number.isInteger(row.positionId)||row.positionId<0||row.positionId>8))return false
   if(op===620&&(!Number.isInteger(row.pos)||row.pos<1||row.pos>9))return false
   const side=op===620||row.isReverse?'enemyMini':'playerMini',key=side+id
   if(!state.ready.has(key))state.ready.set(key,Promise.resolve().then(()=>
     window.webkit.messageHandlers.magiaPacks.postMessage({key:'22',op:side,id,forms:1})
   ).then(v=>v===1||v===true).catch(()=>false))
   return state.ready.get(key)
  }
  // Group battle updates existing indices (damage, defeat and return).
  // Keep the order of updates even when the probes finish out of order.
  const prepared=Promise.all(rows.map(prepare))
  state.order=state.order.then(async()=>{
   const ok=await prepared
   if(!active())return
   while(backgroundTask){await backgroundTask;if(!active())return}
   const valid=rows.filter((_,i)=>ok[i])
   if(!valid.length)return
   const command=valid.length===rows.length?c:'game:'+op+','+JSON.stringify(
    op===620?{...data,enemyList:valid}:valid)
   if(send(command)){layers.add(stop);sync()}
  }).catch(e=>console.warn('preview',op,e))
  return true
 }
 function dispatch(c){
  const op=Number(c.split(',',1)[0].slice(5))
  if(op===430){mini22(c);return true}
  if(op===431){stopMini();return true}
  if(op===432&&['PatrolResult','PatrolLumpResult'].includes(route())){patrol29(c);return true}
  if(op===433)++patrolSerial29
  if(preview7117(c,op))return true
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
   if(op===482&&route()==='MyPage'){
    let change
    try{change=JSON.parse(c.slice(9))}catch{return true}
    // A costume can switch between Cubism 2 and 4. Recreate the actor
    // at the existing position when its renderer changes.
    if(change?.key==='metamorphose'&&/^\d{6}$/.test(String(change.id))&&
       !!owner26!==stock26.has(String(change.id))){
     popActor()
     window.gameCommand('game:311,'+JSON.stringify({...change,key:'idle',type:1,txtVisible:'true'}))
     return true
    }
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
  previews.clear()
  for(const op of layers)send('game:'+op)
  layers.clear();sync()
 }
 window.addEventListener('pagehide',()=>{++patrolSerial29;++backgroundSerial;stopMini();dispatch('game:491');composeCancel?.();popActor();clear();dispatch('game:411')})
 window.addEventListener('hashchange',()=>{
  ++patrolSerial29;stopMini();composeCancel?.()
  for(const [stop,state] of previews)if(state.page!==location.hash)leavePreview(stop)
  if(route()!=='SubQuest'&&layers.has(342))dispatch('game:342')
  if(owner26&&owner26!==location.hash)popActor()
  dispatch('game:491')
  if(route()!=='GachaTop'&&!previews.has(433))for(const op of [433,471])if(layers.has(op))dispatch('game:'+op)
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
    fn='allReserve:function(b)' if bulk else 'missionBtn:function(a)'
    source=touch_guard483(source,obj,common,button,fn)
    guard='a.isScrolled()||b.currentTarget.classList.contains("off")||0<this.tapCount' if bulk else '!b.isScrolled()&&!l'
    return once(source,guard,guard.replace(common+'.isScrolled()','this.claimScrolled35('+event+')'))


def touch_guard483(source,obj,common,button,fn):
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
    return once(source,fn,check+fn)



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


def stage(root,audit=False,native_catalog=None):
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
    models=native_catalog[0] if native_catalog is not None else bundled_models(root)
    s=once(s,'new Set(MODELS26)','new Set('+json.dumps(models)+')')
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
   // resize() owns both frame dimensions.""")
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
    from cn_patrol71122 import stage_patrol71122
    stage_patrol71122(d)
    from cn_glitter71122 import stage_glitter71122
    stage_glitter71122(d)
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
    quest46(d)
    character38(d,native_catalog[1] if native_catalog is not None else quest_poses52(root,models))
    optimize39(d)
    exchange40(d)

def archived_enemy_skills532(s):
    """Keep the 2019 enemy revision only in the generated encounter."""
    anchor='  function build(s, catalog, params, id, stamp, now, helperContentTime, missionProfile) {'
    s=once(s,anchor,r"""  function archivedEnemySkills532(q,definition,catalog,party,native){
    if(q.eventId!==1063&&q.eventId!==1065)return firstRumorEnemySkills(q,definition,catalog,party);
    var bank=q.eventId===1063?catalog.firstNanohaNative:catalog.rebel1065Encounters;
    var row=bank&&bank.quests[q.questBattleId],source=definition.enemySkills;
    if(!row||row.master.eventId!==q.eventId||row.master.questBattleId!==q.questBattleId||
       row.native!==definition.native||row.enemySkills!==source||native===row.native||
       !source.magiaList||definition.fieldSkills||native.fieldArtList)return source;

    // Only known old -> current pairs, and only when the generated party
    // actually supplies the current row. Other conflicts still fail admission.
    var pairs={
      100000104:[6600,10560],100000105:[6800,10880],100000107:[7200,11520],
      101200107:[1515,2376],610214701:[200,100]
    };
    var changes=[],arts=catalog.battle.arts;
    source.artList.forEach(function(art){
      var id=art.artId,pair=pairs[id];
      if(!pair||art.effect!==pair[0]||!arts[id]||arts[id].effect!==pair[1])return;
      var current=canonical(arts[id]);
      if(canonical(Object.assign({},art,{effect:pair[1]}))!==current||
         !party.artList.some(function(a){return a.artId===id&&canonical(a)===current;}))return;
      if(!source.magiaList.some(function(m){
        return m.artList.indexOf(id)>=0&&native.waveList.some(function(w){
          return w.enemyList.some(function(u){return u.magiaId===m.magiaId;});
        });
      }))return;
      changes.push(id);
    });
    if(!changes.length)return source;
    // Same private range as firstRumorEnemySkills. Reserve all IDs and
    // references, including secondary lists and the other side's aliases.
    var copy=clone(source),used=Object.create(null),magias=Object.create(null);
    function references(side,visit){
      ['magiaList','connectList','memoriaList','doppelList'].forEach(function(k){
        (side[k]||[]).forEach(function(m){
          ['artList','artList2','artList3'].forEach(function(key){(m[key]||[]).forEach(visit);});
        });
      });
    }
    [party,copy].forEach(function(side){
      side.artList.forEach(function(a){used[a.artId]=true;});
      references(side,function(id){used[id]=true;});
      side.magiaList.forEach(function(m){magias[m.magiaId]=true;});
    });
    changes.forEach(function(id){
      var n=100000109;
      while(n<=100000199&&(used[n]||n in arts))n++;
      if(n>100000199)throw Error('archive_no_free_art');
      used[n]=true;
      copy.artList.forEach(function(a){if(a.artId===id)a.artId=n;});
      references(copy,function(value,i,list){if(value===id)list[i]=n;});
    });
    // Card 10165 at magia level 1 can also share the enemy spell ID.
    // Keep the party, the master and the recorded waves intact.
    if(q.questBattleId===5063101&&changes.indexOf(101200107)>=0&&
       party.magiaList.some(function(m){return m.magiaId===101651;})){
      var next=909991;
      while(next<=909999&&magias[next])next++;
      if(next>909999)throw Error('archive_no_free_magia');
      copy.magiaList.forEach(function(m){if(m.magiaId===101651)m.magiaId=next;});
      native.waveList.forEach(function(w){
        w.enemyList.forEach(function(u){if(u.magiaId===101651)u.magiaId=next;});
      });
    }
    return copy;
  }
"""+anchor)
    s=once(s,'var skillsForNative=firstRumorEnemySkills(q,definition,catalog,generated);',
             'var skillsForNative=archivedEnemySkills532(q,definition,catalog,generated,native);')
    return once(s,'definition.enemySkills.memoriaList.forEach(function(m){',
                  'skillsForNative.memoriaList.forEach(function(m){')


def optimize39(d):
    p=d/'engine.js'
    s=p.read_text(encoding='utf8')
    s=archived_enemy_skills532(s)
    # Count UTF-8 bytes directly. Keep encodeURIComponent's rejection of lone
    # surrogates and the original chunk boundaries, including astral characters.
    s=between(s,'  function bytes(s) {','  // Lossless storage representation',r"""  function bytes(s) {
    s=String(s);
    if(typeof s.isWellFormed==='function' && s.isWellFormed() && typeof TextEncoder==='function')
      return new TextEncoder().encode(s).byteLength;
    var n=s.length;
    for(var i=0;i<s.length;i++){
      var c=s.charCodeAt(i);
      if(c<128)continue;
      if(c<2048){n++;continue;}
      if(c>=0xD800&&c<=0xDFFF){
        var low=s.charCodeAt(++i);
        if(c>0xDBFF||!(low>=0xDC00&&low<=0xDFFF))throw new URIError('URI malformed');
      }
      n+=2;
    }
    return n;
  }
""")
    # Include the clock footer and archived friend adapter in the same synchronous read.
    s=once(s,'const result=friends.dispatch({dispatch},','const result=store.withReadScope(()=>friends.dispatch({dispatch},')
    s=once(s,'saveRelation,S.peerProfiles);window.mg97.response','saveRelation,S.peerProfiles));window.mg97.response')
    # Only setupGame's private in-memory Map owns this memo. All writes pass
    # through set. Import/restore validation and other bridges stay uncached.
    s=once(s,' const open=map=>P.createStore({get:k=>map.get(k)??null,set(k,v){map.set(k,v);return true},list:()=>JSON.stringify([...map.keys()])})',""" const open=(map,live=false)=>{
   const memo39=live?{}:null
   return P.createStore({memo39,get:k=>map.get(k)??null,set(k,v){
     if(memo39)memo39.entry=null
     map.set(k,v);return true
   },list:()=>JSON.stringify([...map.keys()])})
 }""")
    s=once(s,' const store=open(data)\n if(!saved)', ' const store=open(data,true)\n if(!saved)')
    s=once(s,'      var raw = \'\', i, p;',"""      // Never cache a mutable model, a page response or a clock. Limit
      // retained text to one ordinary bank. Writes still re-read live parts.
      var memo39=bridge.memo39, hit39=memo39 && memo39.entry;
      var simple39=memo39 && !savingHead && !verified && !startup && !receipt &&
        !seed && !describing && !own(h,'encoding') && h.bytes<=12*1024*1024;
      if(simple39 && hit39 && hit39.id===id && hit39.head===key){
        if(readScope)readScope[id]={head:key,revision:h.revision,multiPart:h.parts>1,
          raw:hit39.raw,storedRaw:hit39.raw,unclaimed:null};
        return materialize?{revision:h.revision,profile:JSON.parse(hit39.raw)}:true;
      }
      var raw = '', i, p;""")
    s=once(s,'      validate(value);checkHistoryEncoding(value,h.encoding);',"""      validate(value);checkHistoryEncoding(value,h.encoding);
      if(simple39)memo39.entry={id:id,head:key,raw:raw};""")
    # These views own a fresh parse and retain no pre-projection transaction.
    # Keep home, shops, battle and all action routes on the isolated path.
    s=once(s,'        saved.profile=copyPiece(saved.profile);',r"""        var disposable39=/^(GET|POST)$/.test(method)&&
          /^\/magica\/api\/page\/(ConfigTop|CollectionTop|CharaListTop|CharaListCompose|CharaListComposeMagia|CharaListCustomize|CharaListEquip|ItemListTop|MemoriaTop|MemoriaList|PieceArchive|Help)$/.test(path);
        if(!disposable39)saved.profile=copyPiece(saved.profile);""")
    p.write_text(s,encoding='utf8')


def home45(s):
    # Keep CN's original hit target. The transparent drawing surface may extend
    # beyond it and follows the target when the menu slides horizontally.
    return between(s,' function resize(){\n   if(!host?.isConnected||!actor)return',' function portrait(){',r""" function resize(){
   if(!host?.isConnected||!actor||!engine)return
   mgLayout45(host,engine,actor,partner,offset,mgTalk.pref)
 }
""")

def captions45(s):
    # Never create the old cream panel on MyPage, even for an empty cue.
    s=between(s," const el=document.createElement('div')\n el.id='mgCaption'"," el.textContent=line;",r""" if(!gallery){
   if(key22)window.mgPages38?.show(key22,true)
   return
 }
 const el=document.createElement('div')
 el.id='mgCaption'
 el.style.cssText='position:absolute;z-index:20001;left:4%;right:4%;bottom:108px;max-height:38%;overflow:auto;pointer-events:none;color:#3c3c3c;-webkit-text-stroke:4px white;paint-order:stroke fill;white-space:pre-wrap;text-align:center;font:500 16px/1.4 system-ui'
""")
    return s

def character38(d,poses52=None):
    from cn_general42 import stage_general42
    stage_general42(d)
    engine=d/'engine.js'
    marker="await launchSlots33(P,catalog)"
    engine.write_text(once(engine.read_text(),marker,marker+"""
 window.mgMessage485=(id,n)=>{
   const rows=catalog.tables?.chara?.[id]?.charaMessageList
   const matches=rows?.filter(x=>String(x.charaNo)===id&&Number(x.messageId)===n)
   if(matches?.length!==1)return null
   return JSON.parse(JSON.stringify(matches[0]))
 }"""),encoding='utf8')
    helper=(Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaCharacter38.js').read_text(encoding='utf8')
    p=d/'entry.js'
    s=p.read_text(encoding='utf8')
    quest=(Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaQuest52.js').read_text(encoding='utf8')
    quest=once(quest,'/* MG52_POSES */{}',json.dumps(poses52 or {},separators=(',',':')))
    s=once(s,'const mgDisplay20=(()=>{',helper+'\n'+quest+'\nconst mgDisplay20=(()=>{')
    s=once(s,"   voice261=show?cue:null","   if(!show)mgCharacter38.hide(cue)\n   voice261=show?cue:null")
    s=once(s,"  if(!send(c)){owner26=null;layers.delete(312)}","""  const scoped=['MyPage','CharaCollection','CollectionTop','BackgroundSet'].includes(route())
  if(!mgCharacter38.dispatch(c,send)){
   owner26=null;layers.delete(312);mgCharacter38.stop();sync();return !scoped
  }""")
    s=once(s,'function gameCommand(c){',"""function gameCommand(c){
  c=mgCharacter38.command(c)
  if(c==='game:121'||c==='game:312'||typeof c==='string'&&c.startsWith('game:311,')){
    mgCharacter38.cancelMotion();mgCharacter38.stop()
  }""")
    s=once(s,"    const cue=c.slice(9)","""    const cue=c.slice(9).split(',')[0]
    if(/^vo_char_/.test(cue)&&/^#\\/(CharaCollection|CollectionTop|BackgroundSet)/.test(location.hash)){
      window.mg99?.command?.('game:120,'+cue)
    }""")
    s=once(s,"      window.homeVoice?.(cue,'direct')","      if(window.homeVoice?.(cue,'direct')===true)return")
    s=once(s,"    window.mgVoice?.play(cue,'direct')","""    if(/^vo_char_/.test(cue))mgCharacter38.directCaption(cue)
    window.mgVoice?.play(cue,'direct')""")
    s=once(s,r"!/^vo_char_\d{4}_\d{2}_\d{2}$/.test(voice)",r"!/^vo_char_\d{4}_\d{2}_\d{2,3}$/.test(voice)")
    s=once(s,"   if(voice.slice(8,12)!==active.slice(0,4))return","""   if(voice.slice(8,12)!==active.slice(0,4)){
     if(partner?.outfit?.slice(0,4)!==voice.slice(8,12))return
     pending=null;mgTalk.stop()
     const line=window.mgLines?.[voice],refs=partner.internalModel.settings.json.FileReferences
     if(line){
       const face=refs.Expressions?.findIndex(x=>x.File.split('/').pop()===line[1]?.split('/').pop())
       if(face>=0)Promise.resolve(partner.expression(face)).catch(()=>{})
       for(const [group,list] of Object.entries(refs.Motions||{})){
         const i=list.findIndex(m=>m.File.endsWith('motion_'+String(line[2]).padStart(3,'0')+'.motion3.json'))
         if(i>=0){Promise.resolve(partner.motion(group,i,3)).catch(()=>{});break}
       }
     }
     mgCharacter38.homeMotion(voice,partner,partner.outfit,mgTalk.pref.sub)
     window.mgVoice?.play(voice,'talk')
     if(mgTalk.pref.sub)mgCharacter38.show(voice,true)
     return true
   }""")
    s=once(s,"   if(host.dataset.pending!=='yes')deliver()", """   if(host.dataset.pending!=='yes')deliver()
   return true""")
    s=once(s,"   if(mgTalk.fromGame(event.voice,event.source)){","""   if(!mgTalk.fromGame(event.voice,event.source)){
     mgTalk.stop();mgCharacter38.homeMotion(event.voice,actor,active,mgTalk.pref.sub)
     window.mgVoice?.play(event.voice,'talk')
     if(mgTalk.pref.sub)mgCharacter38.show(event.voice,true)
   }else{""")
    s=once(s,"return window.homeVoice?.(data.voice,'touch',data.id)","return window.homeVoice?.(data.voice||data.key,'touch',data.id)")
    s=once(s,"   if(!ok)try{\n    const ids=await window.webkit.messageHandlers.magiaPacks","   try{\n    const ids=await window.webkit.messageHandlers.magiaPacks")
    s=once(s,'looseModels18.add(id)',"""{
     looseModels18.add(id)
     const cid=id.slice(0,4)
     if(!data.has(cid))data.set(cid,{id:cid,models:[],image:'collection/'+cid+'.png'})
     const models=data.get(cid).models
     if(!models.some(m=>m[0]===id))models.push([id,'服装 '+id.slice(4),false])
    }""")
    s=once(s,'  const entry=(await index(\'5\'))[id]',"""  const entry=(await index('5').catch(()=>({})))[id]""")
    s=once(s,"   if(!available(requested.slice(0,4)).length)expansion.then(()=>{if(!expanded){requested=gameModel;displayOnly='';restore()}})","")
    s=once(s,"   if(!data.has(requested.slice(0,4)))return","""   if(!available(requested.slice(0,4)).includes(requested)){
     const wanted38=requested
     expansion.then(()=>{
       if(gameModel!==incoming||requested!==wanted38||location.hash.split('?')[0]!=='#/MyPage')return
       if(!outfits().length&&displayOnly){displayOnly='';requested=gameModel}
       if(!outfits().includes(requested))window.__mgStory18?.('fallback',requested)
       if(!outfits().includes(requested)&&/^[0-9]{6}$/.test(requested)){
         const cid=requested.slice(0,4)
         if(!data.has(cid))data.set(cid,{id:cid,models:[],image:'collection/'+cid+'.png'})
         const list=data.get(requested.slice(0,4)).models
         if(!list.some(m=>m[0]===requested))list.push([requested,'服装 '+requested.slice(4),false])
         // Probe the actual path even when an import has no ZIP entry.
         looseModels18.add(requested)
       }
       restore()
       if(!displayOnly&&info.key&&info.key!=='idle')window.homeVoice(info.key,'greeting',incoming)
     })
     return
   }""")
    s=s.replace("   host.style.background='center / contain no-repeat url(/magica/'+image+')'", """   const target=host,model=active,token=seq
   const paths=[image]
   if(card)paths.push('resource/image_native/card/image/card_'+card+'_l.png')
   paths.push('collection/'+cid+'.png')
   const probe=new Image(),files=[...new Set(paths.filter(Boolean))]
   function validPortrait(){
     return host===target&&active===model&&seq===token&&target.dataset.render!=='live'
   }
   probe.onload=()=>{if(validPortrait())target.style.background='center / contain no-repeat url("'+probe.src+'")'}
   probe.onerror=()=>{if(validPortrait()&&files.length)probe.src='/magica/'+files.shift()}
   target.style.background='none'
   probe.src='/magica/'+files.shift()""")
    # Share the exact costume resolver and archive fallback with QuestBattleSelect.
    s=once(s,"const mgQuest52=(()=>{", """async function homeModel38(id,tmp,valid,accept){
   const from=src=>mgLoad44(src,{autoInteract:false,motionPreload:'IDLE'},accept)
   const patched=window.mgPatchedModels43?.has(String(id))
   if(!patched&&mgLocalModels.has(id))try{return await from(mgStagePacks.local(id))}catch{}
   if(valid()&&/^[0-9]{6}$/.test(id)){
     for(const folder of ['live2d_v4','live2d']){
       if(!valid())return
       try{return await from(location.origin+'/magica/resource/image_native/'+folder+'/'+id+'/model.model3.json')}catch{}
     }
   }
   if(!valid())return
   if(patched&&mgLocalModels.has(id))try{return await from(mgStagePacks.local(id))}catch{}
   const src=await mgStagePacks.model(id,tmp,valid)
   if(valid()&&src)return from(src)
   throw Error('模型不可用')
 }
const mgQuest52=(()=>{""")
    for ident,indent in [('id','       '),('sub','         ')]:
        # A loose v4 URL belongs to the shared PIXI cache, even for an ID
        # absent from mgLocalModels. A losing request owns only its blob URLs.
        s=once(s,'       const remote=!mgLocalModels.has('+ident+')\n','')
        pos=s.index(indent+'const src=remote?await mgStagePacks.model('+ident+',tmp,valid)')
        end=s.index(indent+'if(!valid()){next.destroy',pos)
        s=s[:pos]+indent+'const next=await homeModel38('+ident+',tmp,valid)\n'+indent+'if(!next)return\n'+indent+'const remote=tmp.length>0\n'+s[end:]
    s=once(s,"   mount(outfits().includes(chosen)?chosen:standard())","   mount(!displayOnly&&outfits().includes(requested)?requested:outfits().includes(chosen)?chosen:standard())")
    s=once(s,"   if(!id.endsWith('00'))return ''","   if(!id.endsWith('00')&&!pairs.has(id))return ''")
    s=s.replace("   if(!mgLocalModels.has(id)){\n    try{\n     const settings=await mgStagePacks.model(id,r.urls,valid)", """   if(window.mgPatchedModels43?.has(id)&&valid()){
    try{r.actor=await from(location.origin+'/magica/resource/image_native/live2d_v4/'+id+'/model.model3.json')}catch{}
   }
   if(!r.actor&&valid()&&mgLocalModels.has(id)){
    try{r.actor=await from(mgStagePacks.local(id))}catch{}
   }
   if(!r.actor&&valid()){
    try{
     const settings=await mgStagePacks.model(id,r.urls,valid)""")
    s=once(s,"    if(!r.actor&&valid()&&looseModels18.has(id)){","    if(!r.actor&&valid()&&/^\\d{6}$/.test(id)){\n     r.remote=false")
    s=once(s,"     catch(e){if(valid())console.warn('live2d25',id,e)}","""     catch(e){if(valid())try{r.actor=await from(location.origin+'/magica/resource/image_native/live2d/'+id+'/model.model3.json')}catch{}}""")
    s=s.replace("const use=mgLocalModels.has(id)?id:fallback","const use=fallback")
    s=once(s,"if(!mgLocalModels.has(use))return release(r)","""if(!mgLocalModels.has(use)){
     if(valid()&&panel.offsets99&&r.slot===0)box.style.background='url("/magica/collection/'+id.slice(0,4)+'.png") no-repeat '+(panel.offsets99[0]*100)+'% center / contain'
     return release(r)
    }""")
    s=once(s,"   pose(data.voice||data.key,data.id)","""   const cue=data.voice||data.key
   if(/^vo_char_/.test(cue)){
     pose(cue,data.id);window.mgVoice?.play(cue,'archive')
     if(data.txtVisible!==false&&data.txtVisible!=='false')mgCharacter38.show(cue,true)
   }""")
    s=once(s,"   const j=refs.Motions?.Tap?.findIndex(x=>x.File.endsWith('motion_'+num(r.motion)+'.motion3.json'))","""   const names=Object.keys(refs.Motions||{})
   const group=['Tap',...names.filter(n=>n!=='Tap')].find(n=>refs.Motions?.[n]?.some(x=>x.File.endsWith('motion_'+num(r.motion)+'.motion3.json')))
   const j=refs.Motions?.[group]?.findIndex(x=>x.File.endsWith('motion_'+num(r.motion)+'.motion3.json'))""")
    s=once(s,"Promise.resolve(a.motion('Tap',j,3))","Promise.resolve(a.motion(group,j,3))")
    s=once(s,"   if(!s||!line||!s.panel.isConnected)return","   if(!s||!s.panel.isConnected||!/^vo_char_/.test(key))return")
    s=once(s,'   const role=s.cast.find(x=>x[1]===String(id))||s.cast[0]',"""   const role=s.cast.find(x=>x[1].slice(0,4)===key.slice(8,12))||s.cast.find(x=>x[1]===String(id))
   if(!role)return""")
    s=once(s,"   role[2]=Number(",r"""   mgCharacter38.animate(key,role[1],frame=>{
     if(scene!==s||!s.panel.isConnected)return
     const face=/mtn_ex_(\d+)/.exec(frame.face)
     if(face)role[2]=Number(face[1])
     if(Number.isInteger(frame.motion))role[3]=frame.motion
     s.stage.draw([s.cast,[]],role[0])
   })
   if(!line||(!line[1]&&line[2]==null))return
   role[2]=Number(""")
    s=between(s,'   clearTimeout(s.timer)\n   s.line.textContent=',"\n }\n function command(c){","")
    s=once(s,"     if(c.startsWith('game:481,')){const d=JSON.parse(c.slice(9));pose(d.voice||d.key,d.id)}","""     if(c.startsWith('game:481,')){
       const d=JSON.parse(c.slice(9)),k=d.voice||d.key
       mgCharacter38.stop();pose(k,d.id)
       if(d.txtVisible!==false&&d.txtVisible!=='false')mgCharacter38.show(k,true)
     }""")
    s=once(s,"   if(engine.renderer.gl?.isContextLost())return","   if(engine.renderer.gl?.isContextLost())return retryHome54(retry)")
    s=once(s,"       engine.view.addEventListener('webglcontextlost',()=>{engine.view.remove();portrait()})","""       engine.view.addEventListener('webglcontextlost',event=>{
         event.preventDefault();engine.stop()
         if(inHome()){engine.view.hidden=true;portrait()}
       })
       engine.view.addEventListener('webglcontextrestored',()=>{
         if(!inHome())return
         host.style.background='none';host.dataset.render='live'
         requestAnimationFrame(()=>window.mgHomeRefresh23())
       })""")
    s=once(s,"""   if(!target||target.dataset.pending==='yes'||!target.clientWidth||!target.clientHeight){
     if(retry<24)homeTimer25=setTimeout(()=>window.mgHomeRefresh23(retry+1),100)
     return
   }""","""   if(target&&target!==host&&target.dataset.pending==='yes')delete target.dataset.pending
   if(!target||target.dataset.pending==='yes'||!target.clientWidth||!target.clientHeight)return retryHome54(retry)""")
    s=once(s,"   view.style.display='block'","""   view.style.setProperty('display','block','important')
   view.style.setProperty('visibility','visible','important')
   view.style.setProperty('opacity','1','important')""")
    s=once(s,"   engine.view.style.visibility='visible'\n   engine.view.style.opacity='1'","   actor.visible=true;actor.alpha=1")
    s=once(s," window.mgHomeRefresh23=(retry=0)=>{",""" let reported54=-1
 function retryHome54(retry){
   const owner=seq
   if(retry<24)homeTimer25=setTimeout(()=>{
     if(owner===seq)window.mgHomeRefresh23(retry+1)
   },100)
   else if(inHome()&&host.dataset.render==='live'&&host.dataset.pending!=='yes'){
     reported54=-1
     window.__mgStory18?.('homeLost',active,0)
   }
 }
 window.mgHomeRefresh23=(retry=0)=>{""")
    s=once(s,"""   if(target.clientWidth&&view.getBoundingClientRect().width===0&&retry<24)
     homeTimer25=setTimeout(()=>window.mgHomeRefresh23(retry+1),100)""","""   const rect=view.getBoundingClientRect()
   if(view.isConnected&&rect.width>0&&rect.height>0&&actor.visible&&actor.worldAlpha>0&&
      getComputedStyle(view).visibility!=='hidden'){
     if(reported54!==seq||retry)window.__mgStory18?.('homeCanvas',active,Math.round(rect.width))
     reported54=seq
   }else retryHome54(retry)""")
    s=once(s,"   if(host!==target){host=target;tap=0;engine?.view.remove()}","""   if(host!==target){
     if(host){delete host.dataset.pending;delete host.dataset.render}
     host=target;tap=0;engine?.view.remove()
   }""")
    s=once(s,"           host=null;wanted='';engine.stop();mgTalk.stop()","""           delete host.dataset.render;delete host.dataset.pending
           host=null;wanted='';engine.stop();mgTalk.stop()""")
    s=once(s," let homeTimer25", """ let homeTimer25
 function resumeHome45(){
   if(!document.hidden&&location.hash.split('?')[0]==='#/MyPage')
     requestAnimationFrame(()=>window.mgHomeRefresh23())
 }
 document.addEventListener('visibilitychange',resumeHome45)
 window.addEventListener('pageshow',resumeHome45)
 document.addEventListener('transitionend',event=>{
   if(event.target===host||event.target?.id==='MyPage')resumeHome45()
 })""")
    s=home45(s)
    s=s.replace('const from=src=>PIXI.live2d.Live2DModel.from(src,','const from=src=>mgLoad44(src,')
    p.write_text(s,encoding='utf8')
    p=d/'talk/talk.js'
    s=p.read_text(encoding='utf8')
    s=once(s," window.mgVoice?.play(k,'talk')",""" if(!gallery)window.mgPages38?.homeMotion(k,actor,curr,pref.sub)
 window.mgVoice?.play(k,'talk')""")
    s=once(s,"  if(window.mgLines[k])map.set(i,k)","  if(window.mgVoiceAliases43?.[k])continue\n  window.mgPages38?.hydrate(k)\n  if(window.mgLines[k]&&!['（空）','未定'].includes(window.mgLines[k][0]))map.set(i,k)")
    s=once(s," const line=window.mgLines[k]"," k=window.mgVoiceAliases43?.[k]||k\n window.mgPages38?.hydrate(k)\n const line=window.mgLines[k]")
    s=once(s,"if(pref.sub)show(phrase,k)","if(pref.sub&&(!gallery||phrase))show(phrase,k)")
    s=s.replace("window.mgLines[k][0].replace(/@/g","window.mgLines[k][0].replace(/[@＠]/g")
    s=once(s," const k=keys.find(id=>id.endsWith('_'+voice.slice(-2)))",""" const k=window.mgLines?.[voice]&&voice.slice(8,12)===curr.slice(0,4)?voice:null""")
    s=once(s,"  if(pose>=0)actor.motion('Tap',pose,3)","""  if(pose>=0)Promise.resolve(actor.motion('Tap',pose,3)).catch(()=>{})
  else for(const [group,entries] of Object.entries(ref.Motions||{})){
   const at=entries.findIndex(x=>x.File?.endsWith('motion_'+String(line?.[2]).padStart(3,'0')+'.motion3.json'))
   if(at>=0){Promise.resolve(actor.motion(group,at,3)).catch(()=>{});break}
  }""")
    s=once(s,"x.File.endsWith('/'+line?.[1])","x.File.split('/').pop()===line?.[1]?.split('/').pop()")
    s=captions45(s)
    s=once(s," window.mgVoice?.stop('talk')"," if(!gallery){window.mgPages38?.stop();window.mgPages38?.cancelMotion()}\n window.mgVoice?.stop('talk')")
    p.write_text(s,encoding='utf8')
    p=d/'js/view/collection/CollectionDetailView.js'
    if p.exists():
        s=p.read_text(encoding='utf8')
        s=once(s,'var b;d.live2dList.filter(function(c,d){0<=c.live2dId.indexOf(a)&&(b=c)});return b',r"""var suffix=String(a).slice(-2).padStart(2,"0"),
 id=String(d.charaId||d.card?.charaId||"")+suffix,
 match=(d.live2dList||[]).find(c=>String(c.live2dId)===id)||
   (d.live2dList||[]).find(c=>String(c.live2dId).slice(-2)===suffix);
 return {voicePrefixNo:String(match?.voicePrefixNo??window.mgVoiceIndex?.banks?.[id]??"00").padStart(2,"0")}""")
        p.write_text(s,encoding='utf8')

def exchange40(d):
    # Keep JSON.parse and native XHR untouched. The CN dictionary is a
    # presentation transform, never a codec for requests, storage or assets.
    p=d/'js/libs/jquery-3.7.1.min.js'
    s=p.read_text(encoding='utf8')
    s=between(s,'    var _op = JSON.parse; JSON.parse = function(text, r){',
              '    function installNetworkReliability(){',"""    var _op = JSON.parse;
    window.mgParseDisplay485=function(text){
      var value=_op(text);
      return window.mgTranslatePage40(value);
    };
    window.mgCopyDisplay485=function(value,key){
      if(!value||typeof value!=='object')return value;
      return window.mgTranslatePage40(_op(JSON.stringify(value)),key);
    };
""")
    # Only cache the deterministic translation of the current two lists.
    # Match full input per row and never hand a cached mutable object to Backbone.
    s=once(s,'    function tr(o,p){',"""    var page40=null, translated40=Object.create(null);
    function tr(o,p){
        if(page40&&(p==='userCharaList'||p==='userCardList')&&page40[p]===o&&Array.isArray(o)){
            var before=translated40[p]||[],next=[],budget=12*1024*1024;
            for(var i40=0;i40<o.length;i40++){
                if(budget<=0){tr(o[i40],p);continue}
                var raw=JSON.stringify(o[i40]),hit=before[i40];
                if(hit&&hit.raw===raw){
                    o[i40]=_op(hit.text);
                    next.push(hit);
                }else{
                    tr(o[i40],p);
                    next.push({raw:raw,text:JSON.stringify(o[i40])});
                }
                budget-=raw.length+next[i40].text.length;
            }
            translated40[p]=next;
            return;
        }""")
    s=once(s,'window.__MAGIACN_TRANSLATE__=tr;', """window.__MAGIACN_TRANSLATE__=tr;
    window.mgTranslatePage40=function(body,key,fast){
      var previous=homeLookupFast,oldPage=page40;
      try{
        homeLookupFast=!!fast&&body&&body.resultCode==='success'&&Array.isArray(body.userCharaList)&&Array.isArray(body.userCardList);
        page40=homeLookupFast?body:null;
        tr(body,key||null);
      }catch(e){console.warn('CN page translation',e)}
      finally{homeLookupFast=previous;page40=oldPage}
      return body;
    };""")
    p.write_text(s,encoding='utf8')
    # Static display files bypass the API. Keep config, local preferences,
    # request bodies and model clones on the ordinary JSON parser.
    for name in ('user/MyPage','view/system/AnnounceView','view/user/BannerView',
                 'view/etc/HelpView','view/etc/HelpPopupView','top/Maintenance',
                 'quest/puellaHistoria/CreateModel','quest/secondPartLast/ConvertModel',
                 'event/EventWalpurgis/parts/GroupRaid/Stamp',
                 'quest/puellaHistoria/lastBattle/parts/GroupRaid/Stamp',
                 'campaign/sumo/CampaignSumoMain','campaign/sumo/CampaignSumoCharaSelect',
                 'view/memoria/PieceArchiveView','view/memoria/UserMemoriaListView'):
        page=d/('js/'+name+'.js')
        if not page.is_file():continue
        code=page.read_text(encoding='utf8')
        if name=='user/MyPage':
            code=once(code,'b=JSON.parse(b);b=p.sortBy(b,','b=window.mgParseDisplay485(b);b=p.sortBy(b,')
        else:
            code=re.sub(r'JSON\.parse\((?!JSON\.stringify)', 'window.mgParseDisplay485(',code)
        page.write_text(code,encoding='utf8')

    # Backbone toJSON() shares nested references with its models. The result
    # view also receives the live receipt used to acknowledge a settlement.
    page=d/'js/view/quest/QuestResultView.js'
    code=page.read_text(encoding='utf8')
    code=between(code,'var __magiaCnQuestBattle=a.questBattleModel','this.oldGameUser=',"""if(a.questBattleModel&&a.questBattleModel.questBattle){
      a.questBattleModel=Object.assign({},a.questBattleModel,{
        questBattle:window.mgCopyDisplay485(a.questBattleModel.questBattle,"questBattle")
      });
    }
    this.model=window.mgCopyDisplay485(this.model);
    """)
    page.write_text(code,encoding='utf8')
    # jQuery's XHR transport reports non-text responses as "binary".
    # Use its JSON converter only for local pages with owned response objects.
    p=d/'js/_common/ajaxControl.js'
    s=p.read_text(encoding='utf8')
    s=once(s,'typeof window.__MAGIACN_TRANSLATE__&&window.__MAGIACN_TRANSLATE__(a,b)',
             'typeof window.mgCopyDisplay485&&(a=window.mgCopyDisplay485(a,b))')
    anchor='a={url:"/magica/api/page/"+c.location,type:e,dataType:"json",data:t};'
    s=once(s,anchor,anchor+"""
if(window.XMLHttpRequest.mgObjects40&&/^(MyPage|CollectionTop|CharaListTop|CharaListCompose|CharaListComposeMagia|CharaListCustomize|CharaListEquip|MemoriaTop|MemoriaList|PieceArchive|ItemListTop)$/.test(c.location)){
 a.xhrFields={responseType:"json"};a.converters={"binary json":true};
}
""")
    p.write_text(s,encoding='utf8')
    p=d/'engine.js'
    s=p.read_text(encoding='utf8')
    s=once(s,'root.XMLHttpRequest=XHR;', 'XHR.mgObjects40=true;root.XMLHttpRequest=XHR;')
    # Backbone may annotate a nested master. Make independently mutable rows
    # just as the text transport does, without constructing a multi-MB string.
    s=once(s,'    function answer(info,method,body){',"""    function pageObject40(v){
      if(v===null||typeof v!=='object')return v;
      if(Array.isArray(v))return v.map(pageObject40);
      var out={};
      for(var key of Object.keys(v)){
        var item=v[key];
        if(item===undefined||typeof item==='function')continue;
        if(key==='__proto__')Object.defineProperty(out,key,{value:pageObject40(item),enumerable:true,writable:true,configurable:true});
        else out[key]=pageObject40(item);
      }
      return out;
    }
    function displayBody485(info,body,asObject){
      // Native battle payloads and saves keep their original representation.
      if(info.kind!=='api'||!body||typeof body!=='object'||
         /^\\/magica\\/api\\/(?:quest\\/native|arena\\/native|save|storage)(?:[/?]|$)/.test(info.path)||
         typeof root.mgTranslatePage40!=='function')return asObject?pageObject40(body):body;
      return root.mgTranslatePage40(pageObject40(body),null,asObject);
    }
    function answer(info,method,body){""")
    s=once(s,'result=response.body;text=JSON.stringify(result);',
          "result=displayBody485(info,response.body,type==='json');if(type!=='json')text=JSON.stringify(result);")
    s=once(s,'new root.Response(JSON.stringify(response.body),',
          'new root.Response(JSON.stringify(displayBody485(info,response.body,false)),')
    # A home read with nothing to commit can project its own freshly decoded
    # profile. Keep the unprojected original for attendance, gifts and markers.
    s=once(s,'''        if(!disposable39)saved.profile=copyPiece(saved.profile);
        prepareHomeVisit(saved,loginEntrySaved,catalog);''','''        if(!disposable39&&!loginEntrySaved)saved.profile=copyPiece(saved.profile);
        prepareHomeVisit(saved,loginEntrySaved,catalog);''')
    s=once(s,"      if(mark){p=Object.assign({},p);p.fourthAnniversaryHome=mark;", """      if(mark||entry.post||gift&&gift.changed)saved.profile=projectionCopy(entry.profile);
      if(mark){p=Object.assign({},p);p.fourthAnniversaryHome=mark;""")
    p.write_text(s,encoding='utf8')


def quest46(d):
    def patch(name,before,after):
        page=d/name
        page.write_text(once(page.read_text(encoding='utf8'),before,after),encoding='utf8')
    # A committed Qb receipt is a bridge acknowledgement. Do not broadcast
    # it to purchase, movie, or other listeners on the shared commandDiv.
    patch('js/_common/base.js','nativeCallback=function(a){console.log("nativeCallback:function:",a);',
          'nativeCallback=function(a){if(a?.mgReceipt491!==undefined&&window.__mgCallback48?.(a)===false)return;')
    patch('js/_common/base.js','window.onerror=function(message,source,line,column,error){',
          'window.onerror=function cnError492(message,source,line,column,error){'
          'if(window.__mgWaitResult492?.(arguments,cnError492))return true;')
    patch('js/quest/QuestBackground.js','init:function(){h()},startCommand:',
          'init:function(){h();window.__mgBackground47?.(a);window.__mgReady46?.()},startCommand:')
    patch('js/quest/QuestBackground.js','console.log("background:NativeCallback:",b);',
          'if(window.__mgCallback48?.(b)===false)return;')
    patch('js/quest/QuestResult.js','a.questNativeResponse&&a.questNativeResponse.userQuestBattleResultList[0]&&',
          'a.questNativeResponse?.userQuestBattleResultList?.[0]&&')
    patch('js/quest/QuestResult.js','fetch:function(b){f=b||null;',
          'fetch:function(b){const refreshItems493=window.__mgBindResult46?.(a);f=b||null;')
    patch('js/quest/QuestResult.js','g.pageModelGet(this.needModelIdObj,null,b)',
          'g.pageModelGet(refreshItems493?this.needModelIdObj.map(x=>x.id==="userItemList"?{...x,refresh:true}:x):this.needModelIdObj,null,b)')
    patch('js/view/quest/QuestResultView.js','h.endQuest();h.nativeReload("#/TopPage")',
          'h.endQuest();if(window.__mgResultHome46)return window.__mgResultHome46();h.nativeReload("#/TopPage")')

    patch('js/quest/QuestResult.js','e=a.questNativeResponse;a.setStyle(h);',
          'window.__mgBeforeView47?.(a);e=a.questNativeResponse;a.setStyle(h);')
    patch('js/view/quest/QuestResultView.js','this.allInitialized();this.createDom()}else a.tapBlock',
          'this.allInitialized();this.createDom();window.__mgShown47?.(this.model)}else a.tapBlock')

    page=d/'js/view/quest/QuestResultView.js'
    page.write_text(result_taps483(page.read_text(encoding='utf8')),encoding='utf8')


def result_taps483(s):
    # Run CN's own callbacks once, whether the wait expires or a tap wins.
    # The rank display and follow decision have independent deadlines.
    s=touch_guard483(s,'b','a','#tapAction','tapSkip:function(b)')
    s=once(s,'tapSkip:function(b){if(!a.isScrolled()&&(b.currentTarget.dataset||b.currentTarget.dataset.nowFunc)){',
        """wait483:function(run,delay){
          if(this.model.questLoop)return setTimeout(run,delay);
          var view=this,el=a.doc.getElementById("tapAction"),queue=this.waiting483||(this.waiting483=[]);
          var step=function(){
            var index=queue.indexOf(step);
            if(index<0)return;
            queue.splice(index,1);
            clearTimeout(step.timer);
            if(!queue.length){
              a.removeClass(el,"active");
              el.dataset.nowFunc="noneActive";
            }
            if(view===d&&el===a.doc.getElementById("tapAction"))run()
          };
          queue.push(step);
          el.dataset.nowFunc="wait483";
          a.addClass(el,"active");
          return step.timer=setTimeout(step,delay)
        },tapSkip:function(b){
          var el=b.currentTarget,mode=el.dataset.nowFunc;
          if(this.claimScrolled35(b)||!el.classList.contains("active"))return;
          if(mode==="wait483"){
            b.preventDefault();
            (this.waiting483||[]).slice().forEach(function(step){step()});
            return
          }
          if(["charaExp","charaEp","nextBtn","nextPageBtn","EventGaugeUp"].includes(mode)){""")
    # The outer handler already validated the gesture. Do not test it twice.
    s=once(s,'this.nextBtnFunc(b);','this.nextBtnFunc();')
    s=once(s,'this.setEventGaugeUpSec(b)','this.setEventGaugeUpSec()')
    for anchor in ('firstStep:function(){d.setSe();', '},2500);', 'epExpFunc:function(){d.unitEpUpFlag=!1;d.timeOuts='):
        s=once(s,anchor+'setTimeout(function(){',anchor+'d.wait483(function(){')
    s=once(s,'d.timeOuts=setTimeout(function(){h.startSe(1007);for(var c=',
             'd.timeOuts=d.wait483(function(){h.startSe(1007);for(var c=')
    return once(s,'removeView:function(){this.trigger("removeChild',
        'removeView:function(){(this.waiting483||[]).splice(0).forEach(function(step){clearTimeout(step.timer)});this.trigger("removeChild')
