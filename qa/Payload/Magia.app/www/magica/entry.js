window.calls=[]
;(function(){
 const pref=key=>document.cookie.split('; ').find(s=>s.startsWith(key+'='))?.slice(key.length+1)
 function volume(key){
  const n=parseFloat(pref('mgSetting_'+key))
  return Number.isFinite(n)?Math.max(0,Math.min(1,n)):0.5
 }
 window.homeMenuCommand=function(c){
  if(c.startsWith('game:62,')&&(document.querySelector('#ConfigTop')||document.querySelector('#myProfile'))){
   const value=c.slice(8)
   if(!value)return true
   const failure=()=>setTimeout(()=>window.iosGame.notice('无法访问剪贴板，请手动复制玩家 ID'),150)
   if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).catch(failure)
   else failure()
   return true
  }
  const set=/^game:(104|114|124),([\d.]+)$/.exec(c)
  if(set){
   const n=Number(set[2])
   if(!(n>=0&&n<=1))return true
   if(set[1]==='104')window.mgMusic.setVolume(n*100,true)
   else document.cookie='mgSetting_'+(set[1]==='114'?'se':'vo')+'='+n+'; Path=/magica/; Max-Age=31536000; SameSite=Strict'
   return true
  }
  if(!c.endsWith(',configCallback')||!location.hash.startsWith('#/ConfigTop'))return false
  const value={
   105:{bgm:(window.mgMusic?.inspect().volume??40)/100},115:{se:volume('se')},125:{vo:volume('vo')},
   22:window.mg99.prefs(),222:{deleteVoice:0,deleteMovie:0},500:{pnote:0},520:{ap:0}
  }[c.split(',')[0].slice(5)]
  if(!value)return false
  setTimeout(()=>{if(document.querySelector('#ConfigTop'))window.configCallback(value)},0)
  return true
 }
 window.styleHomeTools=function(panel,menu,choices,close){
  menu.textContent='离线工具'
  panel.style.cssText='position:fixed;left:max(6px,env(safe-area-inset-left));bottom:max(6px,env(safe-area-inset-bottom));z-index:2147483647;display:flex;width:auto;height:auto;pointer-events:auto'
  menu.style.cssText+=';position:static;font:14px system-ui;padding:7px 10px;touch-action:manipulation'
  choices.style.cssText+=';top:auto;bottom:43px;left:0;transform:none;width:min(326px,78vw);grid-auto-rows:min(48px,calc((100vh - 110px)/5))'
  choices.querySelector('button:last-child').style.gridColumn='auto'
  for(const b of [...choices.children])if(['主线章节','扭蛋','角色列表'].includes(b.textContent))b.remove()
  document.addEventListener('touchstart',e=>{if(!panel.contains(e.target))close()},{capture:true,passive:true})
  window.addEventListener('hashchange',close)
 }
})()

function gameCommand(c){
  if(typeof c==='string'&&/^game:10[0-4](?:,|$)/.test(c))window.mgMusic?.command(c)
  calls.push(String(c).slice(0,130))
  if(typeof c!=='string')return
  if(window.mgQuest101?.command(c)||window.mg99.command(c)||window.mgReading.command(c)||window.mg97.command(c)||window.homeMenuCommand(c))return
  if(c==='game:121'||c==='game:312')return window.homeVoiceStop?.()
  if(c.startsWith('game:120,'))return window.homeVoice?.(c.slice(9),'direct')
  if(c.startsWith('game:311,')||c.startsWith('game:481,')||c.startsWith('game:482,')){
    let data
    try{data=JSON.parse(c.slice(9))}catch{return}
    if(!data||typeof data!=='object')return
    if(c.startsWith('game:311,'))return window.homeCharacter?.(data)
    if(c.startsWith('game:482,')){
      if(data.key==='metamorphose')window.mgHome?.gameOutfit(data.id)
      return
    }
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
      if(img.getAttribute('src')!==url){
       img.onerror=null
       if(/\/card_\d+_l\.png$/.test(url))img.onerror=()=>{img.onerror=null
        if(img.closest('#followImageWrap'))Object.assign(img.style,{left:'-41px',top:'8px',width:'512px',height:'512px'})
        img.src=url.replace('_l.png','_m.png')}
       img.src=url
      }
    })
    apply()
    requestAnimationFrame(apply)
  }
  if(c.startsWith('game:410,')){
    const {filedir,filename}=JSON.parse(c.slice(9));if(window.mgBackground98.change({filedir,filename}))return
    if(filename.endsWith('.ExportJson'))document.body.style.background='center/cover no-repeat url(/magica/resource/image_native/bg/web/web_0002.jpg)'
    if(/\.(png|jpg)$/.test(filename)){
      const url=new URL('/magica/'+filedir+filename,location.origin)
      document.body.style.background='center/cover no-repeat url("'+url.href+'")'
    }
  }
}
if(!window.webkit)window.webkit={}
if(!window.webkit.messageHandlers)window.webkit.messageHandlers={}
if(!window.webkit.messageHandlers.magiaSaves)window.webkit.messageHandlers.gameCommand={postMessage:gameCommand}

const advLoad=window.fetch.bind(window)
const mgStagePacks=(()=>{
 const call=(key,op,p={})=>window.webkit.messageHandlers.magiaPacks.postMessage({key,op,...p})
 const indexes={}
 const index=key=>indexes[key]??=advLoad('/magica/'+(key==='4'?'stage/bg':'collection/ranges')+'.json').then(r=>r.json()).catch(e=>{delete indexes[key];throw e})
 async function ready(key){
  try{return !!(await call(key,'status')).ready}catch{return false}
 }
 async function blob(key,[offset,size,len,method],type,valid){
  const pieces=[]
  for(let i=0;i<size;i+=1048576){
   if(!valid())throw Error('画面已切换')
   const raw=atob(await call(key,'read',{offset:offset+i,size:Math.min(1048576,size-i)}))
   const bytes=new Uint8Array(raw.length)
   for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j)
   pieces.push(bytes)
  }
  let b=new Blob(pieces,{type})
  if(method===8)b=new Blob([await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()],{type})
  if(b.size!==len)throw Error('资源长度不符')
  return b
 }
 async function model(id,urls,valid){
  const entry=(await index('5'))[id]
  if(!entry||!await ready('5'))return null
  const [cfg,files]=entry,map=Object.create(null),list=Object.entries(files)
  async function worker(){
   while(list.length&&valid()){
    const [name,range]=list.pop()
    const b=await blob('5',range,name.endsWith('.png')?'image/png':name.endsWith('.json')?'application/json':'application/octet-stream',valid)
    if(!valid())return
    map[name]=URL.createObjectURL(b);urls.push(map[name])
   }
  }
  const results=await Promise.allSettled([worker(),worker(),worker()])
  for(const r of results)if(r.status==='rejected')throw r.reason
  if(!valid())return null
  const settings=new PIXI.live2d.Cubism4ModelSettings({...cfg,url:local(id)})
  settings.resolveURL=n=>map[n]
  return settings
 }
 function local(id){return location.origin+'/magica/home/'+id+'/model.model3.json'}
 async function background(name,valid){
  if(!await ready('4'))return null
  const row=(await index('4'))[name]
  return row?blob('4',row,name.endsWith('.png')?'image/png':'image/jpeg',valid):null
 }
 return {model,background,local,ready,blob}
})()

const mgPictures=(()=>{
 let file,meta,probing,installed=false
 const native=(op,p={})=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'11',op,...p})
 const hash=async buf=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf)),v=>v.toString(16).padStart(2,'0')).join('')
 async function index(){
  if(!meta)meta=await advLoad('/magica/stage/zip.json').then(r=>r.json())
  return meta
 }
 async function probe(){
  if(!probing)probing=(async()=>{try{const s=await native('status');installed=s?.ready&&s.size===517376952}catch{installed=false}})()
  return probing
 }
 async function attach(f){
  if(f.size!==517376952)throw Error('文件大小不符，请选择第 11 包 cn_scenario_img.zip')
  const m=await index()
  if(await hash(await f.slice(m.start).arrayBuffer())!==m.digest)throw Error('图片包目录校验失败，请选择原始文件')
  new DecompressionStream('deflate-raw')
  file=f
 }
 async function read(id){
  await probe()
  if(!file&&!installed)return null
  const [off,n,len,digest,png]=(await index()).entries[id]
  let slice=file?.slice(off,off+n)
  if(!slice){
   const pieces=[]
   for(let i=0;i<n;i+=1048576){
    const raw=atob(await native('read',{offset:off+i,size:Math.min(1048576,n-i)}))
    pieces.push(Uint8Array.from(raw,c=>c.charCodeAt(0)))
   }
   slice=new Blob(pieces)
  }
  const reader=slice.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const buf=new Uint8Array(len)
  let p=0
  try{
   for(;;){
    const {done,value}=await reader.read()
    if(done)break
    if(p+value.length>len)throw Error('图片长度异常')
    buf.set(value,p);p+=value.length
   }
  }finally{await reader.cancel().catch(()=>{})}
  if(p!==len||await hash(buf)!==digest)throw Error('图片校验失败')
  return new Blob([buf],{type:png?'image/png':'image/jpeg'})
 }
 return {attach,read,probe,get loaded(){return !!file||installed}}
})()

const mgLocalModels=new Set(["100100","100102","100201","101405","101450","200100"])
function makeAdvStage(panel,card){
 const box=panel.querySelector('.stage'),pool=new Map()
 let app,closed=false,focus,images='',failed=false
 let lastItems=[],generation=0
 const picker=panel.querySelector('.zip'),btn=panel.querySelector('.pics')
 function caption(){btn.textContent=mgPictures.loaded?'插图 ✓':'插图包'}
 mgPictures.probe().then(()=>{if(!closed){caption();if(mgPictures.loaded)paint(lastItems)}})
 picker.onchange=async()=>{
  const f=picker.files[0];picker.value=''
  if(!f)return
  try{await mgPictures.attach(f);if(!closed){caption();paint(lastItems);if(currentBg?.startsWith('!')){const bg=currentBg;currentBg=null;back(bg,0)}}}
  catch(e){if(!closed){
   btn.textContent='请选第 11 包'
   const msg=document.createElement('div')
   msg.style.cssText='position:absolute;top:19%;left:10%;z-index:5;background:#33192eee;padding:10px;border-radius:12px'
   msg.textContent=e.message;panel.append(msg);setTimeout(()=>{msg.remove();caption()},4200)
  }}
 }
 function clearImages(){
  generation++
  for(const img of box.querySelectorAll('img')){
   if(img.src.startsWith('blob:'))URL.revokeObjectURL(img.src)
   img.remove()
  }
 }
 function paint(items){
  lastItems=items;clearImages()
  const token=generation
  for(const [name,x,y] of items){
   const img=new Image()
   img.hidden=true
   img.onload=()=>{img.style.width=img.naturalWidth/10.24+'%';img.hidden=false}
   img.style.left=(50+x/10.24)+'%';img.style.top=(50+y/5.76)+'%'
   box.insertBefore(img,app?.view||null)
   if(typeof name==='string')img.src='/magica/stage/'+name
   else setTimeout(async()=>{
    if(token!==generation)return
    try{
     const b=await mgPictures.read(name)
     if(token!==generation)return
     if(b)img.src=URL.createObjectURL(b)
     else btn.textContent='载入插图'
    }catch{if(token===generation)btn.textContent='重选插图包'}
   },70)
  }
 }
 let currentBg,backURL,backSeq=0,delay,transition
 function back(bg,effect){
  transition?.cancel()
  if(effect&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   const cover=panel.querySelector('.curtain')
   cover.style.background=effect===2?'#fff':'#110b1c'
   transition=cover.animate(effect===3?[{transform:'translateX(0)',opacity:1},{transform:'translateX(100%)',opacity:1}]:[{opacity:1},{opacity:0}],{duration:effect===3?260:390,easing:'ease-out'})
  }
  if(currentBg===bg)return
  currentBg=bg
  const seq=++backSeq,valid=()=>!closed&&seq===backSeq
  clearTimeout(delay)
  if(backURL){URL.revokeObjectURL(backURL);backURL=null}
  panel.style.backgroundColor=bg==='white'?'white':bg==='black'?'black':'#191327'
  panel.style.backgroundImage=['black','white'].includes(bg)?'none':'radial-gradient(ellipse at 50% 30%,#76587c,#21152e)'
  const apply=url=>{if(valid())panel.style.backgroundImage='url("'+url+'")'}
  if(/^bg_adv_\w+\.jpg$/.test(bg))apply('/magica/resource/image_native/bg/story/'+bg)
  else if(/^@\d+\.jpg$/.test(bg))apply('/magica/talk/'+bg.slice(1))
  else if(bg?.startsWith('#')||bg?.startsWith('!'))delay=setTimeout(async()=>{
   try{
    const b=bg.startsWith('!')?await mgPictures.read(Number(bg.slice(1))):await mgStagePacks.background(bg.slice(1),valid)
    if(valid()&&b){backURL=URL.createObjectURL(b);apply(backURL)}
   }catch{if(valid())console.warn('背景读取失败',bg)}
  },45)
 }
 function fit(){
  if(!app)return
  const w=panel.clientWidth,h=panel.clientHeight
  app.renderer.resize(w,h)
  for(const r of pool.values())if(r.actor){
   r.actor.scale.set(h*1.76/r.actor.internalModel.height)
   r.actor.position.set(w*(panel.offsets99||[.265,.5,.735])[r.slot],-h*.065)
  }
 }
 function pose(r){
  const a=r.actor
  if(!a)return
  a.alpha=focus==null||focus===r.slot?1:.79
  if(focus===r.slot)card.hidden=true
  const refs=a.internalModel.settings.json.FileReferences
  const num=n=>String(n).padStart(3,'0')
  if(r.expr!==r.face){
   r.expr=r.face
   const j=refs.Expressions?.findIndex(x=>x.File.endsWith('mtn_ex_'+num(Math.max(r.face,0))+'.exp3.json'))
   if(j>=0)Promise.resolve(a.expression(j)).catch(()=>{})
  }
  if(r.last!==r.motion){
   r.last=r.motion
   const j=refs.Motions?.Tap?.findIndex(x=>x.File.endsWith('motion_'+num(r.motion)+'.motion3.json'))
   if(j>=0)Promise.resolve(a.motion('Tap',j,3)).catch(()=>{})
   else if(r.motion<=0&&refs.Motions?.Idle?.length)Promise.resolve(a.motion('Idle',0,3)).catch(()=>{})
  }
 }
 function release(r){
  clearTimeout(r.timer)
  for(const url of r.urls.splice(0))URL.revokeObjectURL(url)
  if(r.actor){r.actor.parent?.removeChild(r.actor);r.actor.destroy({children:true,texture:r.remote,baseTexture:r.remote});r.actor=null}
 }
 async function load(r){
  try{
   const valid=()=>!closed&&pool.get(r.id)===r
   const id=String(r.id),fallback=id.slice(0,4)+'00'
   const from=src=>PIXI.live2d.Live2DModel.from(src,{autoInteract:false,motionPreload:'IDLE'})
   if(!mgLocalModels.has(id)){
    try{
     const settings=await mgStagePacks.model(id,r.urls,valid)
     if(valid()&&settings){r.remote=true;r.actor=await from(settings)}
    }catch(e){if(valid())console.warn('扩展模型',id,e)}
   }
   if(!r.actor&&valid()){
    r.remote=false
    const use=mgLocalModels.has(id)?id:fallback
    if(!mgLocalModels.has(use))return release(r)
    r.actor=await from(mgStagePacks.local(use))
   }
   if(closed||pool.get(r.id)!==r)return release(r)
   r.actor.anchor.set(.5,0);app.stage.addChild(r.actor);fit();pose(r)
   box.dataset.live=app.stage.children.length
  }catch(e){release(r);console.warn('stage',r.id,e)}
 }
 function draw([cast,items],speaker){
  focus=speaker
  const key=JSON.stringify(items)
  if(key!==images){
   images=key
   caption();paint(items)
  }
  if(failed||!window.PIXI?.live2d)return
  if(cast.length&&!app){
   try{
    PIXI.live2d.config.sound=false
    app=new PIXI.Application({backgroundAlpha:0,resolution:Math.min(devicePixelRatio,1.5),autoDensity:true,antialias:true})
    box.append(app.view);window.addEventListener('resize',fit);fit()
   }catch(e){failed=true;return}
  }
  for(const [id,r] of pool)if(!cast.some(c=>c[1]===id)){pool.delete(id);release(r)}
  for(const [slot,id,face,motion] of cast){
   const r=pool.get(id)
   if(r){Object.assign(r,{slot,face,motion});pose(r)}
   else{const rec={slot,id,face,motion,remote:false,urls:[]};pool.set(id,rec);rec.timer=setTimeout(()=>load(rec),95)}
  }
  if(app){fit();box.dataset.live=app.stage.children.length;cast.length?app.start():app.stop();app.view.hidden=!cast.length}
 }
 function destroy(){
  closed=true;clearTimeout(delay);transition?.cancel();if(backURL)URL.revokeObjectURL(backURL);clearImages();window.removeEventListener('resize',fit)
  for(const r of pool.values())release(r)
  pool.clear();app?.destroy(true,{children:true})
 }
 return {draw,back,destroy}
}

