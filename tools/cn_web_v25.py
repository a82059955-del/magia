"""V25: CN command registration, display lifetimes and result-only recovery."""
from pathlib import Path
from cn_web_v17 import once
from cn_web_v21 import between
from cn_web_v24 import stage as previous

DISPLAY=r""" /* MG25_DISPLAY */
 let miniSerial22=0,disposeMini,sectionTicket=0
 function stopMini(){
  ++miniSerial22;disposeMini?.();disposeMini=null
 }
 function mini22(c){
  stopMini()
  if(!miniPage())return
  let data
  try{data=JSON.parse(c.slice(9))}catch{return}
  const id=String(data?.id),serial=miniSerial22,page=location.href
  if(!/^\d{6}$/.test(id))return
  const valid=()=>serial===miniSerial22&&page===location.href&&miniPage()
  Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'22',op:'mini',id}))
   .then(result=>{
    if(valid()&&result?.model)disposeMini=mountMini25(result,data,valid)
   }).catch(e=>console.warn('mini25',id,e))
 }
 function section25(data){
  const ticket=++sectionTicket,page=location.href
  window.mg99?.clear?.()
  const show=id=>{
   if(ticket!==sectionTicket||location.href!==page||route()!=='QuestBattleSelect')return
   if(/^\d{6}$/.test(String(id)))window.mg99?.show?.({...data,id:String(id),key:null})
  }
  if(String(data.id)!=='0')return show(data.id)
  Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'25',op:'section',id:String(data.key)}))
   .then(show).catch(e=>console.warn('section25',e))
 }
 function shopCommand(c,op){
  if(op===312){leaveShop();return true}
  if(op===311){
   leaveShop()
   shopActive=true
  }
  window.mg99?.command?.(c)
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
    s=between(s,' let shopTicket=',' function dispatch(c,prepared=false){',""" let shopActive=false
 function leaveShop(){
  if(!shopActive)return
  shopActive=false
  window.mgVoice?.stop('shop')
  if(window.mg99?.clear)window.mg99.clear()
  else window.mg99?.command?.('game:312')
 }
"""+Path(__file__).with_name('cn_mini25.js').read_text()+DISPLAY)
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
  if(route()==='QuestBattleSelect'){
   if(op===312){++sectionTicket;window.mg99?.clear?.();return true}
   if(op===311){try{section25(JSON.parse(c.slice(9)))}catch{}return true}
  }""")
    for line in ["  if(op===422)return layers.has(421)&&send(c)","  if(op===430&&!miniPage())return false","   if(route()==='QuestBattleSelect'&&String(data?.id)==='0')return true"]:
        s=once(s,line,'')
    s=once(s,'++miniSerial22;leaveShop();clear()', 'stopMini();++sectionTicket;composeCancel?.();leaveShop();clear()')
    s=once(s,'  ++miniSerial22\n  if(route()',"""  stopMini();++sectionTicket;composeCancel?.()
  if(route()!=='SubQuest'&&layers.has(342))dispatch('game:342')
  if(route()""")
    s=once(s,"  if(!miniPage()&&layers.has(431))dispatch('game:431')",'')
    s=once(s,' if(/^game:(231|233|352)'," if(/^game:231(?:,|$)/.test(c))return false\n if(/^game:(233|352)")
    s=once(s,'prefs,help,clear}', 'prefs,help,clear,show}')
    s=once(s,"   if(!host){\n     const mark=serial","   if(!host||!host.clientWidth||!host.clientHeight){\n     const mark=serial")
    s=once(s,'if(attempt<5)setTimeout','if(attempt<25)setTimeout')
    s=once(s,"   pose(data.voice||data.key,data.id)","""   pose(data.voice||data.key,data.id)
   if(page==='ShopTop'&&/^vo_[a-zA-Z0-9_-]+$/.test(data.key))window.mgVoice?.play(data.key,'shop')""")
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
    p.write_text(s)
    p=d/'js/view/chara/CharaImgView.js'
    p.write_text(once(p.read_text(),'this.$el.html(this.template({model:this.model.toJSON()}));',r"""var m=this.model.toJSON();
m.displayCardId=m.displayCardId||m.cardId||m.card?.cardId;
this.$el.html(this.template({model:m}));
var img=this.el.querySelector('img[data-nativeimgkey]');
if(img&&window.mgImage20){
 window.mgImage20(img,{});
 img.addEventListener('load',function(){if(img.isConnected)img.parentNode.style.opacity='1'},{once:true})
}"""))
