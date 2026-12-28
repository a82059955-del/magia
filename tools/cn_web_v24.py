"""CN client V24. No additional controls, codecs or save changes."""
from pathlib import Path
from cn_web_v17 import once
from cn_web_v21 import between
from cn_web_v23 import stage as previous

DISPLAY=r""" /* MG24_DISPLAY */
 let shopTicket=0,shopActive=false,shopNative=false
 function inspect24(phase,id){
  window.__mgStory18?.(phase,id)
  if(!window.__mgStory18||!window.setTimeout)return
  setTimeout(()=>{
   try{window.webkit.messageHandlers.magiaPacks.postMessage({key:'24',op:'layers'}).catch(()=>{})}catch{}
  },240)
 }
 function leaveShop(){
  shopTicket++
  if(!shopActive)return
  shopActive=false
  if(shopNative){send('game:421');layers.delete(421);sync()}
  else if(window.mg99?.clear)window.mg99.clear()
  else window.mg99?.command?.('game:312')
  shopNative=false
 }
 function shopCommand(c,op){
  if(op===312){leaveShop();return true}
  if(op!==311){
   if(shopNative)send('game:422,'+c.slice(9))
   else window.mg99?.command?.(c)
   return true
  }
  leaveShop()
  let d
  try{d=JSON.parse(c.slice(9))}catch{return true}
  if(!/^\d{6}$/.test(String(d?.id)))return true
  const token=++shopTicket
  shopActive=true
  const show=ready=>{
   if(token!==shopTicket||route()!=='ShopTop')return
   if(ready===1&&send('game:420,'+JSON.stringify(d))){
    shopNative=true;layers.add(421);sync();inspect24('shopSent',d.id)
    if(/^vo_[a-zA-Z0-9_-]+$/.test(d.key))window.mgVoice?.play(d.key,'shop')
   }else window.mg99?.command?.(c)
  }
  const bridge=window.webkit?.messageHandlers?.magiaPacks
  if(!bridge||!window.__mgStory18)show(0)
  else Promise.resolve().then(()=>bridge.postMessage({key:'24',op:'shop',id:String(d.id)})).then(show,()=>show(0))
  return true
 }
"""

VOICE=r"""async function restoreVoice24(id,groups){
 const bridge=window.webkit?.messageHandlers?.magiaPacks
 if(!bridge||!groups||!window.mg99.prefs().voice)return
 let source
 try{source=await bridge.postMessage({key:'24',op:'scenario',id:String(id)})}catch{return}
 let added=0
 const normalize=t=>typeof t==='string'?t.replace(/[\s@]/g,''):''
 for(const [key,lines] of Object.entries(groups)){
  const rows=source?.[key]
  if(!Array.isArray(rows)||!Array.isArray(lines))continue
  const byText=new Map()
  for(const [text,cues] of rows){
   const k=normalize(text)
   if(k)byText.set(k,byText.has(k)?null:cues)
  }
  const seen=new Set(),duplicate=new Set()
  for(const line of lines)if(Array.isArray(line)){
   const k=normalize(line[1])
   if(seen.has(k))duplicate.add(k)
   seen.add(k)
  }
  for(const line of lines){
   if(!Array.isArray(line)||line[5]?.length)continue
   const k=normalize(line[1]),cues=byText.get(k)
   if(!duplicate.has(k)&&Array.isArray(cues)&&cues.length){line[5]=cues;added++}
  }
 }
 window.__mgStory18?.('voiceMap',id,added)
}
"""

def stage(root,audit=True):
    previous(root)
    p=Path(root)/'www/magica/entry.js'
    s=p.read_text()
    s=once(s,' let miniSerial22=0',DISPLAY+' let miniSerial22=0')
    s=between(s,"  if(route()==='ShopTop'&&[311,312,481,482].includes(op)){","  if(!Object.hasOwn(pairs,op)",'')
    s=once(s,'  if(layers.has(op)){',"""  if(route()==='ShopTop'&&[311,312,481,482].includes(op))return shopCommand(c,op)
  if(layers.has(op)){""")
    s=once(s,'  ++miniSerial22\n  if(!miniPage()',"""  ++miniSerial22
  if(route()!=='ShopTop')leaveShop()
  if(!miniPage()""")
    s=once(s,'  shopActive=false\n  if(shopNative)',"  shopActive=false\n  window.mgVoice?.stop('shop')\n  if(shopNative)")
    s=once(s,'++miniSerial22;clear();dispatch','++miniSerial22;leaveShop();clear();dispatch')
    s=once(s,'      dispatch(c,true)',"""      // Do not depend on the CN fade timer when the character page is paused.
      const data=JSON.parse(c.slice(9))
      if(data.fade>0)data.fade=0
      if(dispatch('game:430,'+JSON.stringify(data),true))inspect24('miniSent',id)""")
    s=once(s,"   if(filename==='web_0002.jpg'||filename==='web_black.jpg'){","""   if(filename==='web_0002.jpg'||filename==='web_black.jpg'){
    if(bg===c)return true""")
    s=once(s,"    if(bg)send('game:411')\n    bg='';sync()\n    window.mgBackground98", """    if(layers.size&&bg)return
    if(bg)send('game:411')
    bg='';sync()
    window.mgBackground98""")
    s=once(s,"     if(valid())window.__mg16bg=5","""     if(valid()&&window.__mgDisplay20&&window.webkit?.messageHandlers?.magiaPacks&&filename!=='web_common.ExportJson'){
       const ready=await window.webkit.messageHandlers.magiaPacks.postMessage({key:'23',op:'background',name:'web/web_common.ExportJson'})
       if(valid()&&ready===1){
        mgDisplay20('game:410,'+JSON.stringify({filedir:'resource/image_native/bg/web/',filename:'web_common.ExportJson'}))
        return
       }
     }
     if(valid())window.__mg16bg=5""")
    s=once(s,"if(location.hash.split('?')[0]==='#/BackgroundSet')window.mgStoryStart21?.()", """if(['#/BackgroundSet','#/ShopTop'].includes(location.hash.split('?')[0]))window.mgStoryStart21?.()""")
    s=once(s,"     window.__mgStory18?.('live',id)","""     window.__mgStory18?.('live',id)
     requestAnimationFrame(()=>{
       if(request!==seq||!inHome())return
       window.mgHomeRefresh23()
       const v=engine.view,rect=v.getBoundingClientRect()
       const visible=v.isConnected&&rect.width>0&&rect.height>0&&!engine.renderer.gl?.isContextLost()&&
         actor?.visible&&actor.worldAlpha>0&&getComputedStyle(v).visibility!=='hidden'
       window.__mgStory18?.(visible?'homeCanvas':'homeLost',id,Math.round(rect.width))
     })""")
    s=once(s,"async function scenario(id,cache){",VOICE+"async function scenario(id,cache){")
    s=once(s,'  groups=await scenario(id)','  groups=await scenario(id)\n  await restoreVoice24(id,groups)\n  if(closed)return')
    p.write_text(s)
    if audit:
        from cn_audit24 import build
        build(root)