let advIndex,advAliases
async function scenario(id,cache){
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
 const chunk=advIndex[key]
 if(!cache)return (await read(chunk))[key]
 if(!cache.has(chunk))cache.set(chunk,await read(chunk))
 return cache.get(chunk)[key]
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
 #magiaStory header{left:max(2%,env(safe-area-inset-left));right:max(2%,env(safe-area-inset-right));gap:6px}
 #magiaStory header .title{min-width:0}
 @media(max-width:700px){#magiaStory header{flex-wrap:wrap;justify-content:center}#magiaStory header .title{display:none}}
 #magiaStory header button{white-space:nowrap;padding:6px 12px}
 @media(max-width:740px){#magiaStory header{gap:5px}#magiaStory header button{font-size:15px;padding:5px 8px}}
 #magiaStory aside{position:absolute;inset:18% 14% 8%;overflow:auto;background:#21132fef;border:1px solid #f6c9df88;border-radius:22px;padding:18px 28px;white-space:pre-wrap;touch-action:pan-y}
 #magiaStory aside button{display:block;margin:12px auto;width:94%}
 #magiaStory.clearView header,#magiaStory.clearView footer{display:none!important}
 #magiaStory nav button{font-size:16px;padding:5px 15px}
 #magiaStory [hidden]{display:none!important}
 </style><img hidden><div class="stage"></div><div class="curtain"></div><footer><strong></strong><p>正在读取剧情…</p><nav><button class="prev">上一句</button><span></span><button class="next">下一句</button></nav></footer>
 <header><div class="title"></div><button class="bookmark">保存退出</button><button class="hideUI">隐藏</button><button class="pics">插图包</button><input hidden type="file" accept=".zip,application/zip" class="zip"><button class="log">回顾</button><button class="auto">自动</button><button class="exit">跳过剧情</button></header><aside hidden></aside>`
 document.body.append(panel)
 window.homeVoiceStop?.()
 const q=s=>panel.querySelector(s),overlay=q('aside'),art=q('img')
 const stage=makeAdvStage(panel,art)
 let groups,g='group_1',i=0,auto=false,timer,closed=false,mode='load'
 const path=[],answers=[]
 const reader=window.mgReading,book=q('.bookmark')
 const saveable=reader.replay()&&info.canSave===true
 book.hidden=!saveable
 let writing=false
 const clean=t=>String(t||'').replace(/\[text\w+:(.*?)\]/g,'$1').replace(/\[[a-zA-Z]+:[^\]]*\]/g,'').replace(/\|/g,'').replace(/@|<br\s*\/?>/gi,'\n').replace(/\[userName\]/g,()=>info.userName||'')
 const current=()=>groups?.[g]?.[i]
 function finish(skip,saved=false){
  if(closed)return
  closed=true;window.mgVoice?.stop();clearTimeout(timer);stage.destroy();panel.remove()
  const result={isSkipped:skip}
  if(saved)result.isSaved=true
  else if(info.resume98&&mode!=='error')window.iosGame.saveReading(null).catch(()=>window.iosGame.notice('未能清除剧情进度'))
  if(!saved&&!skip&&answers.length)result.alternativeIdList=answers
  window.nativeCallback(result)
 }
 let autoGeneration=0,speaking=null
 function halt(){++autoGeneration;clearTimeout(timer);auto=false;q('.auto').textContent='自动'}
 function schedule(){
  clearTimeout(timer)
  const token=++autoGeneration
  if(auto&&mode==='line'){
   const next=()=>{if(token===autoGeneration&&!closed&&auto&&mode==='line')advance()}
   timer=setTimeout(()=>{
     if(!speaking)return next()
     timer=setTimeout(next,30000)
     speaking.then(next,next)
   },Math.max(2200,950+q('p').textContent.length*115))
  }
 }
 function failed(msg){
  halt();mode='error';overlay.hidden=true;q('footer').hidden=false
  q('p').textContent=msg+' · '+id;q('.exit').hidden=false;q('.exit').textContent='返回'
  book.hidden=true;for(const el of panel.querySelectorAll('nav,.auto,.log'))el.hidden=true
 }
 function draw(){
  clearTimeout(timer)
  let hops=0
  while(current()?.jump){
   if(++hops>40)return failed('剧情跳转异常')
   g=current().jump;i=0
  }
  if(!Object.hasOwn(groups,g)||!Array.isArray(groups[g])||!groups[g].length)return failed('缺少分支')
  const line=current()
  if(!line)return i===groups[g].length?finish(false):failed('剧情位置无效')
  if(!Array.isArray(line)&&!Array.isArray(line.options))return failed('剧情数据不可用')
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
  speaking=null
  if(window.mg99.prefs().voice){
    const playback=window.mgVoice?.play(voice)
    if(playback?.then)speaking=playback
  }else window.mgVoice?.stop()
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
  if(writing)return
  if(b===book&&saveable&&['choose','line','log'].includes(mode)){
    writing=true;halt();book.textContent='保存中'
    const point=reader.bookmark(info,g,i,path,answers)
    window.iosGame.saveReading(point).then(()=>{
      reader.sync(point);finish(false,true)
    }).catch(()=>{writing=false;book.textContent='重试保存';q('.title').textContent='写入失败，进度仍保留在此页'})
    return
  }
  if(b===q('.exit')){
    if(mode==='load'||info.canSkip===false&&mode!=='error')return
    if(mode!=='error')return finish(true)
    if(writing)return
    writing=true
    window.mgVoice?.stop()
    return window.mgQuest101.leave().catch(()=>{writing=false;q('p').textContent='保存失败，请重试返回'})
  }
  if(mode==='load'||mode==='error')return
  if(b===q('.pics')){
   halt();q('.zip').click();return
  }
  if(e.target===q('.zip'))return
  if(mode==='choose'){
   if(!b?.hasAttribute('data-n'))return
   const option=current().options[Number(b.dataset.n)]
   if(!Array.isArray(option))return failed('剧情选项不可用')
   const [,next,answer]=option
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
   reader.log(overlay,[...path,[g,i]].map(([k,j])=>groups[k][j]),clean)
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
 if(!closed&&(!groups||!Array.isArray(groups.group_1)||!groups.group_1.length))return failed('剧情内容缺失')
 if(!closed&&info.resume98){
   const r=info.resume98
   if(!reader.restore(groups,r))return failed('续看位置与本版剧情不符')
   g=r.g;i=r.i;path.push(...r.path);answers.push(...r.answers)
 }
 if(!closed)draw()
}

;(function(){
 const rows=[{"id":"1001","name":"環 いろは","cn":"环彩羽","title":"","image":"collection/1001.png","models":[["100100","魔法少女",true],["100101","神浜市立大附属学校の制服",false],["100102","制服",true],["100103","泳装",false],["100104","パジャマ",false],["100105","",false],["100106","",false],["100150","圣诞节服装",false],["100151","冬装",false],["100152","女仆装",false],["100153","新年服装",false],["100154","ルームウェア",false],["100180","",false],["100181","",false],["100182","",false],["100183","",false],["100188","魔法少女（魔法报告①）",false],["100189","",false],["100190","",false]]},{"id":"1002","name":"七海 やちよ","cn":"七海八千代","title":"","image":"collection/1002.png","models":[["100200","魔法少女",false],["100201","襟付きワンピース",true],["100202","パジャマ",false],["100203","",false],["100204","神滨市立大附属学校的校服",false],["100205","冬服",false],["100250","新年服装",false],["100251","泳装（2021）",false],["100252","",false],["100280","",false],["100281","",false],["100288","魔法少女（魔法报告①）",false],["100289","",false]]},{"id":"1003","name":"由比 鶴乃","cn":"由比鹤乃","title":"","image":"collection/1003.png","models":[["100300","魔法少女",false],["100301","神浜市立大附属学校の制服",false],["100302","",false],["100303","パジャマ",false],["100350","圣诞节服装",false],["100351","泳装（2021）",false],["100352","新年服装",false],["100353","冬装",false],["100354","七夕",false],["100355","",false],["100388","魔法少女（魔法报告①）",false],["100389","",false]]},{"id":"1004","name":"二葉 さな","cn":"二叶莎奈","title":"","image":"collection/1004.png","models":[["100400","魔法少女",false],["100402","パジャマ",false],["100403","",false],["100404","",false],["100450","冬装",false],["100451","泳装（2021）",false],["100452","お正月衣装",false],["100453","",false],["100488","魔法少女（魔法报告①）",false],["100489","",false]]},{"id":"1005","name":"深月 フェリシア","cn":"深月菲莉希亚","title":"","image":"collection/1005.png","models":[["100500","魔法少女",false],["100501","中央学園の制服",false],["100502","パジャマ",false],["100503","万圣节剧场的服装",false],["100504","",false],["100505","",false],["100550","泳装（2021）",false],["100551","冬装",false],["100588","魔法少女（魔法报告①）",false],["100589","",false],["100590","",false]]},{"id":"1006","name":"梓 みふゆ","cn":"梓美冬","title":"","image":"collection/1006.png","models":[["100600","魔法少女",false],["100601","私服",false],["100602","水名女子学园的校服",false],["100650","泳装",false],["100651","クリスマス衣装(2020)",false],["100688","",false]]},{"id":"1007","name":"里見 灯花","cn":"","title":"","image":"collection/1007.png","models":[["100700","魔法少女",false],["100701","聖リリアンナ学園の制服",false],["100702","病院服",false],["100703","",false],["100750","泳装",false],["100770","",false],["100771","",false],["100788","",false]]},{"id":"1008","name":"アリナ・グレイ","cn":"","title":"","image":"collection/1008.png","models":[["100800","魔法少女",false],["100801","栄総合学園の制服",false],["100802","入院着",false],["100850","泳装",false],["100851","アトリエ着",false],["100888","",false],["100889","",false]]},{"id":"1009","name":"水波 レナ","cn":"水波玲奈","title":"","image":"collection/1009.png","models":[["100900","魔法少女",false],["100901","神浜市立大附属学校の制服",false],["100950","クリスマス衣装",false],["100951","泳装（2021）",false],["100952","冬装",false],["100988","",false]]},{"id":"1010","name":"十咎 ももこ","cn":"十咎桃子","title":"","image":"collection/1010.png","models":[["101000","魔法少女",false],["101001","神浜市立大附属学校の制服",false],["101002","",false],["101050","冬装",false],["101051","泳装（2021）",false],["101088","",false]]},{"id":"1011","name":"秋野 かえで","cn":"秋野枫","title":"","image":"collection/1011.png","models":[["101100","魔法少女",false],["101101","神浜市立大附属学校の制服",false],["101102","",false],["101150","泳装（2021）",false],["101151","冬装",false],["101152","クリスマス衣装(2020)",false],["101188","",false]]},{"id":"1012","name":"御園 かりん","cn":"","title":"","image":"collection/1012.png","models":[["101200","魔法少女",false],["101201","栄総合学園の制服",false],["101202","入院着",false],["101250","水着(2019)",false],["101288","",false]]},{"id":"1013","name":"竜城 明日香","cn":"龙城明日香","title":"","image":"collection/1013.png","models":[["101300","魔法少女",false],["101301","水名女学園の制服",false],["101302","",false],["101350","冬装",false],["101388","",false]]},{"id":"1014","name":"柊 ねむ","cn":"柊音梦","title":"","image":"collection/1014.png","models":[["101400","魔法少女",false],["101401","参京院教育学园的校服",false],["101402","病院服",false],["101403","",false],["101404","",false],["101405","",true],["101450","泳装",true],["101470","",false],["101471","",false],["101472","",false],["101488","",false]]},{"id":"1015","name":"環 うい","cn":"","title":"","image":"collection/1015.png","models":[["101500","魔法少女",false],["101502","",false],["101503","",false],["101504","",false],["101505","",false],["101550","水着(2019)",false],["101551","お正月衣装",false],["101552","冬服",false],["101588","魔法少女（魔法报告）",false]]},{"id":"1016","name":"和泉 十七夜","cn":"和泉十七夜","title":"","image":"collection/1016.png","models":[["101600","魔法少女",false],["101601","大东学院的校服",false],["101602","女仆装",false],["101603","パジャマ",false],["101604","",false],["101650","冬装",false],["101651","水着(2019)",false],["101688","",false]]},{"id":"1017","name":"八雲 みたま","cn":"八云御魂","title":"","image":"collection/1017.png","models":[["101700","魔法少女",false],["101701","便服",false],["101702","大東学院の制服",false],["101750","泳装",false],["101751","サンタひげ",false],["101788","",false],["101799","",false]]},{"id":"1018","name":"天音 月夜","cn":"","title":"","image":"collection/1018.png","models":[["101800","魔法少女",false],["101801","水名女学園の制服",false],["101850","圣诞服装（2021）",false],["101851","冬服",false],["101888","",false]]},{"id":"1019","name":"天音 月咲","cn":"天音月咲","title":"","image":"collection/1019.png","models":[["101900","魔法少女",false],["101901","工匠学舎の制服",false],["101950","冬装",false],["101951","圣诞服装（2021）",false],["101988","",false]]},{"id":"1020","name":"佐鳥 かごめ","cn":"","title":"","image":"collection/1020.png","models":[["102000","魔法少女",false],["102001","春方此花学園の制服",false],["102088","",false]]},{"id":"1021","name":"紅晴 結菜","cn":"","title":"","image":"collection/1021.png","models":[["102100","魔法少女",false],["102101","虎屋町学園の制服",false],["102102","",false],["102103","",false],["102104","",false],["102105","私服(大人)",false],["102106","魔法少女(大人)",false],["102150","冬装",false],["102188","",false]]},{"id":"1022","name":"煌里 ひかる","cn":"","title":"","image":"collection/1022.png","models":[["102200","魔法少女",false],["102201","虎屋町学園の制服",false],["102202","私服(大人)",false],["102203","魔法少女(大人)",false],["102250","水着(2020)",false],["102288","",false]]},{"id":"1023","name":"笠音 アオ","cn":"","title":"","image":"collection/1023.png","models":[["102300","魔法少女",false],["102301","蛇の宮中学・高等学校の制服",false],["102350","水着(2020)",false],["102388","",false]]},{"id":"1024","name":"大庭 樹里","cn":"","title":"","image":"collection/1024.png","models":[["102400","魔法少女",false],["102401","竜ケ崎学院の制服",false],["102403","魔法少女(大人)",false],["102450","冬装",false],["102488","",false]]},{"id":"1025","name":"時女 静香","cn":"","title":"","image":"collection/1025.png","models":[["102500","魔法少女",false],["102501","私服",false],["102502","トラ",false],["102503","",false],["102550","冬装",false],["102588","",false]]},{"id":"1026","name":"広江 ちはる","cn":"广江千春","title":"","image":"collection/1026.png","models":[["102600","魔法少女",false],["102601","松宮市立第一中学校の制服",false],["102602","トリ",false],["102650","水着(2021)",false],["102651","お正月衣装",false],["102688","",false]]},{"id":"1027","name":"土岐 すなお","cn":"","title":"","image":"collection/1027.png","models":[["102700","魔法少女",false],["102701","霧峰村立霧峰中学校の制服",false],["102702","カメ",false],["102750","水着(2021)",false],["102751","お正月衣装",false],["102788","",false]]},{"id":"1028","name":"藍家 ひめな","cn":"","title":"","image":"collection/1028.png","models":[["102800","魔法少女",false],["102801","神浜未来アカデミーの制服",false],["102888","",false]]},{"id":"1029","name":"宮尾 時雨","cn":"","title":"","image":"collection/1029.png","models":[["102900","魔法少女",false],["102901","工匠学舎の制服",false],["102902","",false],["102950","水着(2022)",false],["102988","",false]]},{"id":"1030","name":"安積 はぐむ","cn":"","title":"","image":"collection/1030.png","models":[["103000","魔法少女",false],["103001","大東学院の制服",false],["103002","",false],["103050","水着(2022)",false],["103088","",false]]},{"id":"1031","name":"神楽 燦","cn":"","title":"","image":"collection/1031.png","models":[["103100","魔法少女",false],["103101","宝崎市立光塚中等教育学校の制服",false],["103102","",false],["103103","",false],["103150","水着(2023)",false],["103188","",false]]},{"id":"1032","name":"遊狩 ミユリ","cn":"","title":"","image":"collection/1032.png","models":[["103200","魔法少女",false],["103201","宝崎市立光塚中等教育学校の制服",false],["103202","",false],["103203","",false],["103250","水着(2023)",false],["103288","",false]]},{"id":"1033","name":"氷室 ラビ","cn":"","title":"","image":"collection/1033.png","models":[["103300","魔法少女",false],["103301","湯国市立岩切山高等学校の制服",false],["103302","エプロン",false],["103350","ハロウィン衣装(2023)",false],["103388","",false]]},{"id":"1034","name":"三浦 旭","cn":"","title":"","image":"collection/1034.png","models":[["103400","魔法少女",false],["103401","湯国市立湯国学園の制服",false],["103450","ハロウィン衣装(2023)",false],["103488","",false]]},{"id":"1035","name":"栗栖 アレクサンドラ","cn":"","title":"","image":"collection/1035.png","models":[["103500","魔法少女",false],["103550","水着(2023)",false],["103588","",false]]},{"id":"1036","name":"有愛 うらら","cn":"","title":"","image":"collection/1036.png","models":[["103600","魔法少女",false],["103601","湯国青波学園の制服",false],["103650","ハロウィン衣装(2023)",false],["103688","",false]]},{"id":"1037","name":"里見 那由他","cn":"","title":"","image":"collection/1037.png","models":[["103700","魔法少女",false],["103701","宝崎順心学園の制服",false],["103788","",false]]},{"id":"1038","name":"八雲 みかげ","cn":"","title":"","image":"collection/1038.png","models":[["103800","魔法少女",false],["103801","大東学院の制服",false],["103850","冬装",false],["103888","",false]]},{"id":"1039","name":"佐和 月出里","cn":"","title":"","image":"collection/1039.png","models":[["103900","魔法少女",false],["103901","私服",false],["103902","魔法少女(日本語)",false],["103903","私服(日本語)",false],["103950","クリスマス衣装(2021)",false],["103951","クリスマス衣装(日本語)",false],["103988","",false]]},{"id":"1040","name":"篠目 ヨヅル","cn":"","title":"","image":"collection/1040.png","models":[["104000","魔法少女",false],["104001","私服",false],["104050","水着(2020)",false],["104051","クリスマス衣装(2021)",false],["104088","",false]]},{"id":"1041","name":"リヴィア・メディロス","cn":"","title":"","image":"collection/1041.png","models":[["104100","魔法少女",false],["104101","私服",false],["104102","",false],["104188","",false]]},{"id":"1042","name":"アリス","cn":"","title":"","image":"collection/1042.png","models":[["104200","魔法少女(いろは)",false],["104201","魔法少女(やちよ)",false],["104202","魔法少女(鶴乃)",false],["104203","魔法少女(フェリシア)",false],["104204","魔法少女(さな)",false],["104288","",false]]},{"id":"1043","name":"黒江","cn":"","title":"","image":"collection/1043.png","models":[["104300","魔法少女",false],["104301","制服",false],["104303","",false],["104304","",false],["104388","",false]]},{"id":"1044","name":"瀬奈 みこと","cn":"","title":"","image":"collection/1044.png","models":[["104400","魔法少女",false],["104488","",false]]},{"id":"1045","name":"水名 露","cn":"","title":"","image":"collection/1045.png","models":[["104500","魔法少女",false],["104501","小袖",false],["104588","",false]]},{"id":"1046","name":"千鶴","cn":"","title":"","image":"collection/1046.png","models":[["104600","魔法少女",false],["104601","忍装束",false],["104688","",false]]},{"id":"1047","name":"くろ","cn":"","title":"","image":"collection/1047.png","models":[["104700","魔法少女",false],["104701","宝崎市立第一中学校の制服",false],["104788","",false]]},{"id":"1048","name":"エボニー","cn":"","title":"","image":"collection/1048.png","models":[["104800","魔法少女",false],["104888","",false]]},{"id":"1049","name":"オルガ","cn":"","title":"","image":"collection/1049.png","models":[["104900","魔法少女",false],["104901","戦士団の服",false],["104902","",false],["104988","",false]]},{"id":"1050","name":"ガンヒルト","cn":"","title":"","image":"collection/1050.png","models":[["105000","魔法少女",false],["105001","戦士団の服",false],["105002","",false],["105088","",false]]},{"id":"1051","name":"ヘルカ","cn":"","title":"","image":"collection/1051.png","models":[["105100","魔法少女",false],["105101","尼僧院着",false],["105188","",false]]},{"id":"1052","name":"トヨ","cn":"","title":"","image":"collection/1052.png","models":[["105200","魔法少女",false],["105201","巫女衣装",false],["105288","",false]]},{"id":"1053","name":"アマリュリス","cn":"","title":"","image":"collection/1053.png","models":[["105300","魔法少女",false],["105301","侍女服",false],["105302","ユニアのトーガ",false],["105388","",false]]},{"id":"1101","name":"環 いろは","cn":"环彩羽","title":"水着ver.","image":"collection/1101.png","models":[["110100","魔法少女",false],["110188","",false]]},{"id":"1102","name":"やちよ・みふゆ","cn":"","title":"始まりver.","image":"collection/1102.png","models":[["110200","魔法少女",false],["110201","魔法少女(やちよ)",false],["110202","魔法少女(みふゆ)",false],["110203","",false],["110204","",false],["110288","",false]]},{"id":"1103","name":"ウワサの鶴乃","cn":"谣鹤乃","title":"","image":"collection/1103.png","models":[["110300","魔法少女",false],["110388","",false]]},{"id":"1104","name":"ウワサのさな","cn":"","title":"","image":"collection/1104.png","models":[["110400","魔法少女",false],["110401","アイ",false],["110488","",false]]},{"id":"1105","name":"フェリシアちゃん","cn":"菲莉希亚酱","title":"","image":"collection/1105.png","models":[["110500","魔法少女",false]]},{"id":"1106","name":"梓 みふゆ","cn":"梓美冬","title":"おとぎ話ver.","image":"collection/1106.png","models":[["110600","魔法少女",false],["110688","",false]]},{"id":"1107","name":"灯花・ねむ","cn":"","title":"聖夜ver.","image":"collection/1107.png","models":[["110700","魔法少女",false],["110701","魔法少女(灯花)",false],["110702","魔法少女(ねむ)",false],["110788","",false]]},{"id":"1108","name":"ホーリーアリナ","cn":"","title":"","image":"collection/1108.png","models":[["110800","魔法少女",false],["110888","",false]]},{"id":"1109","name":"レナちゃん","cn":"","title":"アイドルver.","image":"collection/1109.png","models":[["110900","魔法少女",false],["110988","",false]]},{"id":"1110","name":"十咎 ももこ","cn":"十咎桃子","title":"シスターver.","image":"collection/1110.png","models":[["111000","魔法少女",false],["111088","",false]]},{"id":"1112","name":"かりん・アリナ","cn":"","title":"ハロウィンver.","image":"collection/1112.png","models":[["111200","魔法少女",false],["111201","魔法少女(かりん)",false],["111202","魔法少女(アリナ)",false],["111288","",false]]},{"id":"1113","name":"竜城 明日香","cn":"龙城明日香","title":"新春龍神ver.","image":"collection/1113.png","models":[["111300","魔法少女",false],["111388","",false]]},{"id":"1116","name":"和泉 十七夜","cn":"和泉十七夜","title":"ヴァンパイアver.","image":"collection/1116.png","models":[["111600","魔法少女",false],["111688","",false]]},{"id":"1117","name":"八雲 みたま","cn":"八云御魂","title":"晴着ver.","image":"collection/1117.png","models":[["111700","魔法少女",false],["111788","",false]]},{"id":"1118","name":"天音姉妹","cn":"","title":"水着ver.","image":"collection/1118.png","models":[["111800","魔法少女",false],["111801","魔法少女(月夜)",false],["111802","魔法少女(月咲)",false],["111888","",false]]},{"id":"1120","name":"佐鳥 かごめ","cn":"","title":"百鬼夜行ver.","image":"collection/1120.png","models":[["112000","魔法少女",false],["112088","",false]]},{"id":"1121","name":"結菜・樹里","cn":"","title":"ヴァンパイアver.","image":"collection/1121.png","models":[["112100","魔法少女",false],["112101","魔法少女(結菜)",false],["112102","魔法少女(樹里)",false],["112188","",false]]},{"id":"1125","name":"時女 静香","cn":"","title":"初日の出ver.","image":"collection/1125.png","models":[["112500","魔法少女",false],["112588","",false]]},{"id":"1133","name":"氷室 ラビ","cn":"","title":"キモチver.","image":"collection/1133.png","models":[["113300","魔法少女",false],["113388","",false]]},{"id":"1137","name":"那由他・みかげ","cn":"","title":"クリスマスver.","image":"collection/1137.png","models":[["113700","魔法少女",false],["113701","魔法少女(那由他)",false],["113702","魔法少女(みかげ)",false],["113788","",false]]},{"id":"1139","name":"佐和 月出里","cn":"","title":"バレンタインver.","image":"collection/1139.png","models":[["113900","魔法少女",false],["113902","魔法少女(日本語)",false],["113988","",false]]},{"id":"1143","name":"黒江","cn":"","title":"水着ver.","image":"collection/1143.png","models":[["114300","魔法少女",false],["114388","",false]]},{"id":"1144","name":"ウワサのみこと","cn":"","title":"","image":"collection/1144.png","models":[["114400","魔法少女",false],["114401","",false],["114402","",false],["114403","",false],["114488","",false]]},{"id":"1201","name":"いろはちゃん","cn":"彩羽酱","title":"","image":"collection/1201.png","models":[["120100","魔法少女",false],["120150","アイドル",false],["120151","出涸嵐マナ",false],["120152","未完成いろは",false],["120188","",false]]},{"id":"1202","name":"七海 やちよ","cn":"七海八千代","title":"七夕ver.","image":"collection/1202.png","models":[["120200","魔法少女",false],["120202","七夕",false],["120288","",false]]},{"id":"1203","name":"鶴乃・フェリシア","cn":"","title":"宅配ver.","image":"collection/1203.png","models":[["120300","魔法少女",false],["120301","魔法少女(鶴乃)",false],["120302","魔法少女(フェリシア)",false],["120388","",false]]},{"id":"1209","name":"レナ・かえで","cn":"","title":"水着ver.","image":"collection/1209.png","models":[["120900","魔法少女",false],["120901","魔法少女(レナ)",false],["120902","魔法少女(かえで)",false],["120988","",false]]},{"id":"1210","name":"ももこ・みたま","cn":"","title":"人魚ver.","image":"collection/1210.png","models":[["121000","魔法少女",false],["121001","",false],["121002","",false],["121003","魔法少女(みたま)",false],["121004","魔法少女(ももこ)",false],["121088","",false]]},{"id":"1216","name":"和泉 十七夜","cn":"和泉十七夜","title":"常闇ver.","image":"collection/1216.png","models":[["121600","魔法少女",false],["121688","",false]]},{"id":"1217","name":"八雲 みたま","cn":"八云御魂","title":"常闇ver.","image":"collection/1217.png","models":[["121700","魔法少女",false],["121788","",false]]},{"id":"1301","name":"いろは・やちよ","cn":"彩羽与八千代","title":"決戦ver.","image":"collection/1301.png","models":[["130100","魔法少女",false],["130101","魔法少女(彩羽)",false],["130102","魔法少女(八千代)",false],["130188","",false]]},{"id":"1302","name":"七海 やちよ","cn":"七海八千代","title":"アニメver.","image":"collection/1302.png","models":[["130200","魔法少女",false],["130288","",false],["130289","",false]]},{"id":"1303","name":"ウワサの鶴乃","cn":"谣鹤乃","title":"アニメver.","image":"collection/1303.png","models":[["130300","魔法少女",false],["130388","",false]]},{"id":"1309","name":"水波 レナ","cn":"水波玲奈","title":"アニメver.","image":"collection/1309.png","models":[["130900","魔法少女",false],["130988","",false]]},{"id":"1401","name":"いろは・うい","cn":"","title":"巫女ver.","image":"collection/1401.png","models":[["140100","魔法少女",false],["140101","魔法少女(いろは)",false],["140102","魔法少女(うい)",false],["140188","",false]]},{"id":"1402","name":"七海 やちよ","cn":"七海八千代","title":"おとぎ話ver.","image":"collection/1402.png","models":[["140200","魔法少女",false],["140288","",false]]},{"id":"1501","name":"環 いろは","cn":"环彩羽","title":"アニメver.","image":"collection/1501.png","models":[["150100","魔法少女",false],["150188","",false]]},{"id":"1502","name":"七海 やちよ","cn":"七海八千代","title":"ヒストリアver.","image":"collection/1502.png","models":[["150200","魔法少女",false],["150288","",false]]},{"id":"1601","name":"∞いろは","cn":"","title":"","image":"collection/1601.png","models":[["160100","魔法少女",false],["160188","",false]]},{"id":"1701","name":"無限大いろはちゃん","cn":"","title":"","image":"collection/1701.png","models":[["170100","魔法少女",false],["170188","",false]]},{"id":"1801","name":"いろは・黒江","cn":"","title":"","image":"collection/1801.png","models":[["180100","魔法少女",false],["180101","魔法少女(いろは)",false],["180102","魔法少女(黒江)",false],["180188","魔法少女（Magia Report）",false]]},{"id":"2001","name":"鹿目 まどか","cn":"鹿目圆","title":"","image":"collection/2001.png","models":[["200100","魔法少女",true],["200101","见泷原中学的校服",false],["200102","",false],["200150","冬装",false],["200151","泳装（2021）",false],["200152","パジャマ",false],["200180","",false],["200181","",false],["200188","魔法少女（魔法报告①）",false],["200189","魔法少女(マギレポ②)",false],["200190","魔法少女(マギレポ③)",false],["200191","魔法少女(マギレポ④)",false]]},{"id":"2002","name":"暁美 ほむら","cn":"晓美焰","title":"","image":"collection/2002.png","models":[["200200","魔法少女",false],["200201","見滝原中学校の制服",false],["200253","",false],["200288","",false]]},{"id":"2003","name":"暁美 ほむら","cn":"晓美焰","title":"眼鏡ver.","image":"collection/2003.png","models":[["200300","魔法少女",false],["200301","見滝原中学校の制服",false],["200302","",false],["200350","新年服装",false],["200351","冬装",false],["200352","パジャマ",false],["200353","",false],["200380","",false],["200381","",false],["200382","",false],["200388","魔法少女（魔法报告①）",false],["200389","",false]]},{"id":"2004","name":"美樹 さやか","cn":"美树沙耶香","title":"","image":"collection/2004.png","models":[["200400","魔法少女",false],["200401","見滝原中学校の制服",false],["200450","冬装",false],["200451","泳装（2021）",false],["200452","パジャマ",false],["200453","",false],["200488","魔法少女（魔法报告①）",false],["200489","",false],["200490","",false]]},{"id":"2005","name":"巴 マミ","cn":"巴麻美","title":"","image":"collection/2005.png","models":[["200500","魔法少女",false],["200501","见泷原中学的校服",false],["200550","泳装（2021）",false],["200551","パジャマ",false],["200552","冬装",false],["200553","お正月衣装",false],["200588","魔法少女（魔法报告①）",false],["200589","",false]]},{"id":"2006","name":"佐倉 杏子","cn":"佐仓杏子","title":"","image":"collection/2006.png","models":[["200600","魔法少女",false],["200601","私服",false],["200602","万圣节剧场的服装",false],["200603","",false],["200604","",false],["200650","泳装（2021）",false],["200651","パジャマ",false],["200652","冬装",false],["200653","お正月衣装",false],["200654","",false],["200655","",false],["200688","魔法少女（魔法报告①）",false],["200689","",false],["200690","",false]]},{"id":"2007","name":"百江 なぎさ","cn":"百江渚","title":"","image":"collection/2007.png","models":[["200700","魔法少女",false],["200701","便服",false],["200751","お正月衣装",false],["200788","",false],["200789","",false]]},{"id":"2009","name":"愛生 まばゆ","cn":"爱生眩","title":"","image":"collection/2009.png","models":[["200900","魔法少女",false],["200901","私服",false],["200902","見滝原中学校の制服②",false],["200903","",false],["200904","レコンパンスの制服",false],["200905","白衣",false],["200906","見滝原中学校の制服",false],["200910","",false],["200911","",false],["200912","",false],["200913","",false],["200915","",false],["200916","",false],["200988","",false]]},{"id":"2100","name":"鹿目 まどか","cn":"鹿目圆","title":"晴着ver.","image":"collection/2100.png","models":[["210000","魔法少女",false],["210088","",false]]},{"id":"2101","name":"アルティメットまどか","cn":"究极圆","title":"","image":"collection/2101.png","models":[["210100","魔法少女",false],["210188","",false]]},{"id":"2102","name":"まどか先輩","cn":"圆前辈","title":"","image":"collection/2102.png","models":[["210200","魔法少女",false],["210250","プロデューサー",false],["210251","アイドル衣装",false],["210252","鹿目アロハ",false]]},{"id":"2103","name":"究極まどか先輩","cn":"","title":"","image":"collection/2103.png","models":[["210300","魔法少女",false],["210388","",false]]},{"id":"2104","name":"まどか・いろは","cn":"","title":"","image":"collection/2104.png","models":[["210400","魔法少女",false],["210401","魔法少女(まどか)",false],["210402","魔法少女(いろは)",false],["210488","",false]]},{"id":"2105","name":"鹿目 まどか","cn":"鹿目圆","title":"scene0 ver.","image":"collection/2105.png","models":[["210500","魔法少女",false],["210501","私服",false],["210502","レコンパンスの制服",false],["210588","",false]]},{"id":"2106","name":"鹿目 まどか","cn":"鹿目圆","title":"水着ver.","image":"collection/2106.png","models":[["210600","魔法少女",false],["210688","",false]]},{"id":"2107","name":"まどか先輩・いろはちゃん","cn":"","title":"","image":"collection/2107.png","models":[["210700","魔法少女",false],["210701","魔法少女(まどか先輩)",false],["210702","魔法少女(いろはちゃん)",false],["210788","",false]]},{"id":"2201","name":"悪魔ほむらちゃん","cn":"","title":"","image":"collection/2201.png","models":[["220180","",false],["220188","",false]]},{"id":"2202","name":"悪魔ほむら","cn":"","title":"","image":"collection/2202.png","models":[["220200","魔法少女",false],["220201","見滝原中学校の制服",false],["220288","",false]]},{"id":"2203","name":"暁美 ほむら","cn":"晓美焰","title":"晴着ver.","image":"collection/2203.png","models":[["220300","魔法少女",false],["220350","冬服",false],["220388","",false]]},{"id":"2300","name":"暁美 ほむら","cn":"晓美焰","title":"水着ver.","image":"collection/2300.png","models":[["230000","魔法少女",false],["230088","",false]]},{"id":"2301","name":"暁美 ほむら","cn":"晓美焰","title":"scene0 ver.","image":"collection/2301.png","models":[["230100","魔法少女",false],["230101","私服",false],["230102","レコンパンスの制服",false],["230103","病院服",false],["230104","",false],["230105","",false],["230188","",false]]},{"id":"2400","name":"美樹 さやか","cn":"美树沙耶香","title":"晴着ver.","image":"collection/2400.png","models":[["240000","魔法少女",false],["240088","",false]]},{"id":"2401","name":"美樹 さやか","cn":"美树沙耶香","title":"波乗りver.","image":"collection/2401.png","models":[["240100","魔法少女",false],["240188","",false]]},{"id":"2402","name":"美樹 さやか","cn":"美树沙耶香","title":"scene0 ver.","image":"collection/2402.png","models":[["240200","魔法少女",false],["240201","私服",false],["240202","レコンパンスの制服",false],["240288","",false]]},{"id":"2500","name":"ホーリーマミ","cn":"","title":"","image":"collection/2500.png","models":[["250000","魔法少女",false],["250088","",false]]},{"id":"2501","name":"巴 マミ","cn":"巴麻美","title":"水着ver.","image":"collection/2501.png","models":[["250100","魔法少女",false],["250188","",false]]},{"id":"2502","name":"ホーリーマミ","cn":"","title":"アニメver.","image":"collection/2502.png","models":[["250200","魔法少女",false],["250288","",false]]},{"id":"2503","name":"巴 マミ","cn":"巴麻美","title":"scene0 ver.","image":"collection/2503.png","models":[["250300","魔法少女",false],["250301","私服",false],["250302","レコンパンスの制服",false],["250310","",false],["250311","",false],["250313","",false],["250388","",false]]},{"id":"2600","name":"佐倉 杏子","cn":"佐仓杏子","title":"水着ver.","image":"collection/2600.png","models":[["260000","魔法少女",false],["260088","",false]]},{"id":"2601","name":"佐倉 杏子","cn":"佐仓杏子","title":"scene0 ver.","image":"collection/2601.png","models":[["260100","魔法少女",false],["260101","私服",false],["260102","レコンパンスの制服",false],["260188","",false]]},{"id":"2602","name":"佐倉 杏子","cn":"佐仓杏子","title":"ドッペルver.","image":"collection/2602.png","models":[["260200","魔法少女",false],["260288","",false]]},{"id":"2700","name":"百江 なぎさ","cn":"百江渚","title":"バレンタインver.","image":"collection/2700.png","models":[["270000","魔法少女",false],["270088","",false]]},{"id":"2701","name":"百江 なぎさ","cn":"百江渚","title":"水着ver.","image":"collection/2701.png","models":[["270100","魔法少女",false],["270188","",false]]},{"id":"3001","name":"矢宵 かのこ","cn":"矢宵鹿乃子","title":"","image":"collection/3001.png","models":[["300101","水名女学園の制服",false],["300102","",false],["300150","冬装",false],["300188","",false]]},{"id":"3002","name":"空穂 夏希","cn":"空穗夏希","title":"","image":"collection/3002.png","models":[["300200","魔法少女",false],["300201","参京院教育学園の制服",false],["300202","",false],["300250","万圣节装扮",false],["300251","ハロウィン衣装(2022)",false],["300288","",false]]},{"id":"3003","name":"都 ひなの","cn":"都雏乃","title":"","image":"collection/3003.png","models":[["300300","魔法少女",false],["300301","南凪自由学園の制服",false],["300302","",false],["300350","冬装",false],["300351","泳装（2021）",false],["300388","",false]]},{"id":"3004","name":"美凪 ささら","cn":"美凪纱纱罗","title":"","image":"collection/3004.png","models":[["300400","魔法少女",false],["300401","神浜市立大附属学校の制服",false],["300450","冬服",false],["300488","",false]]},{"id":"3005","name":"常盤 ななか","cn":"常盘七香","title":"","image":"collection/3005.png","models":[["300500","魔法少女",false],["300501","参京院教育学園の制服",false],["300502","",false],["300550","冬装",false],["300588","",false]]},{"id":"3006","name":"木崎 衣美里","cn":"木崎衣美里","title":"","image":"collection/3006.png","models":[["300600","魔法少女",false],["300601","神浜市立大附属学校の制服",false],["300602","",false],["300650","冬装",false],["300651","クリスマス衣装(2019)",false],["300688","",false]]},{"id":"3007","name":"保澄 雫","cn":"保澄雫","title":"","image":"collection/3007.png","models":[["300700","魔法少女",false],["300701","参京院教育学園の制服",false],["300702","",false],["300704","",false],["300750","万圣节扮装",false],["300751","冬装",false],["300788","",false]]},{"id":"3008","name":"志伸 あきら","cn":"志伸晶","title":"","image":"collection/3008.png","models":[["300800","魔法少女",false],["300801","参京院教育学園の制服",false],["300802","",false],["300850","クリスマス衣装(2019)",false],["300888","",false]]},{"id":"3009","name":"胡桃 まなか","cn":"胡桃爱香","title":"","image":"collection/3009.png","models":[["300900","魔法少女",false],["300901","水名女学園の制服",false],["300902","厨师服",false],["300988","",false]]},{"id":"3010","name":"阿見 莉愛","cn":"阿见莉爱","title":"","image":"collection/3010.png","models":[["301000","魔法少女",false],["301001","水名女学園の制服",false],["301050","冬装",false],["301051","水着(2022)",false],["301088","",false]]},{"id":"3011","name":"夏目 かこ","cn":"夏目佳子","title":"","image":"collection/3011.png","models":[["301100","魔法少女",false],["301101","神浜市立大附属学校の制服",false],["301102","",false],["301150","万圣节装扮",false],["301151","水着(2021)",false],["301188","",false]]},{"id":"3012","name":"純 美雨","cn":"纯美雨","title":"","image":"collection/3012.png","models":[["301200","魔法少女",false],["301201","中央学園の制服",false],["301202","",false],["301250","冬装",false],["301288","",false]]},{"id":"3013","name":"伊吹 れいら","cn":"伊吹丽良","title":"","image":"collection/3013.png","models":[["301300","魔法少女",false],["301301","神浜市立大附属学校の制服",false],["301302","",false],["301350","冬装",false],["301388","",false]]},{"id":"3014","name":"桑水 せいか","cn":"桑水清佳","title":"","image":"collection/3014.png","models":[["301400","魔法少女",false],["301401","神滨市立大附属学校的校服",false],["301402","",false],["301488","",false]]},{"id":"3015","name":"相野 みと","cn":"相野未都","title":"","image":"collection/3015.png","models":[["301500","魔法少女",false],["301501","神滨市立大附属学校的校服",false],["301502","",false],["301550","ハロウィン衣装(2022)",false],["301588","",false]]},{"id":"3016","name":"粟根 こころ","cn":"粟根心","title":"","image":"collection/3016.png","models":[["301600","魔法少女",false],["301601","中央学园的校服",false],["301602","户外运动装",false],["301603","",false],["301650","泳装（2021）",false],["301651","冬装",false],["301688","",false]]},{"id":"3017","name":"七瀬 ゆきか","cn":"","title":"","image":"collection/3017.png","models":[["301700","魔法少女",false],["301701","水名女学園の制服",false],["301702","",false],["301788","",false]]},{"id":"3018","name":"更紗 帆奈","cn":"","title":"","image":"collection/3018.png","models":[["301800","魔法少女",false],["301801","水名女学園の制服",false],["301888","",false]]},{"id":"3019","name":"毬子 あやか","cn":"毬子彩花","title":"","image":"collection/3019.png","models":[["301900","魔法少女",false],["301901","中央学園の制服",false],["301902","",false],["301950","万圣节扮装",false],["301951","冬装",false],["301988","",false]]},{"id":"3020","name":"眞尾 ひみか","cn":"真尾日美香","title":"","image":"collection/3020.png","models":[["302000","魔法少女",false],["302001","大东学院的制服",false],["302088","",false]]},{"id":"3021","name":"鈴鹿 さくや","cn":"","title":"","image":"collection/3021.png","models":[["302100","魔法少女",false],["302101","神浜市立大附属学校の制服",false],["302188","",false]]},{"id":"3022","name":"伊並 満","cn":"","title":"","image":"collection/3022.png","models":[["302200","魔法少女",false],["302201","私服",false],["302288","",false]]},{"id":"3023","name":"江利 あいみ","cn":"江利爱实","title":"","image":"collection/3023.png","models":[["302300","魔法少女",false],["302301","中央学园的校服",false],["302302","",false],["302350","冬装",false],["302388","",false]]},{"id":"3024","name":"若菜 つむぎ","cn":"","title":"","image":"collection/3024.png","models":[["302400","魔法少女",false],["302401","水名女学園の制服",false],["302402","",false],["302488","",false]]},{"id":"3025","name":"五十鈴 れん","cn":"五十铃怜","title":"","image":"collection/3025.png","models":[["302500","魔法少女",false],["302501","神滨市立大附属学校的校服",false],["302502","便服",false],["302550","冬装",false],["302551","泳装（2021）",false],["302588","",false]]},{"id":"3026","name":"静海 このは","cn":"","title":"","image":"collection/3026.png","models":[["302600","魔法少女",false],["302601","参京院教育学園の制服",false],["302688","",false]]},{"id":"3027","name":"遊佐 葉月","cn":"游佐叶月","title":"","image":"collection/3027.png","models":[["302700","魔法少女",false],["302701","参京院教育学園の制服",false],["302788","",false]]},{"id":"3028","name":"三栗 あやめ","cn":"三栗菖蒲","title":"","image":"collection/3028.png","models":[["302800","魔法少女",false],["302801","参京院教育学园的校服",false],["302850","水着(2021)",false],["302888","",false]]},{"id":"3029","name":"加賀見 まさら","cn":"加贺见真良","title":"","image":"collection/3029.png","models":[["302900","魔法少女",false],["302901","中央学园的校服",false],["302902","户外运动装",false],["302950","泳装（2021）",false],["302951","冬装",false],["302988","",false]]},{"id":"3030","name":"春名 このみ","cn":"春名木乃美","title":"","image":"collection/3030.png","models":[["303000","魔法少女",false],["303001","神浜市立大附属学校の制服",false],["303050","冬装",false],["303051","クリスマス衣装(2022)",false],["303088","",false]]},{"id":"3031","name":"綾野 梨花","cn":"绫野梨花","title":"","image":"collection/3031.png","models":[["303100","魔法少女",false],["303101","中央学園の制服",false],["303150","冬装",false],["303188","",false]]},{"id":"3032","name":"梢 麻友","cn":"","title":"","image":"collection/3032.png","models":[["303200","魔法少女",false],["303201","水名女学園の制服",false],["303250","水着(2022)",false],["303288","",false]]},{"id":"3033","name":"史乃 沙優希","cn":"","title":"","image":"collection/3033.png","models":[["303300","魔法少女",false],["303301","水名女学園の制服",false],["303350","水着(2020)",false],["303388","魔法少女（Magia Report）",false]]},{"id":"3034","name":"恵 萌花","cn":"","title":"","image":"collection/3034.png","models":[["303400","魔法少女",false],["303401","栄総合学園の制服",false],["303402","",false],["303450","冬装",false],["303488","",false]]},{"id":"3035","name":"千秋 理子","cn":"","title":"","image":"collection/3035.png","models":[["303500","魔法少女",false],["303501","工匠学舎の制服",false],["303502","",false],["303503","",false],["303550","冬装",false],["303551","水着(2022)",false],["303588","",false]]},{"id":"3036","name":"由貴 真里愛","cn":"","title":"","image":"collection/3036.png","models":[["303600","魔法少女",false],["303601","南凪自由学園の制服",false],["303602","",false],["303688","",false]]},{"id":"3037","name":"安名 メル","cn":"安名梅露","title":"","image":"collection/3037.png","models":[["303700","魔法少女",false],["303701","大东学院的制服",false],["303750","冬装",false],["303751","ハロウィン衣装(2020)",false],["303788","",false]]},{"id":"3038","name":"古町 みくら","cn":"","title":"","image":"collection/3038.png","models":[["303800","魔法少女",false],["303801","工匠学舎の制服",false],["303802","",false],["303888","",false]]},{"id":"3039","name":"三穂野 せいら","cn":"","title":"","image":"collection/3039.png","models":[["303900","魔法少女",false],["303901","工匠学舎の制服",false],["303902","",false],["303988","",false]]},{"id":"3040","name":"吉良 てまり","cn":"","title":"","image":"collection/3040.png","models":[["304000","魔法少女",false],["304001","工匠学舎の制服",false],["304050","冬装",false],["304088","",false]]},{"id":"3041","name":"柚希 ほとり","cn":"","title":"","image":"collection/3041.png","models":[["304100","魔法少女",false],["304101","聖リリアンナ学園の制服",false],["304188","",false]]},{"id":"3042","name":"枇々木 めぐる","cn":"","title":"","image":"collection/3042.png","models":[["304200","魔法少女",false],["304201","南凪自由学園の制服",false],["304288","",false]]},{"id":"3043","name":"万年桜のウワサ","cn":"","title":"","image":"collection/3043.png","models":[["304300","魔法少女",false],["304301","南凪自由学園の制服",false],["304302","",false],["304388","",false]]},{"id":"3044","name":"智珠 らんか","cn":"","title":"","image":"collection/3044.png","models":[["304400","魔法少女",false],["304401","栄総合学園の制服",false],["304450","冬装",false],["304488","",false]]},{"id":"3045","name":"柚希 りおん","cn":"","title":"","image":"collection/3045.png","models":[["304500","魔法少女",false],["304501","聖リリアンナ学園の制服",false],["304588","",false]]},{"id":"3046","name":"観鳥 令","cn":"观鸟令","title":"","image":"collection/3046.png","models":[["304600","魔法少女",false],["304601","南凪自由学園の制服",false],["304650","水着(2020)",false],["304651","ハロウィン衣装(2020)",false],["304688","",false],["304689","",false]]},{"id":"3047","name":"青葉 ちか","cn":"","title":"","image":"collection/3047.png","models":[["304700","魔法少女",false],["304701","聖リリアンナ学園の制服",false],["304750","水着(2022)",false],["304780","",false],["304788","",false]]},{"id":"3048","name":"由良 蛍","cn":"","title":"","image":"collection/3048.png","models":[["304800","魔法少女",false],["304801","栄総合学園の制服",false],["304850","冬装",false],["304888","",false]]},{"id":"3049","name":"雪野 かなえ","cn":"雪野加奈惠","title":"","image":"collection/3049.png","models":[["304900","魔法少女",false],["304901","栄総合学園の制服",false],["304988","",false]]},{"id":"3050","name":"香春 ゆうな","cn":"","title":"","image":"collection/3050.png","models":[["305000","魔法少女",false],["305001","聖リリアンナ学園の制服",false],["305050","冬装",false],["305088","",false]]},{"id":"3051","name":"飾利 潤","cn":"","title":"","image":"collection/3051.png","models":[["305100","魔法少女",false],["305101","大東学院の制服",false],["305188","",false]]},{"id":"3052","name":"アシュリー・テイラー","cn":"","title":"","image":"collection/3052.png","models":[["305200","魔法少女",false],["305201","工匠学舎の制服",false],["305202","",false],["305250","",false],["305251","水着(2022)",false],["305288","",false]]},{"id":"3053","name":"牧野 郁美","cn":"牧野郁美","title":"","image":"collection/3053.png","models":[["305300","魔法少女",false],["305301","便服",false],["305302","女仆装",false],["305303","",false],["305350","水着(2020)",false],["305388","",false]]},{"id":"3054","name":"三輪 みつね","cn":"","title":"","image":"collection/3054.png","models":[["305400","魔法少女",false],["305401","私服",false],["305402","",false],["305488","",false]]},{"id":"3055","name":"桐野 紗枝","cn":"","title":"","image":"collection/3055.png","models":[["305500","魔法少女",false],["305501","南凪自由学園の制服",false],["305588","",false]]},{"id":"3056","name":"水樹 塁","cn":"","title":"","image":"collection/3056.png","models":[["305600","魔法少女",false],["305601","工匠学舎の制服",false],["305688","",false]]},{"id":"3057","name":"真井 あかり","cn":"","title":"","image":"collection/3057.png","models":[["305700","魔法少女",false],["305701","栄総合学園の制服",false],["305750","冬装",false],["305788","",false]]},{"id":"3058","name":"南津 涼子","cn":"","title":"","image":"collection/3058.png","models":[["305800","魔法少女",false],["305801","南凪自由学園の制服",false],["305850","水着(2022)",false],["305888","",false]]},{"id":"3059","name":"入名 クシュ","cn":"","title":"","image":"collection/3059.png","models":[["305900","魔法少女",false],["305901","聖リリアンナ学園の制服",false],["305902","",false],["305950","クリスマス衣装(2022)",false],["305988","",false]]},{"id":"3501","name":"梨花・れん","cn":"","title":"クリスマスver.","image":"collection/3501.png","models":[["350100","魔法少女",false],["350101","魔法少女(梨花)",false],["350102","魔法少女(れん)",false],["350188","",false]]},{"id":"3502","name":"万年桜のウワサ","cn":"","title":"水着ver.","image":"collection/3502.png","models":[["350200","魔法少女",false],["350288","",false]]},{"id":"3503","name":"このは・葉月","cn":"","title":"","image":"collection/3503.png","models":[["350300","魔法少女",false],["350301","魔法少女(このは)",false],["350302","魔法少女(葉月)",false],["350303","魔法少女(あやめ)",false],["350388","",false]]},{"id":"3504","name":"まさら・こころ","cn":"","title":"花嫁ver.","image":"collection/3504.png","models":[["350400","魔法少女",false],["350401","魔法少女(まさら)",false],["350402","魔法少女(こころ)",false],["350488","",false]]},{"id":"3505","name":"れいら・せいか","cn":"","title":"","image":"collection/3505.png","models":[["350500","魔法少女",false],["350501","魔法少女(れいら)",false],["350502","魔法少女(せいか)",false],["350503","魔法少女(みと)",false],["350588","",false]]},{"id":"3900","name":"黒","cn":"黑","title":"","image":"collection/3900.png","models":[["390000","魔法少女",false],["390088","",false]]},{"id":"3901","name":"ユゥ","cn":"","title":"","image":"collection/3901.png","models":[["390100","魔法少女",false],["390188","魔法少女（Magia Report）",false]]},{"id":"3902","name":"シィ","cn":"","title":"","image":"collection/3902.png","models":[["390200","魔法少女",false],["390201","制服",false],["390288","魔法少女（Magia Report）",false]]},{"id":"4001","name":"美国 織莉子","cn":"美国织莉子","title":"","image":"collection/4001.png","models":[["400100","魔法少女",false],["400101","白羽女学院の制服",false],["400102","",false],["400103","",false],["400188","",false]]},{"id":"4002","name":"呉 キリカ","cn":"吴纪里香","title":"","image":"collection/4002.png","models":[["400200","魔法少女",false],["400201","系领带的衬衫与粉色裙子",false],["400202","",false],["400203","",false],["400288","",false]]},{"id":"4003","name":"千歳 ゆま","cn":"千岁由麻","title":"","image":"collection/4003.png","models":[["400300","魔法少女",false],["400301","クラシカルなワンピース",false],["400302","",false],["400388","",false]]},{"id":"4004","name":"美国 織莉子","cn":"美国织莉子","title":"ver.Final","image":"collection/4004.png","models":[["400400","魔法少女",false],["400488","",false]]},{"id":"4011","name":"かずみ","cn":"","title":"","image":"collection/4011.png","models":[["401100","魔法少女",false],["401101","私服",false],["401102","",false],["401103","",false],["401104","",false],["401105","",false],["401106","",false],["401188","",false]]},{"id":"4012","name":"御崎 海香","cn":"御崎海香","title":"","image":"collection/4012.png","models":[["401200","魔法少女",false],["401201","制服",false],["401288","",false]]},{"id":"4013","name":"牧 カオル","cn":"牧薰","title":"","image":"collection/4013.png","models":[["401300","魔法少女",false],["401301","制服",false],["401388","",false]]},{"id":"4014","name":"昴 かずみ","cn":"","title":"","image":"collection/4014.png","models":[["401400","魔法少女",false],["401401","私服",false],["401488","",false]]},{"id":"4021","name":"タルト","cn":"","title":"","image":"collection/4021.png","models":[["402100","魔法少女",false],["402101","旅の衣装",false],["402150","聖乙女学園の制服",false],["402188","",false]]},{"id":"4022","name":"リズ","cn":"","title":"","image":"collection/4022.png","models":[["402200","魔法少女",false],["402201","旅の衣装",false],["402250","聖乙女学園の制服",false],["402288","",false]]},{"id":"4023","name":"メリッサ","cn":"梅丽莎","title":"","image":"collection/4023.png","models":[["402300","魔法少女",false],["402301","连衫围裙",false],["402350","聖乙女学園の制服",false],["402388","",false]]},{"id":"4024","name":"ミヌゥ","cn":"","title":"","image":"collection/4024.png","models":[["402400","魔法少女",false],["402401","魔法少女(マスクなし)",false],["402450","聖乙女学園の制服",false],["402488","",false]]},{"id":"4025","name":"コルボー","cn":"","title":"","image":"collection/4025.png","models":[["402500","魔法少女",false],["402501","魔法少女(マスクなし)",false],["402588","",false]]},{"id":"4026","name":"エリザ","cn":"","title":"","image":"collection/4026.png","models":[["402600","魔法少女",false],["402601","ドラゴン騎士団の旅装",false],["402650","聖乙女学園の制服",false],["402688","",false]]},{"id":"4027","name":"ラピヌ","cn":"","title":"","image":"collection/4027.png","models":[["402700","魔法少女",false],["402701","魔法少女(マスクなし)",false],["402788","",false]]},{"id":"4028","name":"タルト","cn":"","title":"ver.Final","image":"collection/4028.png","models":[["402800","魔法少女",false],["402888","",false]]},{"id":"4029","name":"ペレネル","cn":"","title":"","image":"collection/4029.png","models":[["402900","魔法少女",false],["402901","旅の衣装",false],["402988","",false]]},{"id":"4031","name":"天乃 鈴音","cn":"天乃铃音","title":"","image":"collection/4031.png","models":[["403100","魔法少女",false],["403101","茜咲中学的制服",false],["403102","",false],["403103","",false],["403188","",false]]},{"id":"4032","name":"日向 茉莉","cn":"","title":"","image":"collection/4032.png","models":[["403200","魔法少女",false],["403201","茜ヶ咲中学校の制服",false],["403288","",false]]},{"id":"4033","name":"成見 亜里紗","cn":"成见亚里纱","title":"","image":"collection/4033.png","models":[["403300","魔法少女",false],["403301","茜咲中学的制服",false],["403388","",false]]},{"id":"4034","name":"詩音 千里","cn":"诗音千里","title":"","image":"collection/4034.png","models":[["403400","魔法少女",false],["403401","茜咲中学的制服",false],["403402","",false],["403488","",false]]},{"id":"4035","name":"奏 遥香","cn":"","title":"","image":"collection/4035.png","models":[["403500","魔法少女",false],["403501","茜ヶ咲中学校の制服",false],["403588","",false]]},{"id":"4036","name":"美琴 椿","cn":"","title":"","image":"collection/4036.png","models":[["403600","魔法少女",false],["403601","私服",false],["403688","",false]]},{"id":"4041","name":"戦場ヶ原 ひたぎ","cn":"","title":"","image":"collection/4041.png","models":[["404100","魔法少女",false],["404101","私立直江津高校の制服",false]]},{"id":"4042","name":"八九寺 真宵","cn":"","title":"","image":"collection/4042.png","models":[["404200","魔法少女",false],["404201","私服",false]]},{"id":"4043","name":"神原 駿河","cn":"","title":"","image":"collection/4043.png","models":[["404300","魔法少女",false],["404301","私立直江津高校の制服",false]]},{"id":"4044","name":"千石 撫子","cn":"","title":"","image":"collection/4044.png","models":[["404400","魔法少女",false],["404401","公立七百一中学校の制服",false]]},{"id":"4045","name":"羽川 翼","cn":"","title":"","image":"collection/4045.png","models":[["404500","魔法少女",false],["404501","私立直江津高校の制服",false]]},{"id":"4046","name":"忍野 忍","cn":"","title":"","image":"collection/4046.png","models":[["404600","魔法少女",false],["404601","私服",false]]},{"id":"4051","name":"高町 なのは","cn":"","title":"","image":"collection/4051.png","models":[["405100","魔法少女",false],["405101","私服",false]]},{"id":"4052","name":"フェイト","cn":"","title":"","image":"collection/4052.png","models":[["405200","魔法少女",false],["405201","私服",false]]},{"id":"4053","name":"八神 はやて","cn":"","title":"","image":"collection/4053.png","models":[["405300","魔法少女",false],["405301","私服",false],["405302","",false]]},{"id":"4061","name":"錦木 千束","cn":"","title":"","image":"collection/4061.png","models":[["406100","魔法少女",false],["406101","制服",false]]},{"id":"4062","name":"井ノ上 たきな","cn":"","title":"","image":"collection/4062.png","models":[["406200","魔法少女",false],["406201","制服",false]]},{"id":"4121","name":"イザボー","cn":"","title":"魔女ver.","image":"collection/4121.png","models":[["412100","魔法少女",false],["412102","",false],["412103","ドレス(少女時代)",false],["412188","",false]]},{"id":"4122","name":"イザボー","cn":"","title":"","image":"collection/4122.png","models":[["412200","魔法少女",false],["412201","ドレス",false],["412288","",false]]}]
 const data=new Map(rows.map(r=>[r.id,r]))
 const viewKey='magia_display_only'
 let displayOnly='',urls=[],expanded=false
 const expansion=mgStagePacks.ready('5').then(ok=>expanded=ok)
 const cookie='magia_prologue_103401'
 const read=k=>document.cookie.split('; ').find(s=>s.startsWith(k+'='))?.slice(k.length+1)
 const save=(k,v)=>{document.cookie=k+'='+v+'; Path=/magica/; SameSite=Strict; Max-Age=31536000'}
 if(read(cookie)==='seen')localStorage.setItem('watchPuellaHistoriaPrologue','true')
 window.rememberIntro=()=>save(cookie,'seen')
 let observer,host,active='',requested='101450',engine,actor,seq=0,tap=0
 displayOnly=data.has(read(viewKey))?read(viewKey):''
 const first=cid=>{const list=data.get(cid)?.models||[];const m=list.find(x=>x[2])||list[0];return m?m[0]:''}
 const available=cid=>data.get(cid)?.models?.filter(m=>m[2]||expanded).map(m=>m[0])||[]
 function clearUrls(list){for(const u of list.splice(0))URL.revokeObjectURL(u)}
 let partner=null,partnerUrls=[],wanted='',offset=-60
 const pairs=new Map()
 function companion(id){
   if(!id.endsWith('00'))return ''
   const cid=id.slice(0,4),sub=String(pairs.get(id)||window.iosGame?.companion?.(cid)||'')
   return /^\d{6}$/.test(sub)&&sub!==id&&available(sub.slice(0,4)).includes(sub)?sub:''
 }
 function removePartner(){
   if(!partner)return
   engine.stage.removeChild(partner)
   partner.destroy({children:true,texture:!!partnerUrls.length,baseTexture:!!partnerUrls.length})
   partner=null;clearUrls(partnerUrls)
 }
 function resize(){
   if(!host?.isConnected||!actor)return
   const w=host.clientWidth,h=host.clientHeight
   if(!w||!h)return
   engine.renderer.resize(w,h)
   actor.scale.set(h*1.76*mgTalk.pref.scale/100/actor.internalModel.height)
   const center=w*(.5+mgTalk.pref.shift/100)
   actor.position.set(center,-h*.065)
   if(partner){
    partner.scale.set(h*1.76*mgTalk.pref.scale/100/partner.internalModel.height)
    const dx=Math.sign(offset||-1)*Math.min(w*.23,h*.245)
    actor.position.x=center-dx
    partner.position.set(center+dx,-h*.065)
   }
 }
 function portrait(){
   const cid=active.slice(0,4),card=roster[cid]?.card
   const image=card?'resource/image_native/card/image/card_'+card+'_m.png':data.get(cid).image
   host.style.background='center / contain no-repeat url(/magica/'+image+')'
   host.dataset.render='portrait'
 }
 let pending=null
 function inHome(){
   return host?.isConnected && document.querySelector('#MyPage .live2dArea')===host &&
    !document.getElementById('magiaStory') && location.hash.split('?')[0]==='#/MyPage'
 }
 window.homeVoiceStop=()=>{
   pending=null
   if(host?.isConnected)mgTalk.stop()
 }
 function deliver(){
   if(!pending||!inHome()||pending.model!==active)return
   if(host.dataset.render!=='portrait'&&actor?.outfit!==active)return
   const event=pending
   pending=null
   if(mgTalk.fromGame(event.voice,event.source)){
     if(event.source!=='greeting')host.dataset.reactions=String(++tap)
   }
 }
 window.homeVoice=(voice,source,id)=>{
   if(!inHome()||typeof voice!=='string'||!/^vo_char_\d{4}_\d{2}_\d{2}$/.test(voice))return
   if(displayOnly){
     if(source==='touch'&&host.dataset.pending!=='yes'){
       mgTalk.say();host.dataset.reactions=String(++tap)
     }
     return
   }
   if(voice.slice(8,12)!==active.slice(0,4))return
   if(id!=null&&String(id).slice(0,4)!==active.slice(0,4))return
   pending={voice,source,model:active}
   if(host.dataset.pending!=='yes')deliver()
 }
 window.openTalk=()=>{pending=null;mgTalk.panel()}
 async function mount(id){
   const target=document.querySelector('#MyPage .live2dArea')
   if(!target||!id||!available(id.slice(0,4)).includes(id))return
   const button=document.querySelector('#MyPage #live2dBtn')
   if(button){
    if(!button.dataset.normalWear)button.dataset.normalWear=button.classList.contains('off')?'off':'on'
    button.classList.toggle('off',displayOnly?outfits().length<2:button.dataset.normalWear==='off')
   }
   const sub=companion(id)
   if(host===target&&active===id&&wanted===sub&&(target.dataset.render==='live'||target.dataset.pending==='yes')){
     if(target.dataset.pending!=='yes')resize()
     return
   }
   wanted=sub;delete target.dataset.partner
   const request=++seq
   observer?.disconnect()
   if(host!==target){host=target;tap=0;engine?.view.remove()}
   pending=null;host.dataset.pending='yes'
   mgTalk.stop();active=id;host.dataset.outfit=id
   mgTalk.attach({actor:()=>actor?.outfit===active?actor:null,host:()=>host,id:()=>active,layout:resize})
   // 切换期间保留旧视图（引擎停止即可），失败才切立绘（见 catch）；成功切换不闪立绘
   engine?.stop()
   const tmp=[]
   try{
     if(!engine){
       PIXI.live2d.config.sound=false
       engine=new PIXI.Application({backgroundAlpha:0,resolution:Math.min(1.5,devicePixelRatio),autoDensity:true,antialias:true})
       engine.view.style.cssText='position:absolute;left:0;top:0;pointer-events:none;background:transparent'
       engine.view.addEventListener('webglcontextlost',()=>{engine.view.remove();portrait()})
       addEventListener('resize',resize)
       new MutationObserver(()=>{
         if(host&&!host.isConnected){
           ++seq;pending=null
           host=null;wanted='';engine.stop();mgTalk.stop()
           removePartner()
         }else if(!host&&gameModel&&!document.getElementById('magiaStory')&&location.hash.split('?')[0]==='#/MyPage'&&document.querySelector('#MyPage .live2dArea')){
           // 从背景设置等页面返回主页：重建看板场景（与安卓/国服页面返回时重建一致）
           restore()
         }
       }).observe(document.body,{childList:true,subtree:true})
     }
     if(partner?.outfit!==sub)removePartner()
     if(actor?.outfit!==id){
       const valid=()=>seq===request&&target.isConnected
       const remote=!mgLocalModels.has(id)
       const src=remote?await mgStagePacks.model(id,tmp,valid):mgStagePacks.local(id)
       if(!valid())return
       if(!src)throw Error('扩展模型不可用')
       const next=await PIXI.live2d.Live2DModel.from(src,{autoInteract:false,motionPreload:'IDLE'})
       if(!valid()){next.destroy({children:true,texture:remote,baseTexture:remote});return}
       if(actor){engine.stage.removeChild(actor);actor.destroy({children:true,texture:!!urls.length,baseTexture:!!urls.length})}
       clearUrls(urls);urls=tmp.splice(0)
       actor=next;actor.outfit=id;actor.anchor.set(.5,0)
       engine.stage.addChild(actor)
     }
     if(sub&&!partner){
       const valid=()=>seq===request&&target.isConnected
       const remote=!mgLocalModels.has(sub)
       try{
         const src=remote?await mgStagePacks.model(sub,tmp,valid):mgStagePacks.local(sub)
         if(!valid())return
         if(!src)throw Error('副模型缺失')
         const next=await PIXI.live2d.Live2DModel.from(src,{autoInteract:false,motionPreload:'IDLE'})
         if(!valid()){next.destroy({children:true,texture:remote,baseTexture:remote});return}
         partner=next;partner.outfit=sub;partner.anchor.set(.5,0)
         partnerUrls=tmp.splice(0)
         engine.stage.addChildAt(partner,0)
       }catch(e){
         if(!valid())return
         wanted=''
         iosGame.notice('副模型读取失败，请检查 Live2D 资源包')
       }
     }
     if(partner)target.dataset.partner=partner.outfit
     host.prepend(engine.view)
     observer=new ResizeObserver(resize)
     observer.observe(host)
     resize()
     engine.start()
     engine.renderer.render(engine.stage)
     host.style.background='none'
     host.dataset.render='live'
   }catch(e){console.warn('Live2D',String(e));if(request===seq){engine?.view.remove();portrait();window.iosGame?.notice('模型读取失败，请校验 Live2D 资源包或切换服装')}}
   finally{clearUrls(tmp);if(request===seq){delete target.dataset.pending;deliver()}}
 }
 function outfits(){return available(requested.slice(0,4))}
 function key(){return 'magia_fit_'+requested.slice(0,4)}
 function standard(){return outfits().includes(requested)?requested:outfits()[0]}
 function restore(){
   const chosen=read(key())||read('magia_home_outfit')
   mount(outfits().includes(chosen)?chosen:standard())
 }
 let gameModel=''
 window.homeCharacter=info=>{
   const incoming=String(info.id)
   if(/^\d{6}$/.test(info.subId)&&String(info.subId)!==incoming){
    pairs.set(incoming,String(info.subId))
    offset=Number(info.subX)||-60
   }else if(!pairs.has(incoming))offset=-60
   if(info.key==='idle'&&!displayOnly&&incoming.slice(0,4)===gameModel.slice(0,4)&&inHome()){
    window.mgHome.gameOutfit(incoming)
    return
   }
   gameModel=incoming
   requested=displayOnly?first(displayOnly):gameModel
   if(!data.has(requested.slice(0,4)))return
   if(!available(requested.slice(0,4)).length)expansion.then(()=>{if(!expanded){requested=gameModel;displayOnly='';restore()}})
   restore()
   if(!displayOnly&&info.key&&info.key!=='idle')window.homeVoice(info.key,'greeting',gameModel)
 }
 expansion.then(()=>{if(expanded&&gameModel)restore()})
 function dress(id){
   if(!host?.isConnected||!outfits().includes(id))return
   save(key(),id);mount(id)
   const label=data.get(id.slice(0,4)).models.find(m=>m[0]===id)?.[1]
   iosGame.notice((label||'服装 '+id.slice(4))+' · '+(outfits().indexOf(id)+1)+' / '+outfits().length)
 }
 window.mgHome={
  get preview(){return !!displayOnly},
  rows,available,expansion,get selected(){return active.slice(0,4)},get outfit(){return active},
  async select(cid,leader,owned){
   if(!data.has(cid))return
   await expansion
   if(!available(cid).length)throw Error('请先在资源管理安装 Live2D 包')
   const previous=displayOnly
   displayOnly=owned?'':cid
   save(viewKey,displayOnly)
   if(owned&&cid!==leader){
    try{await iosGame.leader(cid)}catch(e){displayOnly=previous;save(viewKey,previous);throw e}
    return
   }
   requested=owned?(gameModel||first(cid)):first(cid)
   restore()
  },
  // MyPage owns the selection, the list order and the userLive2d/set request.
  gameOutfit(id){
   if(!inHome()||!/^\d{6}$/.test(String(id)))return
   id=String(id)
   if(id.slice(0,4)!==gameModel.slice(0,4))return
   if(!available(id.slice(0,4)).includes(id)){
    iosGame.notice('该服装的模型尚未安装')
    return
   }
   displayOnly=''
   save(viewKey,'')
   requested=gameModel=id
   save(key(),'')
   save('magia_home_outfit','')
   mount(id)
  },dress
 }
 window.changeOutfit=()=>{const ids=outfits();dress(ids[(ids.indexOf(active)+1)%ids.length])}
 window.resetOutfit=()=>dress(standard())
})()

;(function(){
 function panel(title){
  document.getElementById('mgPanel')?.remove()
  const box=document.createElement('section')
  box.id='mgPanel'
  box.style.cssText='position:fixed;inset:0;z-index:2147483647;background:#190e2c91;display:grid;place-items:center;pointer-events:auto'
  box.innerHTML=`<style>
  #mgPanel *{position:static;font:18px system-ui;color:#53334b;box-sizing:border-box;white-space:normal;text-align:center;pointer-events:auto}
  #mgPanel article{width:77vw;height:84vh;background:#fffaf1;border:3px solid #d9b27c;border-radius:22px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 12px 32px #1d002659}
  #mgPanel header{display:flex;align-items:center;justify-content:space-between;background:#633653;padding:12px 20px;color:white}
  #mgPanel strong{font-size:23px;font-weight:600;color:white}
  #mgPanel button{padding:10px 17px;background:white;border:1px solid #ccaf87;border-radius:24px;touch-action:manipulation}
  #mgPanel input{width:40%;height:40px;user-select:text;-webkit-user-select:text;border-radius:28px;background:white;border:0}
  #mgPanel main{height:100%;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;padding:16px 24px}
  #mgPanel main.grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;align-content:start}
  #mgPanel main.grid button{padding:9px 2px;height:138px;min-height:138px;border-radius:14px;line-height:1.1}
  #mgPanel main.grid img{display:block;width:68px;height:68px;border-radius:50%;margin:0 auto 5px}
  #mgPanel main.grid .picked,#mgPanel button.primary{background:#a13468;color:white}
  #mgPanel main.grid small{display:block;color:inherit;font-size:14px;margin-top:4px}
  #mgPanel p{margin:18px;line-height:1.5}
  #mgPanel main:not(.grid) button{margin:8px}
  #mgPanel button:disabled{opacity:.45}
  </style><article><header><strong></strong><button>关闭</button></header><main></main></article>`
  box.querySelector('strong').textContent=title
  box.querySelector('button').onclick=()=>box.remove()
  for(const t of ['touchstart','touchend','touchmove','click'])box.addEventListener(t,e=>e.stopPropagation())
  document.body.append(box)
  return box
 }
 window.pickHome=(wardrobeOnly=false)=>{
  const box=panel('看板角色'),grid=box.querySelector('main'),search=document.createElement('input')
  const state=iosGame.state(),owned=new Set(state.userCharaList.map(a=>String(a.charaId)))
  const leader=String(state.userCharaList.find(a=>a.userCardId===state.gameUser.leaderId)?.charaId)
  const current=mgHome.selected||leader
  const rows=mgHome.rows.slice().sort((a,b)=>Number(b.id===current)-Number(a.id===current)||Number(b.id===leader)-Number(a.id===leader)||a.id.localeCompare(b.id))
  search.placeholder='搜索姓名、角色或服装编号'
  box.querySelector('strong').after(search)
  const bar=document.createElement('nav')
  bar.innerHTML='<button class="wardrobe">当前服装</button><button class="filter">全部角色</button><small></small>'
  grid.before(bar)
  const style=document.createElement('style')
  style.textContent=`#mgPanel nav{display:flex;gap:10px;align-items:center;padding:8px 18px;border-bottom:1px solid #ebd8cd}
  #mgPanel nav button{padding:6px 14px;font-size:16px}
  #mgPanel nav small{flex:1;text-align:right;font-size:14px}
  #mgPanel main{min-height:0;flex:1;overflow-y:auto}
  #mgPanel main.grid button{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px}
  #mgPanel main.grid button small{font-size:13px}
  #mgPanel main.suits{display:grid;grid-template-columns:1fr 1fr;align-content:start;gap:8px}
  #mgPanel main.suits button{margin:0;padding:9px;border-radius:13px;font-size:16px}
  #mgPanel main.suits small{display:block;color:inherit;font-size:13px}
  @media(max-width:740px){#mgPanel article{width:90vw;height:94vh}#mgPanel main.grid{grid-template-columns:repeat(4,minmax(0,1fr))}#mgPanel nav small{font-size:12px}}`
  box.append(style)
  let mode=0,suits=wardrobeOnly===true,changing=false
  const filter=bar.querySelector('.filter'),wardrobe=bar.querySelector('.wardrobe'),note=bar.querySelector('small')
  const clean=s=>s.replace(/\s/g,'').toLowerCase()
  function draw(){
   if(changing||!box.isConnected)return
   grid.replaceChildren();grid.scrollTop=0
   search.hidden=filter.hidden=suits
   wardrobe.textContent=suits?'返回角色':'当前服装'
   grid.className=suits?'suits':'grid'
   const keyword=clean(search.value)
   if(suits){
    const r=rows.find(x=>x.id===current)
    if(!r)return
    note.textContent=(r.cn||r.name)+' · 灰色服装需安装 Live2D 包'
    for(const [id,label,local] of r.models){
     const b=document.createElement('button'),sub=document.createElement('small')
     b.disabled=!mgHome.available(current).includes(id)
     if(mgHome.outfit===id)b.className='primary'
     sub.textContent=id+' · '+(local?'内置':b.disabled?'未安装':'扩展')
     b.append(label||'服装 '+id.slice(4),sub)
     b.onclick=()=>{mgHome.dress(id);box.remove()}
     grid.append(b)
    }
    return
   }
   for(const r of rows){
    const id=r.id,has=owned.has(id)
    if((mode===1&&!has)||(mode===2&&has))continue
    const name=r.cn||roster[id]?.name||r.name
    if(!clean([id,name,r.name,r.title,...r.models.map(m=>m[0])].join(' ')).includes(keyword))continue
    const item=document.createElement('button'),avatar=document.createElement('img'),sub=document.createElement('small')
    item.dataset.cid=id;avatar.loading='lazy';avatar.src='/magica/'+r.image
    sub.textContent=(id===current?'当前看板':id===leader?'存档队长':has?'已持有':'仅展示')+' · '+mgHome.available(id).length+' 套'
    item.append(avatar,name,sub)
    if(id===current)item.className='picked'
    item.onclick=async()=>{
     if(changing)return
     if(id===current){suits=true;draw();return}
     changing=true
     try{await mgHome.select(id,leader,has);box.remove();if(!has)iosGame.notice('仅更换看板展示，队长不变')}
     catch(e){changing=false;iosGame.notice(e.message||String(e));draw()}
    }
    grid.append(item)
   }
   note.textContent=grid.children.length+' 人 · 仅展示不改变队长'
   if(!grid.children.length)grid.textContent='没有匹配的角色'
  }
  wardrobe.onclick=()=>{suits=!suits;draw()}
  filter.onclick=()=>{mode=(mode+1)%3;filter.textContent=['全部角色','已持有','仅展示'][mode];draw()}
  search.oninput=draw;draw();mgHome.expansion.then(draw)
 }
 window.manageSaves=async()=>{
   const box=panel('存档管理'),body=box.querySelector('main')
   try{
    await iosGame.flush()
    const date=await iosGame.info()
    body.innerHTML='<p>当前游戏进度会自动保存在本机。卸载应用会丢失数据。<br>手动备份只有一个位置，服装和序章标记单独记录。</p><p></p><button>保存手动备份</button><button>恢复手动备份</button>'
    body.querySelectorAll('p')[1].textContent=date?'上次备份  '+date:'还没有手动备份'
    const [save,restore]=body.querySelectorAll('button')
    restore.disabled=!date
    const modes=document.createElement('div')
    modes.innerHTML='<p>关卡支援 · 更改后返回主页。仅对允许该模式的关卡生效。</p>'
    body.append(modes)
    for(const [id,name] of [['normal','默认支援'],['own','加入我的支援'],['solo','优先无支援']]){
      const option=document.createElement('button')
      option.textContent=name
      option.disabled=id===iosGame.support
      option.setAttribute('aria-pressed',String(option.disabled))
      if(option.disabled)option.className='primary'
      option.onclick=run(option,()=>iosGame.setSupport(id))
      modes.append(option)
    }
    function run(btn,action,question){
     return async()=>{
      if(question&&!btn.dataset.confirm){btn.dataset.confirm='yes';btn.className='primary';btn.textContent=question;return}
      for(const button of body.querySelectorAll('button'))button.disabled=true
      try{await action();box.remove()}catch(e){box.remove();iosGame.notice(e.message||String(e))}
     }
    }
    save.onclick=run(save,iosGame.backup,date?'确认覆盖旧备份':'')
    restore.onclick=run(restore,iosGame.restore,'确认用备份替换当前进度')
   }catch(e){body.textContent='无法读取存档，请勿卸载应用。'}
 }
})()

window.clientHTML="<!DOCTYPE html>\n<html lang=\"ja\">\n<head>\n\t<meta charset=\"UTF-8\">\n\t<title>totentanz</title>\n\t<meta id=\"viewport\" name=\"viewport\" content=\"width=1024, user-scalable=no\" />\n\t<meta name=\"format-detection\" content=\"email=no,telephone=no\" />\n\t<meta name=\"mobile-web-app-capable\" content=\"yes\" />\n\n\t<link rel=\"stylesheet\" href=\"/magica/css/_common/sanitize.css?a18a3e0afb8777ef5251960618022212\">\n\t<link rel=\"stylesheet\" href=\"/magica/css/_common/common.css?c2f6524df9c6077860100939b29d326e\">\n\t<link rel=\"stylesheet\" href=\"/magica/css/_common/base.css?53451d6453fdb459990f6411f180b6e6\">\n\t<link rel=\"stylesheet\" href=\"/magica/css/_common/fonts.css?c555d17f4d8144734457f728a281d27d\">\n\n\t<script type=\"text/javascript\" charset=\"utf-8\" src=\"/magica/js/system/replacement.js?5ba48e0b781949b2b32009f6ebae149d\" id=\"replaceTag\"></script>\n\n\t<script type=\"text/javascript\" charset=\"utf-8\" src=\"/magica/js/libs/jquery-3.7.1.min.js?2c872dbe60f4ba70fb85356113d8b35e\"></script>\n\n\t<script type=\"text/javascript\" charset=\"utf-8\" src=\"/magica/js/libs/require.js?e597aa9d3fca70da0224a114667495f5\"></script>\n\t<script type=\"text/javascript\" charset=\"utf-8\" src=\"/magica/js/_common/baseConfig.js?a96d0905f4c6436b924cdb4a984e6b40\"></script>\n\t<script type=\"text/javascript\" charset=\"utf-8\" src=\"/magica/js/_common/base.js?06cb99d35cbf8b10e48e265a94d63a41\"></script>\n\n\t<style id=\"headStyle\"></style>\n</head>\n\n<body aria-hidden=\"true\">\n\n\t<div id=\"ready\" class=\"\">.</div>\n\t<div class='debug'></div>\n\n\t<!-- ローディング -->\n\t<div id=\"loading\">\n\t\t<p></p>\n\t</div>\n\n\t<div id=\"tapBlock\"></div>\n\t<div id=\"forceTapBlock\"></div>\n\n\t<div id=\"popupArea\">\n\t\t<div id=\"popupCurtain\"></div>\n\t</div>\n\n\t<div id=\"overlapContainer\">\n\t\t<div id=\"curtain\"></div>\n\t</div>\n\n\t<!-- Android、ポップアップした時のクリック壁の為に -->\n\t<div id=\"AndroidLinkStop\"></div>\n\n\t<!-- Toast notification -->\n\t<div id=\"toastPushArea\"></div>\n\n\t<!-- コンテンツ領域 -->\n\t<div id=\"baseContainer\">\n\t\t<div id=\"tutorialContainer\">\n\t\t\t<div class=\"iPhoneXcoverWrap1\"></div>\n\t\t\t<div class=\"iPhoneXcoverWrap2\"></div>\n\t\t\t<div class=\"iPhoneXcoverWrap3\"></div>\n\t\t\t<div class=\"bgWrap\"></div>\n\t\t\t<div class=\"overlayWrap\"></div>\n\t\t\t<div class=\"arrowWrap\"></div>\n\t\t\t<div class=\"arrow2Wrap\"></div>\n\t\t\t<div class=\"textWrap\"></div>\n\t\t</div>\n\t\t<div id=\"mainContent\"></div>\n\t\t<div id=\"globalMenuContainer\"></div>\n\t</div>\n\n\t<!-- ポップアップテンプレート -->\n\t<script id=\"popupTemp\" type=\"text/template\">\n\t\t<div class=\"popupInner\">\n\t\t\t<% if(model.canClose) { %>\n\t\t\t\t<span class=\"closeDefault popupCloseBtn se_cancel TE\"></span>\n\t\t\t<% } %>\n\t\t\t<% if(model.title) { %>\n\t\t\t\t<p id=\"popupInfoDetailTitle\" class=\"popupTitle common_title\"><%= model.title %></p>\n\t\t\t<% } %>\n\n\t\t\t<div class=\"popupTextArea\">\n\t\t\t\t<%= model.content %>\n\t\t\t</div>\n\t\t\t<% if(model.closeBtnText || model.decideBtnText){ %>\n\t\t\t<table class=\"popupBtnArea\" border=\"0\" cellspacing=\"0\" cellpadding=\"0\">\n\t\t\t\t<tr>\n\t\t\t\t\t<% if(model.closeBtnText){ %>\n\t\t\t\t\t<td>\n\t\t\t\t\t\t<span class=\"TE cancelBtn popupCloseBtn btn b_white se_cancel\">\n\t\t\t\t\t\t\t<span class='b_screen'></span><%= model.closeBtnText %>\n\t\t\t\t\t\t</span>\n\t\t\t\t\t</td>\n\t\t\t\t\t<% } %>\n\t\t\t\t\t<% if(model.decideBtnText){ %>\n\t\t\t\t\t<td>\n\t\t\t\t\t\t<span class=\"TE decideBtn btn b_pink <%= (model.decideLink) ? 'linkBtn se_kettei02' : 'se_decide' %>\"<%= (model.decideLink) ? \" data-href=\" + model.decideLink : \"\" %>>\n\t\t\t\t\t\t\t<span class='b_screen'></span>\n\t\t\t\t\t\t\t<%= model.decideBtnText %>\n\t\t\t\t\t\t</span></td>\n\t\t\t\t\t<% } %>\n\t\t\t\t</tr>\n\t\t\t</table>\n\t\t\t<% } %>\n\t\t</div>\n\t</script>\n\n\n\t<script type=\"text/template\" id=\"TapEffect\">\n\t\t<div class=\"effect01\"></div>\n\t\t<div class=\"effect02\"></div>\n\t\t<div class=\"effect03\"></div>\n\t</script>\n\n\t<!-- コマンドobjectタグ用 -->\n\t<div id=\"commandDiv\"></div>\n\n\t<!-- base64データ受取用 -->\n\t<div id=\"baseReceive\"></div>\n\n\t<!-- アンドロイド戻るボタン用 -->\n\t<div id=\"androidBackKey\"></div>\n\n\t<!-- クエストリタイア時 -->\n\t<div id=\"questRetire\"></div>\n\n\t<!-- ネイティブ設定系受取用 -->\n\t<div id=\"configCallback\"></div>\n\n\t<!-- サスペンド復帰用 -->\n\t<div id=\"suspendAwake\"></div>\n</body>\n\n</html>\n"
// Optional session-only source for missing gallery illustrations. Read just
// the directory, then only requested PNGs. Never extract paths to disk.
;(()=>{
 const match=/(?:^|\/)(resource\/(?:image_native\/(?:enemy_w|doppel_w|card|memoria)|image_web\/memoria)\/[A-Za-z0-9_/-]+\.png)$/
 async function read(f,start,n){
   if(start<0||n<0||start+n>f.size)throw Error('图片包范围异常')
   return new DataView(await (f.chunk?await f.chunk(start,n):f.slice(start,start+n)).arrayBuffer())
 }
 async function index(f){
   const end=await read(f,Math.max(0,f.size-65557),Math.min(f.size,65557))
   let pos=end.byteLength-22
   while(pos>=0&&(end.getUint32(pos,true)!==0x06054b50||pos+22+end.getUint16(pos+20,true)!==end.byteLength))pos--
   if(pos<0)throw Error('请选择完整的 ZIP 图片包')
   const offset=end.getUint32(pos+16,true),len=end.getUint32(pos+12,true)
   if(len>33554432)throw Error('目录过大')
   const dir=await read(f,offset,len),map=new Map(),decoder=new TextDecoder()
   for(let i=0;i<len;){
     if(i+46>len||dir.getUint32(i,true)!==0x02014b50)throw Error('图片目录不完整')
     const n=dir.getUint16(i+28,true),m=decoder.decode(new Uint8Array(dir.buffer,i+46,n)).match(match)
     const method=dir.getUint16(i+10,true),size=dir.getUint32(i+20,true),raw=dir.getUint32(i+24,true),off=dir.getUint32(i+42,true)
     if(m&&!(dir.getUint16(i+8,true)&1)&&[0,8].includes(method)&&Math.max(size,raw)<=12582912&&off+size<offset)map.set(m[1],{off,method,size,raw})
     i+=46+n+dir.getUint16(i+30,true)+dir.getUint16(i+32,true)
   }
   return map
 }
 async function picture(file,{off,method,size,raw}){
   const h=await read(file,off,30)
   if(h.getUint32(0,true)!==0x04034b50)throw Error('图片条目无效')
   const pos=off+30+h.getUint16(26,true)+h.getUint16(28,true)
   let stream=(file.chunk?await file.chunk(pos,size):file.slice(pos,pos+size)).stream()
   if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
   const reader=stream.getReader(),buf=new Uint8Array(raw)
   let at=0
   try{
     while(true){
       const {done,value}=await reader.read()
       if(done)break
       if(at+value.length>raw)throw Error('长度不符')
       buf.set(value,at);at+=value.length
     }
   }finally{await reader.cancel().catch(()=>{})}
   const d=new DataView(buf.buffer)
   if(at!==raw||at<24||d.getUint32(0)!==0x89504e47||d.getUint32(4)!==0x0d0a1a0a||d.getUint32(16)*d.getUint32(20)>16777216)throw Error('图片格式不符')
   return new Blob([buf],{type:'image/png'})
 }
 let packs=new Map(),urls=new Map(),observer
 function request(img){
   const key=img.dataset.mgMissing
   if(!key||!packs.has(key)||urls.has(img))return
   observer??=new IntersectionObserver(entries=>{
     for(const item of entries)if(item.isIntersecting){
       const img=item.target;observer.unobserve(img)
       const key=img.dataset.mgMissing,entry=packs.get(key)
       if(!entry||urls.has(img))continue
       picture(entry.file,entry.row).then(blob=>{
         if(!img.isConnected||img.dataset.mgMissing!==key||urls.has(img))return
         const url=URL.createObjectURL(blob);urls.set(img,url)
         img.onload=()=>{
           if(img.src!==url)return
           img.style.visibility=''
           img.parentNode?.querySelector('.mgMissing97')?.remove()
           img.onload=null
         }
         img.src=url
       }).catch(()=>{})
     }
   })
   observer.observe(img)
 }
 function missing(img){
   const key=(img.dataset.src||img.src).match(match)?.[1]
   if(key){
     img.dataset.mgMissing=key;request(img)
     if(!packs.has(key))installed()
   }
 }
 function choose(){
   const picker=document.createElement('input')
   picker.type='file';picker.accept='.zip,application/zip'
   picker.onchange=async()=>{
     const f=picker.files[0];if(!f)return
     try{
       const map=await index(f)
       for(const [key,row] of map)packs.set(key,{file:f,row})
       document.querySelectorAll('img[data-mg-missing]').forEach(request)
       iosGame.notice(map.size?'本次已载入 '+map.size+' 张图鉴图片':'包内未找到对应的图鉴图片')
     }catch(e){iosGame.notice('图片包读取失败 · '+e.message)}
   }
   picker.click()
 }
 function clean(){
   observer?.disconnect()
   for(const [img,url] of urls)if(!img.isConnected){URL.revokeObjectURL(url);urls.delete(img)}
   document.querySelectorAll('img[data-mg-missing]').forEach(request)
 }
 let pending
 async function attach(){
   const st=await window.webkit.messageHandlers.magiaPacks.postMessage({key:'2',op:'status'})
   if(!st.ready||st.file!=='cn_base_02.zip'||st.size!==957669887)return 0
   const file={size:st.size,chunk:(pos,n)=>mgStagePacks.blob('2',[pos,n,n,0],'application/octet-stream',()=>true)}
   const rows=await index(file)
   for(const [key,row] of rows)if(!packs.has(key))packs.set(key,{file,row})
   document.querySelectorAll('img[data-mg-missing]').forEach(request)
   return rows.size
 }
 function installed(){return pending??=attach().catch(e=>{pending=null;console.warn('图鉴图片',e);return 0})}
 window.mgArt97={index,picture,missing,choose,clean,installed}
})()

// Read matching still backgrounds through the existing verified #4 pack bridge.
// Do not treat unrelated sprites in an atlas as complete backgrounds.
;(()=>{
 const call=(op,args={})=>window.webkit.messageHandlers.magiaPacks.postMessage({key:'4',op,...args})
 let active,serial=0,cache
 async function range(start,n){
   if(!Number.isSafeInteger(start)||start<0||!Number.isInteger(n)||n<1||n>16777216)throw Error('range')
   const bytes=new Uint8Array(n)
   for(let j=0;j<n;j+=1048576){
     const size=Math.min(1048576,n-j)
     const raw=atob(await call('read',{offset:start+j,size}))
     if(raw.length!==size)throw Error('short')
     for(let k=0;k<size;k++)bytes[j+k]=raw.charCodeAt(k)
   }
   return new DataView(bytes.buffer)
 }
 async function index(){
   const status=await call('status')
   if(!status?.ready)throw Error('missing')
   const len=Math.min(status.size,65557),tail=await range(status.size-len,len)
   let i=len-22
   while(i>=0&&(tail.getUint32(i,true)!==0x06054b50||i+22+tail.getUint16(i+20,true)!==len))i--
   if(i<0)throw Error('directory')
   const start=tail.getUint32(i+16,true),n=tail.getUint32(i+12,true)
   if(start+n>status.size)throw Error('bounds')
   const dir=await range(start,n),files=new Map(),decoder=new TextDecoder()
   for(let p=0;p<n;){
     if(dir.getUint32(p,true)!==0x02014b50)throw Error('invalid')
     const k=dir.getUint16(p+28,true),method=dir.getUint16(p+10,true)
     const name=decoder.decode(new Uint8Array(dir.buffer,p+46,k))
     const m=name.match(/(?:^|\/)resource\/image_native\/bg\/(web|story|quest_top)\/(?:[\w-]+\/)*([\w-]+\.(?:png|jpg))$/i)
     const offset=dir.getUint32(p+42,true),size=dir.getUint32(p+20,true),raw=dir.getUint32(p+24,true)
     if(m&&[0,8].includes(method)&&!(dir.getUint16(p+8,true)&1)&&raw>0&&Math.max(raw,size)<=16777216&&offset+30+size<=start){
       const key=m[1]+'/'+m[2]
       files.set(key,files.has(key)?null:{offset,size,raw,method,start})
     }
     p+=46+k+dir.getUint16(p+30,true)+dir.getUint16(p+32,true)
   }
   return files
 }
 async function load(key,valid){
   cache??=index().catch(e=>{cache=null;throw e})
   const files=await cache
   if(!valid())return
   const choices=key.endsWith('.ExportJson')?['.jpg','.png'].map(ext=>key.slice(0,-11)+ext):[key]
   const file=choices.find(k=>files.get(k))
   if(!file)return
   const {offset,size,raw,method,start}=files.get(file)
   const header=await range(offset,30)
   if(header.getUint32(0,true)!==0x04034b50||!valid())return
   const pos=offset+30+header.getUint16(26,true)+header.getUint16(28,true)
   if(pos+size>start)return
   return mgStagePacks.blob('4',[pos,size,raw,method],file.endsWith('.png')?'image/png':'image/jpeg',valid)
 }
 function change({filename,filedir}){
   const id=++serial,valid=()=>id===serial
   if(active){URL.revokeObjectURL(active);active=null}
   if(typeof filename!=='string'||!/^resource\/image_native\/bg\/(web|story|quest_top)\/$/.test(filedir)||!/^[-\w]+\.(png|jpg|ExportJson)$/.test(filename))return false
   if(['web_black.jpg','web_0002.jpg'].includes(filename))return false
   ready('4').then(ok=>{if(!ok&&id===serial)window.iosGame?.notice('主页背景需要资源包 ④（cn_base_04），请先到资源管理下载')})
   const key=filedir.split('/')[3]+'/'+filename
   if(filename.endsWith('.ExportJson'))document.body.style.background='center/cover no-repeat url(/magica/resource/image_native/bg/web/web_0002.jpg)'
   load(key,valid).then(async blob=>{
     if(!blob||!valid())return
     const url=URL.createObjectURL(blob)
     try{
       const img=new Image();img.src=url;await img.decode()
       if(!valid()||img.naturalWidth<img.naturalHeight)return
       document.body.style.background='center/cover no-repeat url("'+url+'")';active=url
     }finally{if(active!==url)URL.revokeObjectURL(url)}
   }).catch(()=>{})
   return filename.endsWith('.ExportJson')
 }
 window.mgBackground98={change,load}
})()

// StoryCollection owns queue ordering, unlocks and continuation. Only save
// the reader position for the replay route, never a quest outcome.
;(()=>{
 const replay=()=>location.hash.split(/[/?]/)[1]==='StoryCollection'
 const slot=()=>window.iosGame?.reading?.()
 function queue(ids,id){
   if(typeof ids==='string'&&ids.length<65536&&ids.split(/[,:]/).includes(id))return ids
   return id
 }
 function bookmark(info,g,i,path,answers){
   const id=String(info.storyId)
   return {id,g,i,path:path.map(x=>x.slice()),answers:answers.slice(),
     ids:queue(info.queue98,id),voice:info.voice98||'',continuous:localStorage.getItem('continuousPlayFlag')==='1'}
 }
 function valid(r){
   return !!r&&typeof r.id==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(r.id)&&
     typeof r.g==='string'&&Number.isInteger(r.i)&&r.i>=0&&
     Array.isArray(r.path)&&Array.isArray(r.answers)&&r.path.length<=10000&&r.answers.length<=r.path.length
 }
 function restore(groups,r){
   const has=(g,i)=>Object.hasOwn(groups,g)&&Array.isArray(groups[g])&&Number.isInteger(i)&&i>=0&&!!groups[g][i]
   if(!valid(r)||!has(r.g,r.i)||!r.path.every(x=>Array.isArray(x)&&has(x[0],x[1])&&Number.isInteger(x[2])&&x[2]>=0&&x[2]<=r.answers.length))return false
   return true
 }
 function sync(r){
   if(!valid(r))return {}
   localStorage.setItem('storedStoryIds',queue(r.ids,r.id))
   if(r.voice)localStorage.setItem('storedVoiceTarget',r.voice)
   else localStorage.removeItem('storedVoiceTarget')
   return {storyId:r.id}
 }
 function command(cmd){
   if(!replay())return false
   if(cmd==='game:27,saveDataCallback'){
     setTimeout(()=>{if(replay())window.saveDataCallback?.(sync(slot()))},0)
     return true
   }
   if(cmd==='game:264'){
     const r=slot()
     if(valid(r))showStory({storyId:r.id,canSave:true,queue98:r.ids,voice98:r.voice,resume98:r})
     else setTimeout(()=>{window.nativeCallback({});window.iosGame.notice('没有可恢复的剧情进度')},0)
     return true
   }
   return false
 }
 function log(container,lines,clean){
   container.replaceChildren()
   let selected,attempt=0
   for(const line of lines.filter(Array.isArray)){
     const p=document.createElement('div')
     p.style.cssText='padding:12px 0;border-bottom:1px solid #ffffff30;white-space:pre-wrap;text-align:left'
     const name=document.createElement('strong');name.textContent=clean(line[0])
     p.append(name)
     const cues=[].concat(line[5]||[]).filter(Boolean)
     if(cues.length){
       const button=document.createElement('button')
       button.textContent='重听'
       button.style.cssText='display:inline-block;width:auto;margin:0 0 0 12px;font-size:15px;padding:4px 14px'
       const status=document.createElement('small')
       status.style.cssText='display:block;overflow-wrap:anywhere;color:#ffe3b1;font:14px/1.4 system-ui'
       status.hidden=true
       button.onclick=e=>{
         e.stopPropagation()
         if(selected)selected.hidden=true
         selected=status;status.hidden=false
         const ticket=++attempt,results=[]
         status.textContent='正在读取 · '+cues.join(' / ')
         if(!window.mgVoice){status.textContent='语音接口不可用';return}
         window.mgVoice.play(cues,'log',result=>{
           if(ticket!==attempt||status.isConnected===false)return
           results.push(result)
           status.textContent=results.join('\n')
         })
       }
       p.append(button,status)
     }
     p.append(document.createTextNode((name.textContent?'\n':'')+clean(line[1])))
     container.append(p)
   }
 }
 window.mgReading={bookmark,valid,restore,sync,command,log,replay}
})()

// Keep settings scoped to this game origin. Dialogue playback and manual audition are separate.
;(()=>{
 const route=()=>location.hash.split(/[/?]/)[1]
 const note=s=>window.iosGame?.notice(s)
 function get(name,max){
   const s=document.cookie.split(/;\s*/).find(x=>x.startsWith('mg99_'+name+'='))?.split('=')[1]
   return /^[012]$/.test(s)&&+s<=max?+s:max
 }
 const prefs=()=>({voice:get('voice',1),movie:get('movie',2)})
 function setting(el,view){
   const v={voiceDataWrap:['voice',1],voiceDataOffWrap:['voice',0],movieDataWrap:['movie',2],movieDataLowWrap:['movie',1],movieDataOffWrap:['movie',0]}[el.parentElement.id]
   if(!v)return
   document.cookie='mg99_'+v.join('=')+'; Path=/magica/; Max-Age=31536000; SameSite=Strict'
   if(v[0]==='voice'&&!v[1])window.mgVoice?.stop()
   view.configAllReGet()
 }
 async function copy(value){
   if(!value)return note('未找到玩家 ID')
   try{
     await navigator.clipboard.writeText(String(value))
     note('已复制玩家 ID')
   }catch{
     const el=document.getElementById('inviteCode99')
     if(el){
       const selection=window.getSelection(),range=document.createRange()
       range.selectNodeContents(el);selection.removeAllRanges();selection.addRange(range)
     }
     note('请长按玩家 ID 复制')
   }
 }
 function input(id,max,count){
   if(!((id==='changeName'||id==='searchInput')&&max===8||id==='commentInput'&&max===50))return false
   const el=document.getElementById(id)
   if(!el)return false
   if(el.dataset.local99){if(id==='searchInput')el.focus();return true}
   el.dataset.local99='1';el.readOnly=false;el.removeAttribute('maxlength')
   el.style.cssText+=';pointer-events:auto!important;-webkit-user-select:text!important;user-select:text!important;touch-action:manipulation'
   function sync(e){
     if(e?.isComposing)return
     const name=id!=='commentInput'
     const val=name?Array.from(el.value).slice(0,max).join(''):el.value.slice(0,max).replace(/[\uD800-\uDBFF]$/,'')
     if(el.value!==val)el.value=val
     const counter=document.getElementById(count)
     if(counter)counter.textContent=String(name?Array.from(val).length:val.length)
   }
   el.addEventListener('touchend',()=>el.focus())
   for(const type of ['input','compositionend','blur'])el.addEventListener(type,sync)
   sync();if(id==='searchInput')el.focus();return true
 }
 async function packs(){
   try{await window.iosGame.flush();location.replace('/magica/collection.html#packs')}
   catch{note('存档未写入，已留在当前页面')}
 }
 // Android CNMovieInventory verifies movie.zip and movie2.zip. Until the
 // original USM path is available, release the waiting page on playback failure.
 const help=()=>note('本版尚不支持安卓离线版的 USM 影片包')
 function movie(){
   const page=location.href
   setTimeout(()=>{
     if(location.href!==page)return
     window.nativeCallback?.({})
     if(prefs().movie)setTimeout(()=>{if(location.href===page)help()},250)
   },20)
 }
 let scene,serial=0
 function clear(){
   serial++
   window.mgVoice?.stop('archive')
   if(!scene)return
   const old=scene;scene=null
   clearTimeout(old.timer);old.panel.remove();old.stage.destroy()
 }
 function show(data,attempt=0){
   const page=route(),id=String(data.id)
   if(!/^\d{6}$/.test(id))return
   const host=document.getElementById(page==='CharaCollection'?'cardDetail':page)
   if(!host){
     const mark=serial
     if(attempt<5)setTimeout(()=>{if(serial===mark&&route()===page)show(data,attempt+1)},80)
     return
   }
   const full=host.classList.contains('showLive2dFullscreen')
   const pair=/^\d{6}$/.test(data.subId)&&String(data.subId)!==id
   const panel=document.createElement('div')
   panel.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none'
   panel.innerHTML='<img class="portrait99" style="position:absolute;top:27%;width:24%;left:'+(full?38:13)+'%"><div class="stage" style="position:absolute;inset:0"></div><input hidden class="zip" type="file"><button hidden class="pics"></button><div class="line99" style="position:absolute;left:4%;bottom:9%;width:'+(full?92:43)+'%;white-space:pre-line;text-align:center;background:#fffaf0ee;border-radius:16px;color:#573050;font:19px/1.4 system-ui" hidden></div>'
   const card=panel.querySelector('.portrait99')
   card.onerror=()=>card.hidden=true;card.src='/magica/collection/'+id.slice(0,4)+'.png'
   host.prepend(panel)
   panel.offsets99=pair?(full?[.38,.62]:[.15,.36]):[full?.5:.26]
   const cast=[[0,id,0,0]]
   if(pair)cast.push([1,String(data.subId),0,0])
   scene={panel,stage:makeAdvStage(panel,card),cast,line:panel.querySelector('.line99')}
   scene.stage.draw([cast,[]],0)
   pose(data.voice||data.key,data.id)
 }
 function pose(key,id){
   const s=scene,line=window.mgLines?.[key]
   if(!s||!line||!s.panel.isConnected)return
   const role=s.cast.find(x=>x[1]===String(id))||s.cast[0]
   role[2]=Number(/mtn_ex_(\d+)/.exec(line[1])?.[1]||0);role[3]=Number(line[2])||0
   s.stage.draw([s.cast,[]],role[0])
   clearTimeout(s.timer)
   s.line.textContent=line[0].replace(/@/g,'\n').replace(/\[text\w+:(.*?)\]/g,'$1')
   s.line.hidden=false;s.timer=setTimeout(()=>s.line.hidden=true,7000)
 }
 function command(c){
   if(/^game:(351|353|361),/.test(c)){movie();return true}
   if(!['CollectionTop','CharaCollection','BackgroundSet'].includes(route()))return false
   if(c==='game:312'){clear();return false}
   try{
     if(c.startsWith('game:311,')){clear();show(JSON.parse(c.slice(9)));return true}
     if(c.startsWith('game:481,')){const d=JSON.parse(c.slice(9));pose(d.voice||d.key,d.id)}
     if(c.startsWith('game:120,'))pose(c.slice(9).split(',')[0])
   }catch(e){console.warn('图鉴模型',e)}
   return false
 }
 function visible(rows,now,os){
   const at=Date.parse(now.replace(/-/g,'/')),counts={}
   return rows.filter(r=>{
     if(!r.subject||r.displayOs&&r.displayOs!=='ALL'&&r.displayOs!==os||
        Date.parse(r.startAt.replace(/-/g,'/'))>at||Date.parse(r.endAt.replace(/-/g,'/'))<at)return false
     const n=counts[r.category]=(counts[r.category]||0)+1
     return n<=31
   })
 }
 function more(btn,rows,now,os,readDay){
   const type=['NEW','UPD','MNT'].find(t=>btn.classList.contains('more'+t))
   if(!type)return
   const tmpl=btn.previousElementSibling
   const at=Date.parse(now.replace(/-/g,'/'))
   const list=rows.filter(r=>r.subject&&r.category===type&&(!r.displayOs||r.displayOs==='ALL'||r.displayOs===os)&&
      Date.parse(r.startAt.replace(/-/g,'/'))<=at&&Date.parse(r.endAt.replace(/-/g,'/'))>=at)
   const offset=Number(btn.dataset.next||30)
   for(const r of list.slice(offset,offset+30)){
     const item=tmpl.cloneNode(true)
     item.classList.remove('notFirstView')
     item.setAttribute('data-newsId',r.id)
     item.classList.toggle('newIcon',Date.parse(r.startAt.replace(/-/g,'/'))>readDay)
     item.querySelector('.announceMultiLine').innerHTML=r.subject
     const parts=r.startAt.slice(0,10).split('-')
     item.querySelector('.dates').textContent=Number(parts[1])+'/'+Number(parts[2])
     btn.before(item)
   }
   btn.dataset.next=String(offset+30)
   if(offset+30>=list.length)btn.remove()
 }
 async function news(field,head,row,app,cmd){
   const id=row.id,serial=field.news99=(field.news99||0)+1
   if(row.chunk99==null){field.innerHTML=head+row.text;return}
   field.textContent='正在读取公告…'
   try{
     const r=await fetch('/magica/json/announcements/body99_'+row.chunk99+'.json')
     if(!r.ok)throw Error()
     const text=(await r.json())[id]
     if(!text)throw Error()
     if(!field.isConnected||serial!==field.news99)return
     field.innerHTML=head+text
     const refresh=()=>{if(field.isConnected&&serial===field.news99)app.scrollRefresh('scrollTextWrap','newsField',true)}
     for(const img of field.querySelectorAll('img')){
       img.onerror=()=>{img.replaceWith(document.createTextNode('〔未安装公告插图〕'));refresh()}
       img.onload=refresh
     }
     cmd.getBaseData(app.getNativeObj());refresh()
   }catch{if(serial===field.news99&&!field.childElementCount)field.textContent='公告正文未能读取，请返回重试'}
 }
 window.mg99={news,visible,more,copy,command,input,packs,setting,prefs,help,clear}
})()

;(()=>{
 const page=()=>location.hash.split(/[/?]/)[1]
// In the original quest command adapter. Validate every part before QuestStoryOnly
// admits a side story, since the Android side-story path spends its ticket first.
 async function storyReady(model,run){
   const ids=model?.questBattleModel?.sceneZeroStoryIds
   if(!ids)return run()
   const valid=()=>page()==='QuestStoryOnly'&&window.require('backboneCommon').questStoryOnlyModel===model
   let current=''
   try{
     const cache=new Map()
     for(const id of ids.split(',')){
       current=id
       if(!valid())return
       const data=await scenario(id,cache)
       if(!Array.isArray(data?.group_1)||!data.group_1.length)throw Error('empty')
     }
   }catch{
     if(!valid())return
     const app=window.require('backboneCommon')
     app.androidKeyStop=false
     window.iosGame.notice('缺少 Scene 0 剧情 '+current+'，未提交本次入场请求')
     location.href='#/Scene0Top'
     return
   }
   if(valid())run()
 }
 async function continueScene(row,close){
   const id=row.userQuestBattleResultId
   await window.iosGame.flush()
   if(page()!=='MyPage')throw Error('请返回主页')
   const a=window.require('backboneCommon')
   if(!a.storage?.userSectionList)throw Error('主页正在载入，请稍后重试')
   const reply=window.iosGame.resumeScene(id,row.questBattleId,row.preparationOnly)
   const q=reply.userQuestBattleResultList[0].questBattle
   a.responseSetStorage(reply)
   const section=a.storage.userSectionList.findWhere({sectionId:q.sectionId})
   if(!section)throw Error('章节数据尚未载入')
   a.questStoryOnlyModel={sectionModel:section.toJSON(),questBattleModel:q}
   close()
   location.href='#/QuestStoryOnly'
 }
 let active=false
 async function leave(target){
   await window.iosGame.flush()
   const allowed=['MyPage','MainQuest','StoryCollection','Scene0Top','CharaCollection']
   location.replace('/magica/index.html?return='+Date.now()+'#/'+(allowed.includes(target)?target:'MyPage'))
 }
 function present(request,home=false){
   if(active||!window.iosGame||document.getElementById('magiaStory'))return
   let row,issue=false
   try{row=window.iosGame.checkPreparation()}catch{issue=true}
   if(home&&(!row||page()!=='MyPage'))return
   const id=row?.userQuestBattleResultId
   const match=home||id===request?.questId
   const scene=home&&row?.scene0StoryOnly===true
   const cancel=window.iosGame.canCancelPreparation(row)&&match&&(!row?.scene0StoryOnly||scene)
 const paid=match&&window.iosGame.ordinaryPaid?.(row)
 if(!issue&&row&&!row.scene0StoryOnly&&window.mgQuestRuntime&&window.mgQuestRunner&&typeof window.resolveNativeBattle==='function'){
   active=true
   const busy=document.createElement('div')
   busy.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#190d236e;pointer-events:auto;z-index:2147483647'
   busy.innerHTML='<p style="position:static;width:auto;height:auto;color:#fffcf6;font:17px/1.6 system-ui;margin:0">关卡 '+row.questBattleId+' · 战斗进行中</p>'
   document.body.append(busy)
   window.mgQuestRuntime.open(row,window.mgQuestRunner()).then(()=>{
     busy.remove();active=false
     return leave(request?.retireUrl==='/magica/index.html#/MainQuest'?'MainQuest':'MyPage')
   }).catch(err=>{
     busy.remove();active=false
     showBlocked('战斗未完成，已保留存档。'+String(err&&err.message||''))
   })
   return
 }
 active=true
   const panel=document.createElement('section')
   panel.id='questPreparation'
   panel.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#190d236e;pointer-events:auto;z-index:2147483647'
   panel.innerHTML='<div role="dialog" aria-modal="true" style="position:relative;width:min(80vw,520px);height:auto;max-height:85vh;overflow:auto;background:#fffcf6;padding:24px;border-radius:18px;text-align:center"><p style="position:static;width:auto;height:auto;white-space:pre-line;color:#482f44;font:17px/1.6 system-ui;margin:0 0 18px"></p></div>'
   const box=panel.firstChild,msg=box.firstChild
   msg.textContent=cancel?'关卡 '+row.questBattleId+' · 出击准备中\n此版本尚未接入原生战斗，未扣 AP。\n取消准备后可重新选关。':
     issue?'未能核对出击记录，已保留存档。':'原生战斗尚未接入。保留当前记录，不进行结算。'
   if(scene)msg.textContent='Scene 0 · '+row.questBattleId+'\n'+(row.preparationOnly?
      '入场准备未完成。取消准备会保留已读剧情，不消耗剧情票。':
      '剧情尚未结算。继续原剧情流程不会重复扣票。')
   if(paid)msg.textContent='关卡 '+row.questBattleId+' · 本场已入场，消耗 '+row.usedAp+' AP。\n此版本无法恢复原生战斗。可以保留记录或退出本场。'
   let busy=false,committed=false
   function close(){panel.remove();active=false}
   function button(title,action){
     const b=document.createElement('button')
     b.style.cssText='position:static;display:inline-block;width:auto;height:auto;pointer-events:auto;touch-action:manipulation;background:#a83c66;color:white;border-radius:22px;padding:11px 20px;font:16px system-ui;margin:5px'
     b.textContent=title
     b.onclick=async e=>{
       e.stopPropagation()
       if(busy)return
       busy=true
       try{await action()}catch(err){
         msg.textContent=committed?'变更尚未写入，请重试保存。':('操作未完成，请重试。'+String(err.message||''))
         if(committed){b.textContent='重试保存';keep.hidden=true;for(const other of box.querySelectorAll?.("button")||[])if(other!==b)other.disabled=true}
         busy=false
       }
     }
     box.append(b);return b
   }
   const keep=button(home?'暂时保留':'返回主页',async()=>{
     if(!home)return leave('MyPage')
     panel.remove();active=false
   })
   if(cancel&&!scene&&window.webkit?.messageHandlers?.magiaPacks){
     button('查看战斗资源',async()=>{
       await window.iosGame.flush()
       location.replace('/magica/collection.html#battlePacks')
     })
   }
   if(scene)button('继续剧情',()=>continueScene(row,close))
   if(paid){
     let armed=false,allowConfirm=false
     const exit=button('退出本场',async()=>{
       if(!armed){
         armed=true
         msg.textContent='确认退出关卡 '+row.questBattleId+'？已消耗的 '+row.usedAp+' AP 不退还，不会发放奖励。'
         exit.textContent='确认退出本场'
         exit.disabled=true
         setTimeout(()=>{allowConfirm=true;exit.disabled=false},850)
         busy=false
         return
       }
       if(!allowConfirm){busy=false;return}
       if(!committed){window.iosGame.abandonPaid(id,row.questBattleId,row.recoveryEpoch,true);committed=true}
       await leave('MyPage')
     })
   }
   if(cancel)button(scene?'取消剧情准备':'取消出击准备',async()=>{
     if(!committed){window.iosGame.cancelPreparation(id);committed=true}
     await leave(scene?'Scene0Top':request?.retireUrl==='/magica/index.html#/MainQuest'?'MainQuest':'MyPage')
   })
   for(const name of ['touchstart','touchmove','touchend','click'])panel.addEventListener(name,e=>e.stopPropagation())
   document.body.append(panel)
 }
 function showBlocked(message){
   const panel=document.createElement('section')
   panel.id='questPreparation'
   panel.style.cssText='position:fixed;inset:0;width:100%;height:100%;display:grid;place-items:center;background:#190d236e;pointer-events:auto;z-index:2147483647'
   panel.innerHTML='<div role="dialog" aria-modal="true" style="position:relative;width:min(80vw,520px);height:auto;max-height:85vh;overflow:auto;background:#fffcf6;padding:24px;border-radius:18px;text-align:center"><p style="position:static;width:auto;height:auto;white-space:pre-line;color:#482f44;font:17px/1.6 system-ui;margin:0 0 18px"></p></div>'
   const box=panel.firstChild,msg=box.firstChild
   msg.textContent=message
   const b=document.createElement('button')
   b.style.cssText='position:static;display:inline-block;width:auto;height:auto;pointer-events:auto;touch-action:manipulation;background:#a83c66;color:white;border-radius:22px;padding:11px 20px;font:16px system-ui;margin:5px'
   b.textContent='返回主页'
   b.onclick=async e=>{e.stopPropagation();await leave('MyPage')}
   box.append(b)
   for(const name of ['touchstart','touchmove','touchend','click'])panel.addEventListener(name,e=>e.stopPropagation())
   document.body.append(panel)
 }
 function command(c){
   if(c==='game:321,saveDataCallback'){
     setTimeout(()=>{if(page()==='TopPage')window.saveDataCallback?.(null)},0)
     return true
   }
   if(!c.startsWith('game:271,'))return false
   let request
   try{request=JSON.parse(c.slice(9))}catch{}
   present(request)
   return true
 }
 function bind(){
   const check=()=>{if(page()==='MyPage')present(null,true)}
   window.addEventListener('hashchange',check)
   check()
 }
 window.mgQuest101={bind,command,storyReady,leave:()=>leave(page()==='QuestStoryOnly'&&window.require?.('backboneCommon')?.questStoryOnlyModel?.questBattleModel?.sceneZeroStoryIds?'Scene0Top':page())}
})()

;(()=>{
 const q=(sel,el=document)=>el.querySelector(sel)
 const all=(sel,el=document)=>Array.from(el.querySelectorAll(sel))
 const route=()=>location.hash.split(/[/?]/)[1]
 const routes=['CharaCollection','PieceCollection','MemoriaCollection','DoppelCollection','EnemyCollection','StoryCollection','CollectionTop']
 const notice=t=>window.iosGame?.notice(t)
 let view,bar,art,stills=[],retry,chapter='',page=0,urlSet=new Map()
 function el(tag,parent,label,style){
   const x=document.createElement(tag)
   if(label!=null)x.textContent=label
   if(style)x.style.cssText=style
   parent.append(x);return x
 }
 function btn(parent,label,fn){
   const x=el('button',parent,label,'font:16px system-ui;color:#64344b;border:1px solid #e1bbc8;border-radius:15px;background:#fff8f9;padding:8px 14px;touch-action:manipulation')
   x.onclick=fn;return x
 }
 function row(node,kind,m){
   const open=kind==='c'?m.charaOpenFlag:kind==='m'?m.openFlag:kind==='e'?!m.isClose:!!m.id
   const id=kind==='c'?m.charaId:kind==='m'?m.pieceId:kind==='e'?m.enemyId:m.id
   const data=m.piece||m.chara||m
   node.dataset.archive=kind+(id||'')
   node.dataset.unlocked=open?'1':'0'
   node.dataset.label=open?[data.name,data.title].filter(Boolean).join(' · ')||String(id):'未解锁'
 }
 function close(){
   view?.remove();view=null
   for(const [img,url] of urlSet)if(!img.isConnected){URL.revokeObjectURL(url);urlSet.delete(img)}
 }
 function tap(x){
   if(!x)return notice('当前没有可回看的条目')
   const type=window.require('backboneCommon').cgti
   window.$(x).trigger(type)
 }
 function prefs(){
   try{return new Set(JSON.parse(decodeURIComponent(document.cookie.match(/(?:^|; )mgFav97=([^;]+)/)?.[1]||'[]')))}catch{return new Set()}
 }
 async function full(img,name,info){
   try{
     art??=await advLoad('/magica/stage/cg97.json').then(r=>r.json())
     const id=art[name]
     if(id==null)throw Error('未收录原图')
     const blob=await mgPictures.read(id)
     if(!blob)throw Error('请在资源管理安装第 11 包')
     if(!img.isConnected||img.dataset.still!==name)return
     if(urlSet.has(img))URL.revokeObjectURL(urlSet.get(img))
     const url=URL.createObjectURL(blob);urlSet.set(img,url);img.src=url
     if(info)info.textContent='原图'
   }catch(e){if(info)info.textContent=e.message}
 }
 function still(img,name,info){
   if(!name||name.includes('..')||img.dataset.still===name)return
   img.onerror=()=>{if(info&&img.dataset.still===name)info.textContent='图片未安装或无法读取'}
   img.dataset.still=name
   img.src='/magica/resource/image_web/thumbnail/'+name.replace(/\.jpg$/,'.png')
   full(img,name,info)
 }
 function show(list,i){
   close()
   const box=view=el('section',document.body,null,'position:fixed;inset:0;z-index:2147483647;background:#120e1fef;display:grid;grid-template-rows:1fr auto;padding:16px max(20px,env(safe-area-inset-left));justify-items:center')
   const img=el('img',box,null,'min-height:0;max-height:78vh;max-width:94vw;object-fit:contain')
   const foot=el('footer',box,null,'display:flex;gap:10px;align-items:center')
   btn(foot,'上张',()=>show(list,(i+list.length-1)%list.length))
   const info=el('span',foot,'读取中','color:white;font-size:15px')
   btn(foot,'下张',()=>show(list,(i+1)%list.length))
   btn(foot,'返回',()=>browse(true))
   still(img,list[i].file,info)
 }
 function stories(){
   const rows=[]
   for(const tab of all('#tabBtn [data-wrap]')){
     const type=tab.dataset.wrap,group=document.getElementById(type)
     if(!group||tab.classList.contains('none'))continue
     for(const node of all('.chapterTitleWrap[data-chapter]',group)){
       const id=node.dataset.chapter
       if(!/^[a-zA-Z0-9_-]+$/.test(id)||node.closest('.lock'))continue
       const category=tab.textContent.trim().replace(/\s+/g,' ')
       const title=node.textContent.trim().replace(/\s+/g,' ')||id
       const label=category+' · '+title
       rows.push({id:'s'+type+'-'+id,label,open:true,node,type})
     }
   }
   return rows
 }
 const browseState=new Map()
 function browse(cg=false){
   close()
   const scope=cg?'CG':route()
   const prior=browseState.get(scope)||{text:'',mode:0,page:0,y:0}
   const box=view=el('section',document.body,null,'position:fixed;inset:4vh max(6vw,env(safe-area-inset-left));z-index:2147483647;background:#fffcf8;border-radius:22px;box-shadow:0 0 0 200vw #20152696;padding:16px;display:flex;flex-direction:column;gap:10px')
   box.id='mgBrowse'
   const head=el('header',box,null,'display:flex;gap:10px;align-items:center')
   const input=el('input',head,null,'width:35%;min-width:0;flex:1;border:1px solid #dbb9c7;border-radius:12px;padding:7px;font-size:17px;user-select:text;-webkit-user-select:text')
   input.placeholder=cg?'搜索章节或图片编号':'搜索名称或编号'
   input.value=prior.text
   let mode=prior.mode
   const fav=prefs(),filter=btn(head,'全部',()=>{mode=(mode+1)%(cg||route()==='StoryCollection'?2:4);filter.textContent=['全部','已收藏','已解锁','未解锁'][mode];draw(0)})
   filter.textContent=['全部','已收藏','已解锁','未解锁'][mode]
   if(!cg&&route()!=='StoryCollection')btn(head,'读取图片包',window.mgArt97.choose)
   btn(head,'关闭',close)
   const body=el('div',box,null,'flex:1;overflow:auto;touch-action:pan-y;min-height:0')
   const foot=el('footer',box,null,'display:flex;justify-content:center;align-items:center;gap:16px')
   const prev=btn(foot,'上一页',()=>draw(page-1)),count=el('span',foot,null,'font:16px system-ui;color:#53253a'),next=btn(foot,'下一页',()=>draw(page+1))
   const items=cg?stills:route()==='StoryCollection'?stories():all('[data-archive]').map(node=>({node,id:node.dataset.archive,label:node.dataset.label,open:node.dataset.unlocked==='1'}))
   function remember(){
     browseState.set(scope,{text:input.value,mode,page,y:body.scrollTop})
   }
   body.addEventListener('scroll',remember,{passive:true})
   function draw(index,y=0){
     const k=input.value.trim().toLowerCase()
     const rows=items.filter(r=>(r.label+' '+r.id).toLowerCase().includes(k)&&(!mode||(mode===1?fav.has(r.id):mode===2?r.open:!r.open)))
     const end=Math.max(0,Math.ceil(rows.length/12)-1)
     page=Math.max(0,Math.min(end,index));prev.disabled=!page;next.disabled=page===end
     count.textContent=rows.length+' 项 · '+(page+1)+' / '+(end+1)
     body.replaceChildren();body.scrollTop=0
     if(!rows.length)el('p',body,cg&&!items.length?'当前存档尚未解锁主线插图':'没有符合条件的条目','text-align:center;padding:30px;color:#684059;font-size:18px')
     rows.slice(page*12,page*12+12).forEach((r,j)=>{
       const line=el('div',body,null,'display:flex;gap:8px;margin-bottom:7px')
       if(cg)el('img',line,null,'width:88px;object-fit:cover').src='/magica/resource/image_web/thumbnail/'+r.file.replace(/\.jpg$/,'.png')
       const b=btn(line,(cg||r.type?'':r.id.slice(1)+'　')+r.label,()=>{remember();if(cg)return show(rows,page*12+j);close();if(r.type)jump(r.type,r.node.dataset.chapter);else tap(r.node)})
       b.style.flex='1';b.style.textAlign='left';b.disabled=!r.open
       if(r.open){
         const star=btn(line,fav.has(r.id)?'★':'☆',()=>{
           if(fav.has(r.id))fav.delete(r.id);else fav.add(r.id)
           const value=encodeURIComponent(JSON.stringify([...fav]))
           if(value.length>3700){fav.delete(r.id);return notice('收藏空间已满')}
           document.cookie='mgFav97='+value+'; Path=/magica/; Max-Age=31536000; SameSite=Strict'
           if(prefs().has(r.id)!==fav.has(r.id)){fav.clear();for(const id of prefs())fav.add(id);return notice('收藏保存失败')}
           draw(page,body.scrollTop)
         })
         star.style.fontSize='21px'
       }
     })
     body.scrollTop=y;remember()
   }
   input.oninput=()=>draw(0);draw(prior.page,prior.y)
 }
 function gallery(rows){
   const unique=new Map()
   for(const r of rows)for(const file of r.stillList){
     if(file&&!unique.has(file))unique.set(file,{id:'g'+file,label:r.title+' · '+file,open:true,file})
   }
   stills=[...unique.values()]
 }
 function character(id){
   if(!/^\d+$/.test(String(id)))return
   setTimeout(()=>{
     const detail=q('#cardDetail')
     if(!detail||!bar?.isConnected)return
     q('#mgPersonal97')?.remove()
     const link=btn(bar,'个人剧情',()=>{chapter=String(id);location.hash='#/StoryCollection'})
     link.id='mgPersonal97'
     const watcher=new MutationObserver(()=>{if(!detail.isConnected){link.remove();watcher.disconnect()}})
     watcher.observe(detail.parentNode,{childList:true})
   },0)
 }
 function jump(type='chara',id=chapter){
   chapter=''
   let tries=0
   const timer=setInterval(()=>{
     if(route()!=='StoryCollection'||++tries>100){
       clearInterval(timer)
       if(route()==='StoryCollection')notice('当前档案没有对应的可用剧情')
       return
     }
     const tab=q('[data-wrap="'+type+'"]')
     if(!tab||q('#tapBlock')?.offsetWidth||q('#ready')?.offsetWidth)return
     if(!tab.classList.contains('current')){tap(tab);return}
     const item=q('#'+type+' [data-chapter="'+id+'"]')
     if(!item)return
     clearInterval(timer)
     if(!q('#'+type+' .chapterId'+id+'.on'))tap(item)
     setTimeout(()=>{
       if(!item.isConnected)return
       const inner=item.closest('.scrollInner'),wrap=inner?.parentElement
       const a=window.require('backboneCommon')
       const state=wrap&&a.scrollArr?.[wrap.id+'scrollInner'+a.location]
       if(!state)return item.scrollIntoView({block:'center'})
       const y=Math.min(0,Math.max(wrap.offsetHeight-inner.offsetHeight,Math.round(inner.getBoundingClientRect().top-item.getBoundingClientRect().top)))
       state.stopVelocity=true
       state.scrollCount=state.scrollbarPositionBase=y
       inner.style.webkitTransform='translateY('+y+'px)'
       a.scrollRefresh(wrap.id,'scrollInner')
     },300)
   },120)
 }
 function update(){
   bar?.remove();close();window.mgVoice?.stop()
   setTimeout(window.mgArt97.clean,300)
   if(route()==='StoryCollection'&&chapter)jump()
   if(!routes.includes(route()))return
   bar=el('nav',document.body,null,'position:fixed;z-index:100000;bottom:max(7px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);display:flex;gap:6px')
   bar.id='mgArchiveTools'
   if(route()==='StoryCollection'){btn(bar,'剧情检索',()=>browse());btn(bar,'CG 鉴赏',()=>browse(true))}
   else if(route()!=='CollectionTop')btn(bar,'搜索与收藏',()=>browse())
   if(['StoryCollection','CollectionTop'].includes(route()))btn(bar,'音乐鉴赏',()=>window.mgMusic.panel())
 }
 function command(c){
   if(c.startsWith("game:481,")&&['CharaCollection','CollectionTop','BackgroundSet'].includes(route())){
     try{const d=JSON.parse(c.slice(9)),voice=d.voice||d.key;if(/^vo_[a-zA-Z0-9_-]+$/.test(voice)){window.mgVoice.play(voice,'archive');return true}}catch{}
   }
   if(c.startsWith('game:120,')&&route()!=='MyPage'){
     const key=c.slice(9).split(',')[0]
     if(/^vo_[a-zA-Z0-9_-]+$/.test(key)){window.mgVoice.play(key,'archive');return true}
   }
   if(c==='game:121')window.mgVoice.stop()
   

   return false
 }
 function response(path,result){
   if(result?.status!==409||!/^\/magica\/api\/page\/(Regular)?Event/.test(path))return
   const code=String(result.body?.error||result.body?.reason||'')
   const text=code.endsWith('_not_open')?'当前进度或活动时段未开放此活动':'当前离线存档无法进入此活动'
   const where=location.href
   let tries=0
   const t=setInterval(()=>{
     if(location.href!==where||++tries>20){clearInterval(t);return}
     const area=q('#resultCodeError .popupTextArea')
     if(!area)return
     clearInterval(t)
     const title=q('#resultCodeError #popupInfoDetailTitle')
     if(title)title.textContent='活动暂不可用'
     area.textContent=text+'。请返回主页。'
   },80)
 }
 function failed(){
   if(!document.body||retry?.isConnected||!window.iosGame)return
   retry=btn(document.body,'存档写入失败 · 点此重试',async()=>{
     retry.disabled=true
     try{await iosGame.flush()}catch{}finally{retry.disabled=false}
   })
   retry.style.cssText+=';position:fixed;top:12%;left:35%;z-index:2147483647'
 }
 function bind(){
   window.addEventListener("hashchange",window.mg99.clear)
   if(!document.body){document.addEventListener("DOMContentLoaded",bind,{once:true});return}
   document.addEventListener('error',e=>{
     const img=e.target
     if(img.tagName!=='IMG'||img.dataset.retry97)return
     if(!routes.includes(route()))return
     window.mgArt97.missing(img)
     const detail=img.closest('.doppelImg,.enemyImg,.doppelNameImg,.enemyNameImg')
     if(detail){
       img.dataset.retry97='1';img.style.visibility='hidden'
       if(detail.matches('.doppelImg,.enemyImg'))el(detail,'span','原图未安装','position:absolute;top:45%;left:30%;font:20px system-ui;color:#80425d').className='mgMissing97'
       return
     }
     const tile=img.closest('[data-archive]')
     if(!tile||tile.dataset.unlocked!=='1')return
     if(tile.dataset.archive.startsWith('c')&&!/card_\d+_[a-z]\.png$/.test(img.src))return
     img.dataset.retry97='1'
     if(tile.dataset.archive.startsWith('c')){
       img.src='/magica/collection/'+tile.dataset.archive.slice(1)+'.png';return
     }
     img.style.visibility='hidden'
     el(img.parentElement,'span',tile.dataset.label,'position:absolute;inset:12%;display:grid;place-items:center;white-space:normal;text-align:center;font:15px system-ui;color:#703949;background:#fff8f0ee;border-radius:10px;pointer-events:none;overflow:hidden').className='mgMissing97'
   },true)
   new MutationObserver(()=>{
     if(route()!=='StoryCollection'&&!urlSet.size)return
     for(const img of all('#stillDetail img[data-src]:not([data-still])'))still(img,img.dataset.src.split('scenario/img/')[1])
     for(const [img,url] of urlSet)if(!img.isConnected){URL.revokeObjectURL(url);urlSet.delete(img)}
   }).observe(document.body,{childList:true,subtree:true})
   window.addEventListener('hashchange',update)
   update()
 }
 window.mg97={row,bind,gallery,command,character,response,failed,saved(){retry?.remove()}}
})()
