"""V20. Use the client's existing display commands and exact local art."""
from pathlib import Path
from cn_web_v19 import stage as previous_stage
from cn_web_v17 import once

DISPLAY=r"""/* MG20_DISPLAY */
const mgDisplay20=(()=>{
 const layers=new Set()
 let bg='',style
 const send=c=>window.__mgDisplay20?.(c)===true
 const route=()=>location.hash.slice(2).split(/[/?]/)[0]
 function sync(){
  if(!layers.size){style?.remove();style=null;return}
  if(!style?.isConnected){
   style=document.createElement('style')
   style.textContent='html,body{background:transparent!important}'
   document.head.append(style)
  }
 }
 function current(){
  return /^(?:ShopTop|CharaList\w*|CharaEnhancementTree|QuestBattleSelect|MainQuest\w*|SubQuest|EventQuest|CharaQuest|DeckFormation|SupportSelect)$/.test(route())
 }
 const pairs={311:312,420:421,600:601,610:611,620:621,1000:1001}
 function dispatch(c){
  const op=Number(c.split(',',1)[0].slice(5))
  if(op===410){
   bg=c
   if(layers.size)send(c)
   return false // keep web background updated behind the native layer
  }
  if(op===411){bg='';return layers.size>0&&send(c)}
  if(layers.has(op)){
   send(c);layers.delete(op);sync();return true
  }
  if(op>=5&&op<=8)return layers.has(1001)&&send(c)
  if(op>=1002&&op<=1004)return layers.has(1001)&&send(c)
  if(op===481||op===482)return layers.has(312)&&send(c)
  if(op===422)return layers.has(421)&&send(c)
  if(!Object.hasOwn(pairs,op)||!current())return false
  if(op===1000&&route()!=='CharaEnhancementTree')return false
  if(op===311){
   let data
   try{data=JSON.parse(c.slice(9))}catch{return false}
   // QuestBattleSelect passes "0" plus the story key.
   if(!data||(!/^\d{6}$/.test(String(data.id))&&
     !(route()==='QuestBattleSelect'&&String(data.id)==='0'&&typeof data.key==='string')))return false
  }
  if(!layers.size&&bg)send(bg)
  if(!send(c))return false
  layers.add(pairs[op]);sync();return true
 }
 function clear(){
  for(const op of layers)send('game:'+op)
  layers.clear();sync()
 }
 window.addEventListener('pagehide',clear)
 window.addEventListener('hashchange',()=>{
  if(!current())clear()
  else if(route()!=='CharaEnhancementTree'&&layers.has(1001))dispatch('game:1001')
 })
 return dispatch
})()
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
// Prefer original set art. On a miss use only a reward from this actual offer.
function mgReward20(img){
 if(!img?.dataset?.mgReward||!img.classList.contains('commonItemImg'))return
 const original=img.getAttribute('src')||''
 if(!/^\/magica\/resource\/image_web\/item\/set\/[a-z0-9_-]+\.png$/i.test(original))return
 const reward=img.dataset.mgReward.split(',')[0]
 const gift=/^GIFT_(\d+)_\d+$/.exec(reward)
 const item=/^ITEM_([A-Z0-9_]+)_\d+$/.exec(reward)
 if(gift)img.src='/magica/resource/image_native/gift/item_gift_'+gift[1]+'.png'
 else if(item)img.src='/magica/resource/image_web/item/main/'+item[1].toLowerCase()+'.png'
 else if(/^RICHE_\d+$/.test(reward))img.src='/magica/resource/image_web/item/main/riche.png'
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
    template=base/'template/item/ItemImgParts.html'
    template.write_text(once(template.read_text(encoding='utf8'),
        '<img class="commonItemImg" data-cn-missing-label=',
        '''<img class="commonItemImg" data-mg-reward="<%- model.rewardCode || '' %>" data-cn-missing-label='''),encoding='utf8')
