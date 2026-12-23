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
 #magiaStory footer{position:absolute;inset:auto 0 0;background:linear-gradient(transparent,rgba(19,10,34,.96) 26%);padding:32px 7% max(10px,env(safe-area-inset-bottom))}
 #magiaStory button{background:#291b3ae6;border:1px solid #fff9;border-radius:32px;padding:8px 20px}
 #magiaStory header{position:absolute;left:6%;right:6%;top:5%;display:flex;gap:12px;align-items:center}
 #magiaStory .title{margin-right:auto;text-shadow:0 2px 6px #000}
 #magiaStory strong{color:#ffe3b0;font-weight:600}
 #magiaStory p{white-space:pre-wrap;line-height:1.45;min-height:34px;max-height:31vh;overflow:auto;margin:4px 0;font-size:clamp(17px,4.5vh,22px);touch-action:pan-y}
 #magiaStory nav{display:flex;align-items:center;gap:18px;justify-content:flex-end}
 #magiaStory img{position:absolute;bottom:0;height:90%;max-width:65%;object-fit:contain;transform:translateX(-50%);pointer-events:none}
 #magiaStory .curtain{position:absolute;inset:0;z-index:1;opacity:0;pointer-events:none}
 #magiaStory .stage{position:absolute;inset:0;overflow:hidden;pointer-events:none}
 #magiaStory .stage canvas{position:absolute;inset:0;pointer-events:none}
 #magiaStory .stage img{bottom:auto;height:auto;max-width:none;transform:translate(-50%,-50%)}
 #magiaStory footer{z-index:2}
 #magiaStory header,#magiaStory aside{z-index:3}
 #magiaStory>img{z-index:1}
 #magiaStory .title{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 #magiaStory header button{white-space:nowrap;padding:6px 12px}
 @media(max-width:740px){#magiaStory header{gap:5px}#magiaStory header button{font-size:15px;padding:5px 8px}}
 #magiaStory aside{position:absolute;inset:18% 14% 8%;overflow:auto;background:#21132fef;border:1px solid #f6c9df88;border-radius:22px;padding:18px 28px;white-space:pre-wrap;touch-action:pan-y}
 #magiaStory aside button{display:block;margin:12px auto;width:94%}
 #magiaStory.clearView header,#magiaStory.clearView footer{display:none!important}
 #magiaStory nav button{font-size:16px;padding:5px 15px}
 #magiaStory [hidden]{display:none!important}
 </style><img hidden><div class="stage"></div><div class="curtain"></div><footer><strong></strong><p>正在读取剧情…</p><nav><button class="prev">上一句</button><span></span><button class="next">下一句</button></nav></footer>
 <header><div class="title"></div><button class="hideUI">隐藏</button><button class="pics">插图包</button><input hidden type="file" accept=".zip,application/zip" class="zip"><button class="log">回顾</button><button class="auto">自动</button><button class="exit">跳过剧情</button></header><aside hidden></aside>`
 document.body.append(panel)
 window.homeVoiceStop?.()
 const q=s=>panel.querySelector(s),overlay=q('aside'),art=q('img')
 const stage=makeAdvStage(panel,art)
 let groups,g='group_1',i=0,auto=false,timer,closed=false,mode='load'
 const path=[],answers=[]
 const clean=t=>String(t||'').replace(/\[text\w+:(.*?)\]/g,'$1').replace(/\[[a-zA-Z]+:[^\]]*\]/g,'').replace(/\|/g,'').replace(/@|<br\s*\/?>/gi,'\n').replace(/\[userName\]/g,()=>info.userName||'')
 const current=()=>groups?.[g]?.[i]
 function finish(skip){
  if(closed)return
  closed=true;window.mgVoice?.stop();clearTimeout(timer);stage.destroy();panel.remove()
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
  stage.back(bg,line[7])
  let j=i
  while(j>0&&!groups[g][j]?.[6])j--
  stage.draw(groups[g][j]?.[6]||[[],[]],pos)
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
  if(panel.classList.contains('clearView')){panel.classList.remove('clearView');return}
  if(b===q('.hideUI')&&mode==='line'){halt();panel.classList.add('clearView');return}
  if(b===q('.exit'))return finish(true)
  if(mode==='load'||mode==='error')return
  if(b===q('.pics')){
   halt();q('.zip').click();return
  }
  if(e.target===q('.zip'))return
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
