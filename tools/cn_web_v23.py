"""Stage only the CN iOS web client. Keep V22 recovery and native audio."""
from pathlib import Path
from cn_web_v17 import once
from cn_web_v21 import between
from cn_web_v22 import stage as previous

BG = r"""  if(op===410||op===411){
   const generation=++backgroundSerial
   window.mgBackground98?.cancel?.()
   if(op===411){
    if(bg)send(c)
    bg='';sync();return true
   }
   let asset
   try{asset=JSON.parse(c.slice(9))}catch{return true}
   const {filedir,filename}=asset
   if(!/^resource\/image_native\/bg\/(web|story|quest_top)\/$/.test(filedir)||
      typeof filename!=='string'||!/^[-\w]{1,80}\.(jpg|png|ExportJson)$/.test(filename))return false
   const commit=()=>{
    if(generation!==backgroundSerial)return
    if(send(c)){
     bg=c;sync();window.__mg16bg=6
     window.mgHomeRefresh23?.()
    }else fallback()
   }
   const fallback=()=>{
    if(generation!==backgroundSerial)return
    if(bg)send('game:411')
    bg='';sync()
    window.mgBackground98?.change(asset)
   }
   if(filename==='web_0002.jpg'||filename==='web_black.jpg'){
    if(!send(c)){bg='';sync();return false}
    bg=c;sync();window.__mg16bg=6;return true
   }
   if(!filename.endsWith('.ExportJson')){
    if(bg)send('game:411')
    bg='';sync();return false
   }
   const name=filedir.split('/')[3]+'/'+filename
   Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'23',op:'background',name}))
     .then(ready=>ready===1?commit():fallback(),fallback)
   return true
  }
"""

REFRESH = r""" window.mgHomeRefresh23=()=>{
   if(!gameModel||location.hash.split('?')[0]!=='#/MyPage'||document.getElementById('magiaStory'))return
   const target=document.querySelector('#MyPage .live2dArea')
   if(!target||target.dataset.pending==='yes')return
   if(!inHome()||!actor||!engine){restore();return}
   if(engine.view.parentNode!==target)target.prepend(engine.view)
   engine.view.hidden=false
   engine.view.style.visibility='visible'
   engine.view.style.opacity='1'
   engine.start();resize();engine.renderer.render(engine.stage)
 }
 window.addEventListener('hashchange',()=>{
   if(location.hash.split('?')[0]==='#/BackgroundSet')window.mgStoryStart21?.()
   else requestAnimationFrame(()=>window.mgHomeRefresh23())
 })
"""

VOICE = r"""    const turn=++voiceTurn23
    window.mgVoice?.stop()
    const resolve=async cue=>{
      if(typeof cue!=='string'||!/^fullvoice\/section_(event_)?\d+\/vo_full_/.test(cue))return cue
      try{return await window.webkit.messageHandlers.magiaPacks.postMessage({key:'21',op:'voice',cue})||cue}
      catch{return cue}
    }
    speaking=Promise.all([].concat(voice||[]).map(resolve)).then(cues=>{
      if(turn===voiceTurn23&&!closed&&current()===line&&panel.isConnected&&mode==='line'&&window.mg99.prefs().voice)
        return window.mgVoice?.play(cues)
    })
"""

def stage(root):
    previous(root)
    base=Path(root)/'www'/'magica'
    p=base/'entry.js'
    s=p.read_text()
    s=once(s," let bg='',style"," /* MG23_DISPLAY */\n let bg='',style,backgroundSerial=0\n const miniPage=()=>/^(?:GachaTop|CharaList\\w*)$/.test(route())")
    s=once(s,'if(!layers.size){style','if(!layers.size&&!bg){style')
    s=between(s,'  if(op===410){','  if(layers.has(op))',BG)
    s=once(s,'  if(!layers.size&&bg)send(bg)','  // A second 410 can tear down the mini that just mounted.')
    s=once(s,"if(route()!=='GachaTop')return\n  let id","if(!miniPage())return\n  let id")
    s=once(s,"page===location.href&&route()==='GachaTop'","page===location.href&&miniPage()")
    s=once(s,"if([430,432,470,490].includes(op)&&route()!=='GachaTop')","if(op===430&&!miniPage())return false\n  if([432,470,490].includes(op)&&route()!=='GachaTop')")
    s=once(s,"if(route()!=='GachaTop')for(const op of [431,433,471,491])","if(!miniPage()&&layers.has(431))dispatch('game:431')\n  if(route()!=='GachaTop')for(const op of [433,471,491])")
    s=once(s,"window.addEventListener('pagehide',clear)","window.addEventListener('pagehide',()=>{++backgroundSerial;++miniSerial22;clear();dispatch('game:411')})")
    s=once(s,"window.mgBackground98={change,load}","window.mgBackground98={change,load,cancel(){++serial;if(active){URL.revokeObjectURL(active);active=null}}}")
    s=once(s,"  if(!Object.hasOwn(pairs,op)||!current())return false","""  if(route()==='ShopTop'&&[311,312,481,482].includes(op)){
   window.mg99?.command(c)
   return true
  }
  if(!Object.hasOwn(pairs,op)||!current())return false""")
    s=once(s,"['CollectionTop','CharaCollection','BackgroundSet'].includes(route())","['CollectionTop','CharaCollection','BackgroundSet','ShopTop'].includes(route())")
    s=once(s," let gameModel=''"," let gameModel=''\n"+REFRESH)
    s=once(s,"if(host&&!host.isConnected){","""if(inHome()&&actor&&host.dataset.render==='live'&&host.dataset.pending!=='yes'&&engine.view.parentNode!==host){
           window.mgHomeRefresh23()
         }else if(host&&!host.isConnected){""")
    s=once(s,"           removePartner()\n         }else if(!host","           removePartner()\n           requestAnimationFrame(()=>window.mgHomeRefresh23())\n         }else if(!host")
    s=once(s," let autoGeneration=0,speaking=null"," let autoGeneration=0,speaking=null,voiceTurn23=0")
    s=between(s,"    const playScene21=async()=>{","  }else window.mgVoice?.stop()",VOICE)
    s=once(s,"if(ready===1&&serial===miniSerial22&&page===location.href&&miniPage())dispatch(c,true)","""if(ready!==1)return
    const present=()=>{
      if(serial!==miniSerial22||page!==location.href||!miniPage())return
      // Give the CN background a frame before attaching its child.
      dispatch(c,true)
    }
    if(window.requestAnimationFrame)window.requestAnimationFrame(present)
    else present()""")
    s=once(s,"     if(valid())window.__mg16bg=5",r"""     const map=/^quest_top\/bg_map_(\d+)\.ExportJson$/.exec(key)
     if(map&&valid()&&await paint('/magica/talk/'+map[1]+'.jpg',4))return
     if(valid())window.__mg16bg=5""")
    s=once(s,"if(!/^\\/magica\\/resource\\/image_web", "if(!/^(?:\\/magica\\/)?resource\\/image_web")
    p.write_text(s)
    p=base/'js/user/BackgroundSet.js'
    s=once(p.read_text(),'b.responseSetStorage(a);new b.PopupClass','b.responseSetStorage(a);b.settingThemeInit();new b.PopupClass')
    p.write_text(s)
