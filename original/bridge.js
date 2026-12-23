window.calls=[]
function gameCommand(c){
  if(typeof c==='string'&&/^game:10[0-4](?:,|$)/.test(c))window.mgMusic?.command(c)
  calls.push(String(c).slice(0,130))
  if(typeof c!=='string')return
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
 return {model,background,local}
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

const mgLocalModels=new Set(["100100","100101","100102","100103","100104","100105","100106","100150","100151","100152","100153","100154","100180","100181","100182","100183","100188","100189","100190","100200","100201","100202","100203","100204","100205","100250","100251","100252","100280","100281","100288","100289","100300","100301","100302","100303","100350","100351","100352","100353","100354","100355","100388","100389","100400","100402","100403","100404","100450","100451","100452","100453","100488","100489","100500","100501","100502","100503","100504","100505","100550","100551","100588","100589","100590","100600","100601","100602","100650","100651","100688","100700","100800","100900","100901","100950","100951","100952","100988","101000","101001","101002","101050","101051","101088","101100","101101","101102","101150","101151","101152","101188","101200","101300","101301","101302","101350","101388","101400","101401","101402","101403","101404","101405","101450","101470","101471","101472","101488","101500","101600","101601","101602","101603","101604","101650","101651","101688","101700","101701","101702","101750","101751","101788","101799","101800","101900","101901","101950","101951","101988","102000","102100","102200","102300","102400","102500","102600","102601","102602","102650","102651","102688","102700","102800","102900","103000","103100","103200","103300","103400","103500","103600","103700","103800","103900","104000","104100","104200","104300","104400","104500","104600","104700","104800","104900","105000","105100","105200","105300","110100","110200","110300","110388","110400","110500","110600","110700","110800","110900","111000","111200","111300","111600","111700","111800","112000","112100","112500","113300","113700","113900","114300","114400","120100","120150","120151","120152","120188","120200","120300","120900","121000","121600","121700","130100","130101","130102","130188","130200","130300","130900","140100","140200","150100","150200","160100","170100","180100","200100","200101","200102","200150","200151","200152","200180","200181","200188","200189","200190","200191","200200","200300","200301","200302","200350","200351","200352","200353","200380","200381","200382","200388","200389","200400","200500","200501","200550","200551","200552","200553","200588","200589","200600","200601","200602","200603","200604","200650","200651","200652","200653","200654","200655","200688","200689","200690","200700","200701","200751","200788","200789","200900","210000","210100","210188","210200","210250","210251","210252","210300","210400","210500","210600","210700","220180","220200","220300","230000","230100","240000","240100","240200","250000","250100","250200","250300","260000","260100","260200","270000","270100","300101","300102","300150","300188","300200","300201","300202","300250","300251","300288","300300","300301","300302","300350","300351","300388","300400","300401","300450","300488","300500","300501","300502","300550","300588","300600","300601","300602","300650","300651","300688","300700","300701","300702","300704","300750","300751","300788","300800","300801","300802","300850","300888","300900","300901","300902","300988","301000","301001","301050","301051","301088","301100","301101","301102","301150","301151","301188","301200","301201","301202","301250","301288","301300","301301","301302","301350","301388","301400","301401","301402","301488","301500","301501","301502","301550","301588","301600","301601","301602","301603","301650","301651","301688","301700","301800","301900","301901","301902","301950","301951","301988","302000","302001","302088","302100","302200","302300","302301","302302","302350","302388","302400","302500","302501","302502","302550","302551","302588","302600","302700","302701","302788","302800","302801","302850","302888","302900","302901","302902","302950","302951","302988","303000","303001","303050","303051","303088","303100","303101","303150","303188","303200","303300","303400","303500","303600","303700","303701","303750","303751","303788","303800","303900","304000","304100","304200","304300","304400","304500","304600","304601","304650","304651","304688","304689","304700","304800","304900","304901","304988","305000","305100","305200","305300","305301","305302","305303","305350","305388","305400","305500","305600","305700","305800","305900","350100","350200","350300","350400","350500","390000","390088","390100","390200","400100","400101","400102","400103","400188","400200","400201","400202","400203","400288","400300","400301","400302","400388","400400","401100","401200","401201","401288","401300","401301","401388","401400","402100","402200","402300","402301","402350","402388","402400","402500","402600","402700","402800","402900","403100","403101","403102","403103","403188","403200","403300","403301","403388","403400","403401","403402","403488","403500","403600","404100","404200","404300","404400","404500","404600","405100","405200","405300","406100","406200","412100","412200"])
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
   r.actor.position.set(w*[.265,.5,.735][r.slot],-h*.065)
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
