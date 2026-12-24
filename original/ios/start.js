function require(key){
 if(!cache[key]){
  let mod=cache[key]={exports:{}}
  if(!factories[key])throw Error('Missing '+key)
  factories[key](mod,mod.exports,require)
 }
 return cache[key].exports
}
async function run(){
 const resp=await fetch('/magica/master.bin')
 if(!resp.ok)throw Error('资源目录读取失败')
 const catalog=decode(await resp.arrayBuffer())
 const P=require('./profiles'),S=require('./session'),transport=require('./offline-transport')
 const session=await setupGame(P,S,catalog,function(runtime){window.mgQuestRuntime=runtime})
 window.CNOfflineHost={active:()=>true}
 transport.install(window,{session})
 if(!location.hash)location.hash='/MyPage'
 const entry=window.clientHTML
 window.clientHTML=null
 document.open()
 document.write(entry)
 document.close()
 window.mgMusic?.mount()
 setInterval(addRoutes,1000)
}
run().catch(e=>document.body.innerText='启动失败 · '+e.message+'\n'+String(e.stack).slice(0,320))
function addRoutes(){
 if(!document.body||document.getElementById('ios-probe-menu'))return
 const panel=document.createElement('div')
 panel.id='ios-probe-menu'
 panel.style.cssText='position:fixed;top:3px;left:50%;transform:translateX(-50%);z-index:2147483647;font:15px system-ui;display:flex;align-items:center;gap:4px;pointer-events:auto'
 const menu=document.createElement('button')
 menu.textContent='离线菜单'
 menu.style.cssText='border:1px solid #fff9;background:#352341df;color:white;border-radius:18px;padding:6px 14px;font:16px system-ui'
 const choices=document.createElement('div')
 choices.style.cssText='position:absolute;top:40px;left:50%;transform:translateX(-50%);display:none;box-sizing:border-box;width:min(360px,88vw);height:auto;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:min(48px,calc((100dvh - 86px)/7));gap:3px;padding:7px;border-radius:16px;background:#271934f7;box-shadow:0 4px 30px #0004;pointer-events:auto'
 if(!CSS.supports('height','100dvh'))choices.style.gridAutoRows='min(48px,calc((100vh - 86px)/7))'
 menu.setAttribute('aria-expanded','false')
 function close(){
  choices.style.display='none'
  menu.setAttribute('aria-expanded','false')
 }
 function bind(el,fn){
  let start=null
  el.addEventListener('touchstart',e=>{
   e.stopPropagation()
   start=e.touches.length===1?e.touches[0]:null
  },{passive:true})
  el.addEventListener('touchmove',e=>{
   e.stopPropagation()
   if(start&&(e.touches.length!==1||Math.hypot(e.touches[0].clientX-start.clientX,e.touches[0].clientY-start.clientY)>10))start=null
  },{passive:true})
  el.addEventListener('touchcancel',()=>{start=null})
  el.addEventListener('touchend',e=>{
   e.stopPropagation();e.preventDefault()
   const t=e.changedTouches[0],first=start;start=null
   if(first&&t&&t.identifier===first.identifier&&Math.hypot(t.clientX-first.clientX,t.clientY-first.clientY)<=10)fn()
  },{passive:false})
  el.addEventListener('click',e=>{e.stopPropagation();e.preventDefault();fn()})
 }
 bind(menu,()=>{
   const home=!!document.querySelector('#MyPage .live2dArea[data-outfit]')&&!document.querySelector('#magiaStory')
   choices.querySelectorAll('[data-home]').forEach(e=>e.style.display=home?'block':'none')
   if(choices.style.display!=='none')return close()
   choices.style.display='grid';menu.setAttribute('aria-expanded','true')
 })
 for(const [hash,title] of Object.entries({MyPage:'主页',MainQuest:'主线章节',StoryCollection:'剧情回放',GachaTop:'扭蛋',CharaListTop:'角色列表',Collection:'角色图鉴',Packs:'资源管理'})){
  const el=menu.cloneNode(false);el.textContent=title
  el.style.cssText='position:static;display:block;box-sizing:border-box;width:100%;min-width:0;min-height:0;height:100%;padding:0;margin:0;color:white;background:#ffffff09;border:0;border-radius:10px;font:clamp(14px,3.8vh,18px)/1.1 system-ui;pointer-events:auto;touch-action:manipulation'
  bind(el,()=>window.iosGame.flush().then(()=>location.replace(hash==='Packs'?'/magica/collection.html#packs':hash==='Collection'?'/magica/collection.html':'/magica/index.html?view='+Date.now()+'#/'+hash)).catch(()=>{}))
  choices.append(el)
 }
 for(const [title,action] of [['互动设置',window.openTalk],['切换服装',window.changeOutfit],['默认服装',window.resetOutfit]]){
  const el=choices.firstChild.cloneNode(false);el.textContent=title;el.dataset.home='1'
  bind(el,()=>{close();action()});choices.append(el)
 }
 for(const [title,action] of [['游戏原曲',()=>window.mgMusic.panel()],['看板角色',window.pickHome],['存档管理',window.manageSaves]]){
  const el=choices.firstChild.cloneNode(false);el.textContent=title
  el.style.color='#ffdeb8'
  bind(el,()=>{close();action()});choices.prepend(el)
 }
 const items=new Map([...choices.children].map(b=>[b.textContent,b]))
 for(const title of ['互动设置','资源管理','看板角色','游戏原曲','切换服装','默认服装','主页','主线章节','剧情回放','扭蛋','角色列表','角色图鉴','存档管理']){
  const b=items.get(title)
  if(title==='互动设置'||title==='资源管理'){b.style.background='#863960';b.style.fontWeight='600'}
  if(title==='存档管理')b.style.gridColumn='1 / -1'
  choices.append(b)
 }
 panel.append(menu,choices)
 document.body.append(panel)
}
