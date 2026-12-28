"""V20. Use the client's existing display commands and exact local art."""
from pathlib import Path
from cn_web_v19 import stage as previous_stage
from cn_web_v17 import once

DISPLAY=r"""/* MG20_DISPLAY */
/* MG31_DISPLAY_SLOT */
function mgImage20(img,images){
 const key=img.dataset.nativebgkey??img.dataset.nativeimgkey
 const source=img.dataset.src||images[key]
 if(typeof source!=='string')return
 const file=source.replace(/^\/magica\//,'')
 if(!/^resource\/image_(native|web)\/[a-zA-Z0-9_./-]+\.(png|jpe?g)$/i.test(file)||file.includes('..'))return
 const url='/magica/'+file
 if(img.dataset.nativebgkey!=null){
  img.style.backgroundImage='url("'+url+'")'
  return
 }
 if(img.getAttribute('src')===url)return
 if(/\/card_\d+_l\.png$/.test(url))img.onerror=()=>{
  img.onerror=null
  if(img.closest('#followImageWrap'))Object.assign(img.style,{left:'-41px',top:'8px',width:'512px',height:'512px'})
  img.src=url.replace('_l.png','_m.png')
 }
 img.src=url
}
"""


def stage(root):
    previous_stage(root)
    base=Path(root)/'www'/'magica'
    page=base/'entry.js'
    js=once(page.read_text(encoding='utf8'),'caption();paint(items)','paint(items)')
    js=once(js,'function gameCommand(c){',DISPLAY+'''
function gameCommand(c){
  if(typeof c==='string'&&c.startsWith('game:')&&mgDisplay20(c))return''')
    start=js.index("    const apply=()=>document.querySelectorAll('img[data-nativeimgkey]')")
    js=js[:start]+"""    const apply=()=>document.querySelectorAll('img[data-nativeimgkey],[data-nativebgkey]').forEach(img=>mgImage20(img,images))
"""+js[js.index('    apply()\n    requestAnimationFrame(apply)',start):]
    page.write_text(js,encoding='utf8')
