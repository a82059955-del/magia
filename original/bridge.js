window.calls=[]
function gameCommand(c){
  if(typeof c==='string'&&/^game:10[0-4](?:,|$)/.test(c))window.mgMusic?.command(c)
  calls.push(String(c).slice(0,130))
  if(typeof c!=='string')return
  if(c==='game:121'||c==='game:312')return window.homeVoiceStop?.()
  if(c.startsWith('game:120,'))return window.homeVoice?.(c.slice(9),'direct')
  if(c.startsWith('game:311,')||c.startsWith('game:481,')){
    let data
    try{data=JSON.parse(c.slice(9))}catch{return}
    if(!data||typeof data!=='object')return
    if(c.startsWith('game:311,'))return window.homeCharacter?.(data)
    return window.homeVoice?.(data.voice,'touch',data.id)
  }
  if(c.startsWith('game:221,')){
    const data=JSON.parse(c.slice(9))
    if(/^section_(event_)?[0-9]+$/.test(data.category))return setTimeout(()=>window.nativeCallback({}),0)
  }
  if(c.startsWith('game:261,')||c.startsWith('game:262,')||c.startsWith('game:263,'))return showStory(JSON.parse(c.slice(9)))
  if(c==='game:520,configCallback')return setTimeout(()=>window.configCallback({ap:0}),0)
  if(c==='game:70,nativeCallback')setTimeout(()=>nativeCallback(''),10)
  if(c.startsWith('game:60,')){
    const images=JSON.parse(c.slice(8))
    const apply=()=>document.querySelectorAll('img[data-nativeimgkey]').forEach(img=>{
      const file=images[img.dataset.nativeimgkey] || img.dataset.src
      if(!file || !/^resource\/image_native\/[a-zA-Z0-9_./-]+$/.test(file) || file.includes('..'))return
      const url='/magica/'+file
      if(img.getAttribute('src')!==url)img.src=url
    })
    apply()
    requestAnimationFrame(apply)
  }
  if(c.startsWith('game:410,')){
    const {filedir,filename}=JSON.parse(c.slice(9))
    if(filename.endsWith('.ExportJson'))document.body.style.background='center/cover no-repeat url(/magica/resource/image_native/bg/web/web_0002.jpg)'
    if(/\.(png|jpg)$/.test(filename)){
      const url=new URL('/magica/'+filedir+filename,location.origin)
      document.body.style.background='center/cover no-repeat url("'+url.href+'")'
    }
  }
}
window.webkit={messageHandlers:{gameCommand:{postMessage:gameCommand}}}

