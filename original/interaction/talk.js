;(()=>{
const gallery=location.pathname.endsWith('/collection.html')
const key='mgTalk'+(gallery?'Gallery':'Home')
let pref={bg:0,scale:100,shift:0,mode:'off',sub:true,random:false,volume:80}
try{Object.assign(pref,JSON.parse(decodeURIComponent(document.cookie.split('; ').find(x=>x.startsWith(key+'='))?.slice(key.length+1)||'{}')))}catch{}
if(pref.mode==='file')pref.mode='off'
const tracks=new Map()
let curr='',keys=[],index=-1,last='',timer,audio,url,closePanel,ctx
function stop(){
 clearTimeout(timer)
 document.getElementById('mgCaption')?.remove()
 if(audio){audio.pause();audio=null}
 if(url){URL.revokeObjectURL(url);url=null}
 if(pref.mode==='read')window.speechSynthesis?.cancel()
}
function update(){
 const id=ctx.id()
 if(id===curr)return
 stop();curr=id;index=-1;last=''
 const normal='vo_char_'+id.slice(0,4)+'_00_',exact='vo_char_'+id.slice(0,4)+'_'+id.slice(4)+'_'
 const map=new Map()
 for(const p of new Set([normal,exact]))for(let i=1;i<100;i++){
  const k=p+String(i).padStart(2,'0')
  if(window.mgLines[k])map.set(i,k)
 }
 keys=[...map.values()].sort((a,b)=>((+a.slice(-2)+67)%100)-((+b.slice(-2)+67)%100))
}
function apply(){
 document.cookie=key+'='+encodeURIComponent(JSON.stringify(pref))+'; Max-Age=31536000; Path=/magica/; SameSite=Strict'
 let style=document.getElementById('mgScene')
 if(!style){style=document.createElement('style');style.id='mgScene';document.head.append(style)}
 style.textContent=pref.bg?(gallery?'body':'body:has(#MyPage)')+'{background:center / cover no-repeat url(/magica/talk/'+Number(pref.bg)+'.jpg) !important}':''
 ctx.layout()
}
function text(k){return window.mgLines[k][0].replace(/@/g,'\n').replace(/\[text\w+:(.*?)\]/g,'$1')}
function show(line){
 const el=document.createElement('div')
 el.id='mgCaption'
 el.style.cssText='position:absolute;box-sizing:border-box;z-index:20001;max-height:38%;overflow:auto;pointer-events:none;color:#562c49;background:#fffdf3f5;border:1px solid #d0a875;border-radius:15px;box-shadow:0 3px 16px #37153530;white-space:pre-wrap;text-align:left;'+(gallery?'left:4%;right:4%;bottom:108px;padding:8px 12px;font:14px/1.4 system-ui':'position:fixed;bottom:6%;left:10%;width:44%;padding:13px 22px;font:19px/1.45 system-ui')
 el.textContent=line;ctx.host().append(el)
 const duration=Math.max(5000,line.length*145)
 const excess=el.scrollHeight-el.clientHeight
 if(excess>0){
  const start=performance.now()+2000
  const tick=now=>{
   if(!el.isConnected)return
   el.scrollTop=Math.max(0,(now-start)/(duration-4000))*excess
   if(now<start+duration-4000)requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
 }
 timer=setTimeout(()=>el.remove(),duration)
}
function say(k){
 update();stop()
 if(!k&&keys.length){
  const step=pref.random&&keys.length>1?1+Math.floor(Math.random()*(keys.length-1)):1
  k=keys[(index+step)%keys.length]
 }
 const actor=ctx.actor()
 if(k){index=keys.indexOf(k);last=k}
 const line=window.mgLines[k]
 if(actor){
  const ref=actor.internalModel.settings.json.FileReferences
  const m=ref.Motions.Tap,f=ref.Expressions
  const pose=m.findIndex(x=>x.File.endsWith('motion_'+String(line?.[2]).padStart(3,'0')+'.motion3.json'))
  const face=f.findIndex(x=>x.File.endsWith('/'+line?.[1]))
  if(m.length)actor.motion('Tap',pose>=0?pose:Math.max(index,0)%m.length,3)
  if(f.length)actor.expression(face>=0?face:(index+1)%f.length)
 }
 if(!line){show('该模型暂无对应台词');return}
 const phrase=text(k)
 if(pref.sub)show(phrase)
 const error=()=>{if(last===k){stop();show('音频不可用 · '+phrase)}}
 if(pref.mode==='read'){
  if(!window.speechSynthesis)return error()
  const msg=new SpeechSynthesisUtterance(phrase)
  msg.lang='zh-CN';msg.volume=pref.volume/100
  msg.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))error()}
  window.speechSynthesis.speak(msg)
 }else if(pref.mode==='file'){
  if(!tracks.has(k)){if(!pref.sub)show(phrase);return}
  url=URL.createObjectURL(tracks.get(k));audio=new Audio(url);audio.volume=pref.volume/100
  const current=audio;audio.play().catch(()=>{if(audio===current)error()})
 }
}
function panel(){
 update();stop();closePanel?.()
 const shell=document.createElement('div');shell.id='mgPreferences'
 shell.style.cssText='display:block;position:fixed;inset:0;z-index:2147483647;pointer-events:auto;touch-action:pan-y'
 const root=shell.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 *{box-sizing:border-box;touch-action:manipulation}article{position:absolute;inset:0;display:grid;place-items:center;background:#24142987;font:15px system-ui;color:#55314d}
 section{background:#fffbf7;border-radius:20px;padding:14px 18px;width:min(720px,92vw);max-height:91vh;overflow:auto;box-shadow:0 6px 40px #28153040}
 header,nav,label{display:flex;align-items:center;gap:9px}header{margin-bottom:9px}header b{font-size:18px;margin-right:auto}
 button,select{font:inherit;border-radius:14px;background:white;border:1px solid #e8cad5;color:inherit;padding:7px 12px}
 #done,#again{background:#a83b69;color:white}main{display:grid;grid-template-columns:1fr 1.25fr;gap:16px}
 label{margin:8px 0;justify-content:space-between}input,select{accent-color:#ae4770;max-width:68%}
 #scenes{display:flex;overflow:auto;gap:6px;touch-action:pan-x;padding:5px 0}
 #scenes button{min-width:80px;height:46px;background-size:cover;background-position:center;border-radius:9px}
 #scenes .chosen{border:3px solid #be467b}
 #lines{max-height:45vh;overflow:auto;touch-action:pan-y;margin-top:8px}
 #lines button{display:block;text-align:left;width:100%;margin:0 0 6px;white-space:pre-line;font-size:14px}
 small{font-size:12px;color:#97637a}#hint{display:block;margin-top:5px}nav{flex-wrap:wrap}
 </style><article><section><header><b>互动设置</b><button id="reset">恢复默认</button><button id="done">完成</button></header>
 <main><div>背景 · 左右滑动<div id="scenes"></div>
 <label>大小<input type=range id=scale min=65 max=135 step=5></label>
 <label>左右位置<input type=range id=shift min=-25 max=25></label>
 <nav><label><input type=checkbox id=sub>字幕</label><label><input type=checkbox id=random>随机台词</label></nav>
 <label>声音<select id=mode><option value=off>关闭</option><option value=read>系统朗读（中文）</option><option value=file>本地音频</option></select></label>
 <label>朗读音量<input type=range min=0 max=100 id=volume></label>
 <button id=load>选择音频</button><input type=file multiple accept="audio/*" hidden id=files>
 <small id=hint></small></div><div><nav><b id=total></b><button id=again>重播</button><button id=next>下一句</button></nav><div id=lines></div></div></main></section></article>`
 document.body.append(shell)
 const get=id=>root.getElementById(id)
 if(!window.speechSynthesis){get('mode').options[1].disabled=true;get('mode').options[1].textContent='系统朗读不可用'}
 closePanel=()=>{shell.remove();closePanel=null}
 for(const ev of ['touchstart','touchend','click','pointerdown','pointerup'])shell.addEventListener(ev,e=>e.stopPropagation())
 get('done').onclick=closePanel
 get('reset').onclick=()=>{Object.assign(pref,{bg:0,scale:100,shift:0,mode:'off',sub:true,random:false,volume:80});apply();panel()}
 for(const prop of Object.keys(pref)){
  const el=get(prop);if(!el)continue
  if(el.type==='checkbox')el.checked=pref[prop];else el.value=pref[prop]
  el.oninput=()=>{pref[prop]=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value;apply()}
 }
 for(const id of [0,11011,11012,11013,11021,11022,11023,11041,11042,11043,11051,11052,11053,11061,11062,11063,11071,11072,11073]){
  const b=document.createElement('button')
  if(id)b.style.backgroundImage='url(/magica/talk/'+id+'.jpg)';else b.textContent='默认'
  if(pref.bg===id)b.className='chosen'
  b.onclick=()=>{pref.bg=id;root.querySelector('.chosen')?.classList.remove('chosen');b.className='chosen';apply()}
  get('scenes').append(b)
 }
 get('hint').textContent='仅本页有效，按编号匹配，例如 '+(keys[0]||'vo_char_2004_00_33')+'.m4a'
 get('load').onclick=()=>get('files').click()
 get('files').onchange=e=>{
  for(const file of e.target.files){
   const id=file.name.replace(/(?:_hca)?\.(mp3|wav|m4a|aac)$/i,'')
   if(Object.hasOwn(window.mgLines,id))tracks.set(id,file)
  }
  if(tracks.size){pref.mode='file';apply()}
  panel();document.getElementById('mgPreferences').shadowRoot.getElementById('hint').textContent='本页已匹配 '+tracks.size+' 条音频'
 }
 get('total').textContent=keys.length+' 条台词'
 get('again').onclick=()=>{closePanel();say(last||keys[0])}
 get('next').onclick=()=>{closePanel();say()}
 for(const k of keys){
  const b=document.createElement('button'),s=document.createElement('small')
  s.textContent=(tracks.has(k)?'♫ ':'')+k.slice(8)+(last===k?' · 上次播放':'')
  b.append(s,document.createElement('br'),text(k));get('lines').append(b)
  b.onclick=()=>{closePanel();say(k)}
 }
}
window.mgTalk={pref,stop,say,panel,attach(c){ctx=c;update();apply()}}
})()
