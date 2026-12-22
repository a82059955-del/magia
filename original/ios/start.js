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
 const data=new Map()
 const store=P.createStore({get:k=>data.get(k)??null,set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
 store.save('progress',P.createInitial(catalog,'progress',Date.now()),0)
 store.select('progress')
 const session=S.create({store,catalogs:{progress:catalog},now:()=>Date.now()})
 window.CNOfflineHost={active:()=>true}
 transport.install(window,{session})
 if(!location.hash)location.hash='/MyPage'
 const entry=window.clientHTML
 window.clientHTML=null
 document.open()
 document.write(entry)
 document.close()
 setInterval(addRoutes,1000)
}
run().catch(e=>document.body.innerText='启动失败 · '+e.message+'\n'+String(e.stack).slice(0,320))
function addRoutes(){
 if(!document.body||document.getElementById('ios-probe-menu'))return
 const panel=document.createElement('div')
 panel.id='ios-probe-menu'
 panel.style.cssText='position:fixed;top:3px;left:44%;z-index:2147483647;font:15px system-ui;display:flex;align-items:center;gap:4px;pointer-events:auto'
 const menu=document.createElement('button')
 menu.textContent='页面测试'
 menu.style.cssText='border:1px solid #fff9;background:#352341df;color:white;border-radius:18px;padding:6px 14px;font:16px system-ui'
 const choices=document.createElement('div')
 choices.style.cssText='position:absolute;top:40px;left:-36px;display:none;width:170px;max-height:78vh;overflow:auto;padding:8px;border-radius:16px;background:#271934f7;box-shadow:0 4px 30px #0004'
 function bind(el,fn){
  for(const type of ['touchstart','touchend','click'])el.addEventListener(type,e=>{
   e.stopPropagation()
   if(type!=='touchstart'){e.preventDefault();fn()}
  },{passive:false})
 }
 bind(menu,()=>{
   const home=!!document.querySelector('#MyPage .live2dArea[data-outfit]')&&!document.querySelector('#magiaStory')
   choices.querySelectorAll('[data-home]').forEach(e=>e.style.display=home?'block':'none')
   choices.style.display=choices.style.display==='none'?'block':'none'
 })
 for(const [hash,title] of Object.entries({MyPage:'主页',MainQuest:'主线章节',GachaTop:'扭蛋',CharaListTop:'角色列表'})){
  const el=menu.cloneNode(false);el.textContent=title
  el.style.cssText='display:block;width:100%;padding:12px 0;color:white;background:transparent;border:0;font:18px system-ui'
  bind(el,()=>location.replace('/magica/index.html?view='+Date.now()+'#/'+hash))
  choices.append(el)
 }
 for(const [title,action] of [['切换服装',window.changeOutfit],['默认服装',window.resetOutfit]]){
  const el=choices.firstChild.cloneNode(false);el.textContent=title;el.dataset.home='1'
  bind(el,()=>{choices.style.display='none';action()});choices.append(el)
 }
 panel.append(menu,choices)
 document.body.append(panel)
}