const advLoad=window.fetch.bind(window)
let advIndex,advAliases
async function scenario(id){
 async function read(path){
  const r=await advLoad('/magica/adv/'+path+'.json')
  if(!r.ok)throw Error('剧情资源读取失败')
  return r.json()
 }
 if(!advIndex){
  advIndex=await read('index')
  advAliases=new Map()
  for(const key of Object.keys(advIndex)){
   const short=key.split('_')[0]
   advAliases.set(short,advAliases.has(short)?null:key)
  }
 }
 const key=Object.hasOwn(advIndex,id)?id:advAliases.get(id)
 if(!key)throw Error('未找到对应剧情')
 return (await read(advIndex[key]))[key]
}
async function showStory(info){
 if(document.getElementById('magiaStory'))return
 const id=String(info?.storyId||'')
 const panel=document.createElement('section')
 panel.id='magiaStory'
 panel.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:2147483647;background:#191327 center/cover no-repeat;color:#fff;pointer-events:auto;touch-action:manipulation;font-family:system-ui'
 panel.innerHTML=`<style>
 #magiaStory *{position:static;color:white;font:19px system-ui;box-sizing:border-box;pointer-events:auto;touch-action:manipulation;width:auto;height:auto;line-height:1.4}
 #magiaStory footer{position:absolute;inset:auto 0 0;background:linear-gradient(transparent,rgba(19,10,34,.96) 26%);padding:57px 8% 20px}
 #magiaStory button{background:#291b3ae6;border:1px solid #fff9;border-radius:32px;padding:8px 20px}
 #magiaStory header{position:absolute;left:6%;right:6%;top:5%;display:flex;gap:12px;align-items:center}
 #magiaStory .title{margin-right:auto;text-shadow:0 2px 6px #000}
 #magiaStory strong{color:#ffe3b0;font-weight:600}
 #magiaStory p{white-space:pre-wrap;line-height:1.45;min-height:95px;max-height:36vh;overflow:auto;margin:8px 0;font-size:22px;touch-action:pan-y}
 #magiaStory nav{display:flex;align-items:center;gap:18px;justify-content:flex-end}
 #magiaStory img{position:absolute;bottom:0;height:90%;max-width:65%;object-fit:contain;transform:translateX(-50%);pointer-events:none}
 #magiaStory aside{position:absolute;inset:18% 14% 8%;overflow:auto;background:#21132fef;border:1px solid #f6c9df88;border-radius:22px;padding:18px 28px;white-space:pre-wrap;touch-action:pan-y}
 #magiaStory aside button{display:block;margin:12px auto;width:94%}
 #magiaStory [hidden]{display:none!important}
 </style><img hidden><footer><strong></strong><p>正在读取剧情…</p><nav><button class="prev">上一句</button><span></span><button class="next">下一句</button></nav></footer>
 <header><div class="title"></div><button class="log">回顾</button><button class="auto">自动</button><button class="exit">跳过剧情</button></header><aside hidden></aside>`
 document.body.append(panel)
 window.homeVoiceStop?.()
 const q=s=>panel.querySelector(s),overlay=q('aside'),art=q('img')
 let groups,g='group_1',i=0,auto=false,timer,closed=false,mode='load'
 const path=[],answers=[]
 const clean=t=>String(t||'').replace(/\[text\w+:(.*?)\]/g,'$1').replace(/\[[a-zA-Z]+:[^\]]*\]/g,'').replace(/\|/g,'').replace(/@|<br\s*\/?>/gi,'\n').replace(/\[userName\]/g,()=>info.userName||'')
 const current=()=>groups?.[g]?.[i]
 function finish(skip){
  if(closed)return
  closed=true;window.mgVoice?.stop();clearTimeout(timer);panel.remove()
  const result={isSkipped:skip}
  if(!skip&&answers.length)result.alternativeIdList=answers
  window.nativeCallback(result)
 }
 function halt(){clearTimeout(timer);auto=false;q('.auto').textContent='自动'}
 function schedule(){
  clearTimeout(timer)
  if(auto&&mode==='line')timer=setTimeout(()=>advance(),Math.max(2200,950+q('p').textContent.length*115))
 }
 function failed(msg){
  halt();mode='error';overlay.hidden=true;q('footer').hidden=false
  q('p').textContent=msg+' · '+id;q('.exit').hidden=false;q('.exit').textContent='返回'
  for(const el of panel.querySelectorAll('nav,.auto,.log'))el.hidden=true
 }
 function draw(){
  clearTimeout(timer)
  let hops=0
  while(current()?.jump){
   if(++hops>40)return failed('剧情跳转异常')
   g=current().jump;i=0
  }
  if(!groups[g])return failed('缺少分支')
  const line=current()
  if(!line)return finish(false)
  overlay.hidden=true
  if(line.options){
   window.mgVoice?.stop();halt();mode='choose';overlay.replaceChildren();overlay.hidden=false
   if(!line.options.length)return failed('缺少选项')
   line.options.forEach(([label],j)=>{
    const b=document.createElement('button');b.dataset.n=j;b.textContent=clean(label);overlay.append(b)
   });return
  }
  mode='line'
  const [name,t,bg,model,pos,voice]=line
  panel.dataset.voice=[].concat(voice||[]).join(',')
  window.mgVoice?.play(voice)
  const card=window.roster?.[String(model).slice(0,4)]?.card
  art.hidden=!card
  if(card){
   art.onerror=()=>art.hidden=true
   art.style.left=([28,50,72][pos]||50)+'%'
   art.src='/magica/resource/image_native/card/image/card_'+card+'_m.png'
  }
  panel.style.backgroundImage=/^bg_adv_\w+\.jpg$/.test(bg)?'url("/magica/resource/image_native/bg/story/'+bg+'")':bg==='black'?'none':'radial-gradient(ellipse at 50% 30%,#76587c,#21152e)'
  q('strong').textContent=clean(name);q('p').textContent=clean(t);q('p').scrollTop=0
  q('span').textContent=(i+1)+' / '+groups[g].length
  q('.prev').style.visibility=path.length?'visible':'hidden'
  q('.next').textContent=i+1===groups[g].length?'结束剧情':'下一句'
  schedule()
 }
 function advance(){
  if(mode!=='line')return
  path.push([g,i,answers.length]);i++;draw()
 }
 function click(e){
  e.stopPropagation()
  const b=e.target.closest('button')
  if(b===q('.exit'))return finish(true)
  if(mode==='load'||mode==='error')return
  if(mode==='choose'){
   if(!b?.hasAttribute('data-n'))return
   const [,next,answer]=current().options[Number(b.dataset.n)]
   path.push([g,i,answers.length])
   if(answer!=null)answers.push(answer)
   g=next;i=0;return draw()
  }
  if(mode==='log'){
   if(b===q('.log')){q('.log').textContent='回顾';draw()}
   return
  }
  if(b===q('.log')){
   window.mgVoice?.stop();halt();mode='log';q('.log').textContent='关闭回顾'
   overlay.textContent=[...path,[g,i]].map(([k,j])=>groups[k][j]).filter(Array.isArray).map(l=>[clean(l[0]),clean(l[1])].filter(Boolean).join('　')).join('\n\n')
   overlay.hidden=false;overlay.scrollTop=overlay.scrollHeight;return
  }
  if(b===q('.auto')){
   auto=!auto;q('.auto').textContent=auto?'暂停':'自动';schedule();return
  }
  if(b===q('.prev')){
   halt()
   if(path.length){let count;[g,i,count]=path.pop();answers.length=count;draw()}
   return
  }
  if(!b||b===q('.next'))advance()
 }
 for(const e of ['touchstart','touchend','touchmove'])panel.addEventListener(e,x=>x.stopPropagation(),{passive:true})
 panel.addEventListener('click',click)
 q('.exit').hidden=info.canSkip===false
 q('.auto').hidden=info.canAuto===false
 q('.log').hidden=info.canOpenLog===false
 q('.title').textContent=id==='103401-1_iTr7I'?'魔法少女的历史 · 序章':'剧情 '+id.split('_')[0]
 try{groups=await scenario(id)}
 catch(e){
  if(id==='103401-1_iTr7I')groups={group_1:window.magiaIntro}
  else if(!closed)return failed(e.message)
 }
 if(!closed)draw()
}

