"""V25.1. Retain V25 panel, quest and compose handling on the staged web."""
from pathlib import Path
from cn_web_v17 import once
from cn_web_v21 import between
from cn_web_v25 import stage as previous

NATIVE=r""" /* MG25_DISPLAY */ /* MG251_NATIVE */
 let miniSerial22=0,sectionTicket=0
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
  Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'22',op:'mini',id}))
   .then(ready=>{
    if(ready!==1||!valid())return
    const present=()=>{
     if(!valid())return
     if(!send(c))return
     layers.add(431);sync()
     window.__mgStory18?.('miniSent',id)
    }
    if(window.requestAnimationFrame)window.requestAnimationFrame(present)
    else present()
   }).catch(e=>console.warn('mini251',id,e))
 }
"""

def stage(root,audit=False):
    previous(root,audit=audit)
    d=Path(root)/'www/magica'
    p=d/'entry.js'
    s=between(p.read_text(),'// Render the exported Cocos Studio idle skeleton.', ' function section25(data)',NATIVE)
    s=once(s," if(/^game:231(?:,|$)/.test(c))return false\n if(/^game:(233|352)"," if(/^game:(231|233|352)")
    if 'mountMini25' in s or 'MG25_DISPLAY' not in s:
        raise ValueError('unexpected V25 scene handlers')
    p.write_text(s)
