"""V20. Use the client's existing display commands and exact local art."""
from pathlib import Path
from cn_web_v19 import stage as previous_stage
from cn_web_v17 import once

DISPLAY=r"""/* MG20_DISPLAY */
/* MG31_DISPLAY_SLOT */
function mgImage20(img,images){
 const key=img.dataset.nativebgkey??img.dataset.nativeimgkey
 const card=/^card_[0-9]+_[lmsd]$/.test(key)
 const src=img.dataset.src
 const source=card&&(!src||!src.endsWith('/'+key+'.png'))?
   (images?.[key]||'resource/image_native/card/image/'+key+'.png'):src||images?.[key]
 if(typeof source!=='string')return
 const file=source.replace(/^\/magica\//,'')
 if(!/^resource\/image_(native|web)\/[a-zA-Z0-9_./-]+\.(png|jpe?g)$/i.test(file)||file.includes('..'))return
 const url='/magica/'+file
 if(img.dataset.nativebgkey!=null){
  img.style.backgroundImage='url("'+url+'")'
  return
 }
 if(img.dataset.loaded38===url&&img.getAttribute('src')===img.dataset.alt38)return
 if(/\/card_\d+_[lm]\.png$/.test(url)){
  const alt=url.replace(/_[lm]\.png$/,url.endsWith('_m.png')?'_l.png':'_m.png')
  img.onerror=()=>{
   if(img.getAttribute('src')!==url)return
   img.onerror=null
   if(url.endsWith('_l.png')&&img.closest('#followImageWrap'))Object.assign(img.style,{left:'-41px',top:'8px',width:'512px',height:'512px'})
   img.dataset.loaded38=url;img.dataset.alt38=alt;img.src=alt
  }
  // GachaTop can set src when the template is parsed. Attach the same
  // retry even if that first request has already returned a missing image.
  if(img.getAttribute('src')===url&&img.complete&&!img.naturalWidth){img.onerror();return}
 }
 if(img.getAttribute('src')!==url)img.src=url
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
