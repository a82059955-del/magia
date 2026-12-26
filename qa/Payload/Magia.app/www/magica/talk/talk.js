;(()=>{
const gallery=location.pathname.endsWith('/collection.html')
const key='mgTalk'+(gallery?'Gallery':'Home')
let pref={bg:0,scale:100,shift:0,sub:true,random:false}
try{Object.assign(pref,JSON.parse(decodeURIComponent(document.cookie.split('; ').find(x=>x.startsWith(key+'='))?.slice(key.length+1)||'{}')))}catch{}
delete pref.mode
delete pref.volume
let cue=null
let curr='',keys=[],index=-1,last='',timer,closePanel,ctx
function stop(){
 window.mgVoice?.stop('talk')
 cue=null
 clearTimeout(timer)
 document.getElementById('mgCaption')?.remove()
}
function update(){
 const id=ctx.id()
 if(id===curr)return
 stop();curr=id;index=-1;last=''
 const bank=window.mgVoiceIndex.banks[id]??id.slice(4)
 const normal='vo_char_'+id.slice(0,4)+'_00_',exact='vo_char_'+id.slice(0,4)+'_'+bank+'_'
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
function fromGame(voice,source){
 if(!ctx||gallery||closePanel)return false
 update()
 const k=keys.find(id=>id.endsWith('_'+voice.slice(-2)))
 if(!k)return false
 say(k)
 if(cue){cue.requested=voice;cue.source=source}
 return !!cue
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
  const m=ref.Motions?.Tap||[],f=ref.Expressions||[]
  const pose=m.findIndex(x=>x.File.endsWith('motion_'+String(line?.[2]).padStart(3,'0')+'.motion3.json'))
  const face=f.findIndex(x=>x.File.endsWith('/'+line?.[1]))
  if(pose>=0)actor.motion('Tap',pose,3)
  if(face>=0)actor.expression(face)
 }
 if(!line){show('该模型暂无对应台词');return}
 const resource=window.mgVoiceIndex.cues[k]
 cue={model:curr,voice:k,pack:resource?window.mgVoiceIndex.packs[resource[0]-1]:null,path:resource?.[1]??null,face:line[1],motion:line[2]}
 const phrase=text(k)
 if(['（空）','未定'].includes(phrase)){cue=null;return}
 window.mgVoice?.play(k,'talk')
 if(pref.sub)show(phrase)
}
function panel(){
 update();stop();closePanel?.()
 const shell=document.createElement('div');shell.id='mgPreferences'
 shell.style.cssText='display:block;position:fixed;inset:0;z-index:2147483647;pointer-events:auto;touch-action:pan-y'
 const root=shell.attachShadow({mode:'open'})
 root.innerHTML=`<style>
 *{box-sizing:border-box;touch-action:manipulation;min-width:0}
 article{position:absolute;inset:0;display:grid;place-items:center;background:#24142987;font:15px system-ui;color:#55314d}
 section{display:flex;flex-direction:column;gap:10px;background:#fffbf7;border-radius:20px;padding:14px 18px;width:min(800px,91vw);height:min(450px,92vh);overflow:hidden;box-shadow:0 6px 40px #28153040}
 header,nav,label{display:flex;align-items:center;gap:8px}header b{font-size:18px;margin-right:auto}
 button{font:inherit;border-radius:13px;background:white;border:1px solid #e8cad5;color:inherit;padding:7px 12px;white-space:nowrap}
 button:active{background:#fce2ea}button:disabled{opacity:.45}
 #done,#again{background:#a83b69;color:white}
 main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.17fr);gap:16px;min-height:0;flex:1}
 main>div{min-height:0;display:flex;flex-direction:column;gap:6px}
 .adjust{display:grid;grid-template-columns:4.1em minmax(0,1fr) 3em;align-items:center;min-height:32px}
 input{accent-color:#ae4770;margin:0}input[type=range]{width:100%;min-width:0;height:32px;touch-action:none}
 input[type=checkbox]{width:17px;height:17px}output{text-align:right;font-variant-numeric:tabular-nums}
 #scenes{display:flex;overflow:auto;gap:6px;touch-action:pan-x;padding:4px 0;flex:none}
 #scenes button{flex:0 0 76px;height:45px;background-size:cover;background-position:center;border-radius:9px}
 #scenes .chosen{border:3px solid #be467b}
 .settings{overflow:auto;touch-action:pan-y}
 #lines{min-height:0;flex:1;overflow:auto;touch-action:pan-y;overscroll-behavior:contain}
 #lines button{display:block;text-align:left;width:100%;margin:0 0 5px;white-space:pre-line;font-size:14px;line-height:1.4;overflow-wrap:anywhere;touch-action:pan-y}
 #lines .last{background:#fff0f4;border-color:#cf7094}
 small{font-size:12px;color:#86536b}#hint{display:block;line-height:1.5;white-space:pre-line;overflow-wrap:anywhere;border-top:1px solid #efdce4;padding-top:6px}
 #total{margin-right:auto}.turn{justify-content:space-between}.turn button{flex:1}
 @media(max-height:390px),(max-width:680px){
 article{font-size:13px}section{height:94vh;padding:9px 12px;gap:6px}
 main{gap:10px}main>div{gap:3px}button{padding:5px 8px}#scenes button{flex-basis:62px;height:34px}
 #hint{padding-top:3px;line-height:1.25}.adjust{min-height:26px}input[type=range]{height:26px}
 }
 </style><article><section><header><b>互动设置</b><button id="reset">恢复默认</button><button id="done">完成</button></header>
 <main><div class="settings">背景 · 左右滑动<div id="scenes"></div>
 <label class="adjust">大小<input type=range id=scale min=65 max=135 step=5><output id=scaleVal></output></label>
 <label class="adjust">左右位置<input type=range id=shift min=-25 max=25 step=1><output id=shiftVal></output></label>
 <nav><label><input type=checkbox id=sub>字幕</label><label><input type=checkbox id=random>随机台词</label></nav>
 </div><div><nav><b id=total></b><button id=again>回看</button><button id=next>下一句</button></nav><div id=lines></div>
 <nav class="turn"><button id=up>上一页</button><button id=down>下一页</button></nav></div></main>
 <small id=hint role=status></small></section></article>`
 document.body.append(shell)
 const get=id=>root.getElementById(id)
 closePanel=()=>{shell.remove();closePanel=null}
 for(const ev of ['touchstart','touchend','touchmove','click','pointerdown','pointerup'])shell.addEventListener(ev,e=>e.stopPropagation())
 get('done').onclick=closePanel
 get('reset').onclick=()=>{Object.assign(pref,{bg:0,scale:100,shift:0,sub:true,random:false});apply();panel()}
 for(const prop of Object.keys(pref)){
  const el=get(prop);if(!el)continue
  if(el.type==='checkbox')el.checked=pref[prop];else el.value=pref[prop]
  const sync=()=>{if(el.type==='range')get(prop+'Val').textContent=(prop==='shift'&&+el.value>0?'+':'')+el.value+'%'}
  sync()
  el.oninput=()=>{sync();pref[prop]=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value;apply()}
 }
 for(const id of [0,11011,11012,11013,11021,11022,11023,11041,11042,11043,11051,11052,11053,11061,11062,11063,11071,11072,11073]){
  const b=document.createElement('button')
  if(id)b.style.backgroundImage='url(/magica/talk/'+id+'.jpg)';else b.textContent='默认'
  if(pref.bg===id)b.className='chosen'
  b.onclick=()=>{pref.bg=id;root.querySelector('.chosen')?.classList.remove('chosen');b.className='chosen';apply()}
  get('scenes').append(b)
 }
 const linked=keys.filter(k=>window.mgVoiceIndex.cues[k]).length
 const hint=get('hint')
 const report=(window.webkit?.messageHandlers?.magiaVoice?'原生语音已连接 · ':'原生语音未连接 · ')+(window.mgVoice?.lastStatus?.()||'点击台词查看结果')
 const updateHint=packs=>{hint.textContent='台词索引 '+linked+' / '+keys.length+' · '+packs+'\n'+report}
 updateHint('检查语音包')
 Promise.all(['12','13'].map(async key=>{
  try{
   const s=await window.webkit.messageHandlers.magiaPacks.postMessage({op:'status',key})
   return (key==='12'?'①':'②')+(s.ready?'已安装':s.active?'下载中':s.paused?'已暂停':'未安装')
  }catch{return '无法查询'}
 })).then(info=>{if(hint.isConnected)updateHint(info.join(' '))})
 get('total').textContent=keys.length+' 条台词'
 get('again').onclick=()=>{closePanel();say(last||keys[0])}
 get('next').onclick=()=>{closePanel();say()}
 for(const k of keys){
  const b=document.createElement('button'),s=document.createElement('small')
  s.textContent=(window.mgVoiceIndex.cues[k]?'':'缺少资源 · ')+k.slice(8)+(last===k?' · 上次查看':'')
  if(last===k)b.className='last'
  b.append(s,document.createElement('br'),text(k));get('lines').append(b)
  b.onclick=()=>{closePanel();say(k)}
 }
 const list=get('lines')
 function arrows(){
  get('up').disabled=list.scrollTop<=1
  get('down').disabled=list.scrollTop+list.clientHeight>=list.scrollHeight-1
 }
 function page(dir){list.scrollTop+=dir*Math.max(30,list.clientHeight-26);arrows()}
 get('up').onclick=()=>page(-1);get('down').onclick=()=>page(1)
 list.onscroll=arrows
 const marked=list.querySelector('.last')
 if(marked)list.scrollTop=marked.getBoundingClientRect().top-list.getBoundingClientRect().top
 if(!keys.length){list.textContent='当前服装没有可用台词';get('again').disabled=get('next').disabled=true}
 arrows()
}
window.mgTalk={get currentCue(){return cue&&{...cue}},pref,stop,say,fromGame,panel,attach(c){ctx=c;update();apply()}}
})()
