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
  if(c.startsWith('game:261,'))return showStory(JSON.parse(c.slice(9)))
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

function showStory(info){
  if(document.getElementById('magiaStory'))return
  const lines=info.storyId==='103401-1_iTr7I'?window.magiaIntro:null
  const panel=document.createElement('section')
  panel.id='magiaStory'
  panel.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#191327 center/cover no-repeat;color:#fff;pointer-events:auto;touch-action:manipulation;font-family:system-ui'
  panel.innerHTML=`<style>
  #magiaStory *{position:static;color:white;font:20px system-ui;box-sizing:border-box}
  #magiaStory footer{position:absolute;bottom:0;left:0;right:0;background:linear-gradient(transparent,rgba(10,8,28,.92) 35%);padding:70px 9% 24px}
  #magiaStory button{background:#241836dd;border:1px solid #eee9;border-radius:32px;padding:9px 23px;pointer-events:auto}
  #magiaStory .exit{position:absolute;right:5%;top:6%}
  #magiaStory .title{position:absolute;left:5%;top:7%;font-size:18px;text-shadow:0 2px 6px black}
  #magiaStory strong{color:#ffd7a4;font-weight:600}
  #magiaStory p{white-space:pre-wrap;line-height:1.5;min-height:95px;margin:10px 0;font-size:23px}
  #magiaStory nav{display:flex;align-items:center;gap:18px;justify-content:flex-end}
  </style><div class="title"></div><button class="exit">跳过剧情</button><footer><strong></strong><p></p><nav><button class="prev">上一句</button><span></span><button class="next">下一句</button></nav></footer>`
  document.body.append(panel)
  const q=s=>panel.querySelector(s)
  let i=0,closed=false
  function draw(){
    if(!lines?.length){
      q('p').textContent='当前测试包未收录这段剧情。'
      q('.exit').textContent='返回'
      q('nav').style.display='none'
      return
    }
    const [who,text,bg]=lines[i]
    panel.style.backgroundImage=bg.endsWith('.jpg')?'url("/magica/resource/image_native/bg/story/'+bg+'")':'none'
    q('.title').textContent='魔法少女的历史 · 序章'
    q('strong').textContent=who
    q('p').textContent=text.split('|').join('').replace(/@/g,'\n').replace(/\[text\w+:(.*?)\]/g,'$1')
    q('span').textContent=(i+1)+' / '+lines.length
    q('.next').textContent=i+1===lines.length?'返回主页':'下一句'
    q('.prev').style.visibility=i?'visible':'hidden'
  }
  function finish(skip){
    if(closed)return
    closed=true
    panel.remove()
    window.nativeCallback({isSkipped:skip})
  }
  for(const kind of ['touchstart','touchend','click'])panel.addEventListener(kind,ev=>{
    ev.stopPropagation()
    if(kind==='touchstart')return
    ev.preventDefault()
    if(ev.target.closest('.exit')||!lines?.length)return finish(true)
    if(ev.target.closest('.prev'))i=Math.max(0,i-1)
    else if(++i===lines.length)return finish(false)
    draw()
  },{passive:false})
  draw()
}
