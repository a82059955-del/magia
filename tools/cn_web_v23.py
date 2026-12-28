"""Stage only the CN iOS web client. Keep V22 recovery and native audio."""
from pathlib import Path
from cn_web_v17 import once
from cn_web_v22 import stage as previous

REFRESH = r""" window.mgHomeRefresh23=()=>{
   if(!gameModel||location.hash.split('?')[0]!=='#/MyPage')return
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

def stage(root):
    previous(root)
    base=Path(root)/'www'/'magica'
    p=base/'entry.js'
    s=p.read_text()
    s=once(s,"window.mgBackground98={change,load}","window.mgBackground98={change,load,cancel(){++serial;if(active){URL.revokeObjectURL(active);active=null}}}")
    s=once(s," let gameModel=''"," let gameModel=''\n"+REFRESH)
    s=once(s,"if(host&&!host.isConnected){","""if(inHome()&&actor&&host.dataset.render==='live'&&host.dataset.pending!=='yes'&&engine.view.parentNode!==host){
           window.mgHomeRefresh23()
         }else if(host&&!host.isConnected){""")
    s=once(s,"           removePartner()\n         }else if(!host","           removePartner()\n           requestAnimationFrame(()=>window.mgHomeRefresh23())\n         }else if(!host")
    s=once(s,"     if(valid())window.__mg16bg=5",r"""     const map=/^quest_top\/bg_map_(\d+)\.ExportJson$/.exec(key)
     if(map&&valid()&&await paint('/magica/talk/'+map[1]+'.jpg',4))return
     if(valid())window.__mg16bg=5""")
    s=once(s,"if(!/^\\/magica\\/resource\\/image_web", "if(!/^(?:\\/magica\\/)?resource\\/image_web")
    p.write_text(s)
    p=base/'js/user/BackgroundSet.js'
    s=once(p.read_text(),'b.responseSetStorage(a);new b.PopupClass','b.responseSetStorage(a);b.settingThemeInit();new b.PopupClass')
    p.write_text(s)
