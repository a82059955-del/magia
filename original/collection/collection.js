'use strict'
const $=id=>document.getElementById(id)
const native=window.webkit?.messageHandlers
const pack=(op,p={})=>native.magiaPacks.postMessage({op,key:'5',...p})
const slot=(op,value='')=>native.magiaSaves.postMessage({op,slot:'collection',value})
const size=915609476
let rows=[],current,state={favorites:[],fits:{}},ready=false,busy=false,locked=false
let engine,actor,full=false,rev=0,urls=[],ranges,queue=Promise.resolve()
const notify=s=>$('notice').textContent=s
const fav=r=>state.favorites.includes(r.id)
const title=r=>(r.cn||r.name||'模型组 '+r.id)+(r.title?' · '+r.title:'')
function save(){
 if(locked)return
 const raw=JSON.stringify(state)
 queue=queue.then(()=>slot('write',raw)).catch(()=>{locked=true;notify('图鉴保存失败，请检查空间')})
}
function render(){
 const key=$('query').value.replace(/\s/g,'').toLowerCase(),filter=$('filter').value
 const hits=rows.filter(r=>(filter==='star'?fav(r):filter==='other'?!r.name:filter==='title'?r.title:r.name)&&
  (r.id+r.name+title(r)+r.models.map(x=>x[0]).join(' ')).replace(/\s/g,'').toLowerCase().includes(key))
 $('count').textContent=hits.length+' 项'
 const grid=$('grid');grid.replaceChildren()
 if(!hits.length){grid.textContent=filter==='star'?'点爱心收藏角色':'没有匹配项';return}
 for(const r of hits){
  const btn=document.createElement('button');btn.dataset.id=r.id;btn.setAttribute('aria-pressed',current===r)
  if(r.image){const img=new Image();img.loading='lazy';img.src=r.image;img.alt='';btn.append(img)}
  const label=document.createElement('span');label.textContent=r.cn||r.name||r.id;btn.append(label)
  const sub=document.createElement('small');sub.textContent=r.title||r.models.length+' 款';btn.append(sub)
  if(fav(r)){const mark=document.createElement('i');mark.textContent='♥';btn.append(mark)}
  btn.onclick=()=>choose(r);grid.append(btn)
 }
}
function choose(r){
 current=r;state.id=r.id
 $('name').textContent=title(r);$('code').textContent=r.id;$('fav').textContent=fav(r)?'♥':'♡'
 $('outfit').replaceChildren(...r.models.map(([id,label,local])=>new Option((label||'模型')+' · '+id+(!local&&!ready?'  ↓':''),id)))
 const fit=r.models.find(x=>x[0]===$('query').value.trim())||r.models.find(x=>x[0]===state.fits[r.id])||r.models[0]
 $('outfit').value=fit[0]
 for(const b of $('grid').children)b.setAttribute('aria-pressed',b.dataset.id===r.id)
 display(fit)
}
function layout(){
 if(!engine)return
 const w=$('stage').clientWidth,h=$('stage').clientHeight
 engine.renderer.resize(w,h)
 if(actor){
  actor.scale.set(h*(full?.76:1.60)*mgTalk.pref.scale/100/actor.internalModel.height)
  actor.position.set(w*(.5+mgTalk.pref.shift/100),full?0:-h*.05)
 }
}
function clear(){
 if(actor){engine.stage.removeChild(actor);actor.destroy({children:true,texture:true,baseTexture:true});actor=null}
 urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
 engine?.stop();$('stage').replaceChildren();$('stage').dataset.mode='loading'
}
async function bytes([offset,n,len,method]){
 const parts=[]
 for(let i=0;i<n;i+=1048576){
  const str=atob(await pack('read',{offset:offset+i,size:Math.min(1048576,n-i)}))
  const a=new Uint8Array(str.length)
  for(let j=0;j<a.length;j++)a[j]=str.charCodeAt(j)
  parts.push(a)
 }
 const blob=new Blob(parts)
 const data=method===8?await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer():await blob.arrayBuffer()
 if(data.byteLength!==len)throw Error('文件长度异常')
 return data
}
async function settings(id,path,tmp,ticket){
 ranges??=await fetch('collection/ranges.json').then(r=>r.json())
 const [cfg,files]=ranges[id],map={}
 for(const [name,range] of Object.entries(files)){
  if(ticket!==rev)throw Error('已切换')
  const type=name.endsWith('.png')?'image/png':name.endsWith('.json')?'application/json':'application/octet-stream'
  map[name]=URL.createObjectURL(new Blob([await bytes(range)],{type}));tmp.push(map[name])
 }
 const model=new PIXI.live2d.Cubism4ModelSettings({...cfg,url:path})
 model.resolveURL=file=>map[file]
 return model
}
async function display([id,label,local]){
 mgTalk.stop()
 mgTalk.attach({actor:()=>actor,host:()=>$('stage'),id:()=>id,layout})
 const ticket=++rev,tmp=[]
 clear();notify('正在加载…')
 const card=msg=>{
  if(current.image){const img=new Image();img.src=current.image;$('stage').replaceChildren(img)}
  $('stage').dataset.mode='card';notify(msg)
 }
 if(!local&&typeof DecompressionStream==='undefined'){card('当前系统不支持扩展模型解压');return}
 if(!local&&!ready){card('需要扩展包 · 点左上方「资源包」');return}
 state.fits[current.id]=id;save()
 try{
  PIXI.live2d.config.sound=false
  engine??=new PIXI.Application({backgroundAlpha:0,resolution:Math.min(devicePixelRatio,1.5),autoDensity:true,antialias:true})
  const path=location.origin+'/magica/home/'+id+'/model.model3.json'
  const src=local?path:await settings(id,path,tmp,ticket)
  if(ticket!==rev)return
  const next=await PIXI.live2d.Live2DModel.from(src,{autoInteract:false,motionPreload:'IDLE'})
  if(ticket!==rev){next.destroy();return}
  urls=tmp.splice(0);actor=next;actor.anchor.set(.5,0);engine.stage.addChild(actor)
  $('stage').replaceChildren(engine.view);layout();engine.start()
  $('stage').dataset.mode='live';notify(locked?'图鉴只读，未覆盖旧记录':'')
 }catch(e){
  console.warn('Model',id,String(e))
  if(ticket===rev)card('模型加载失败 · '+id+'，请切换服装或校验资源')
 }finally{tmp.forEach(u=>URL.revokeObjectURL(u))}
}
$('stage').onclick=()=>{if(actor)mgTalk.say()}
$('talkBtn').onclick=()=>{if(current)mgTalk.panel()}
$('zoom').onclick=()=>{full=!full;$('zoom').textContent=full?'半身':'全身';layout()}
addEventListener('resize',layout)
$('fav').onclick=()=>{
 if(!current||locked)return
 state.favorites=fav(current)?state.favorites.filter(id=>id!==current.id):[...state.favorites,current.id]
 $('fav').textContent=fav(current)?'♥':'♡';save();render()
}
$('query').oninput=$('filter').onchange=()=>{render();$('grid').scrollTop=0}
$('outfit').onchange=()=>display(current.models[$('outfit').selectedIndex])
for(const [key,step] of [['prev',-1],['next',1]])$(key).onclick=()=>{
 if(!current)return
 const el=$('outfit');el.selectedIndex=(el.selectedIndex+step+el.length)%el.length;el.onchange()
}
document.querySelector('a').onclick=async e=>{e.preventDefault();await queue;location.replace('/magica/index.html')}
function action(label,fn){
 const b=document.createElement('button');b.textContent=label
 b.onclick=()=>run(fn);$('actions').append(b)
}
async function run(fn){
 if(busy)return
 busy=true;$('actions').replaceChildren();$('msg').textContent=''
 try{await fn()}catch(e){$('msg').textContent=String(e)}
 finally{busy=false;await refresh()}
}
let serial=0,downloading=false
async function refresh(){
 const tick=++serial
 try{
  const s=await pack('status')
  if(tick!==serial||busy)return
  downloading=s.active
  mgMusic.download(s.active && $('panel').open)
  if(ready!==s.ready){const wanted=$('outfit').value;ready=s.ready;if(current){if(ready)state.fits[current.id]=wanted;choose(current)}}
  $('actions').replaceChildren()
  document.querySelector('progress').value=ready?size:s.bytes
  $('status').textContent=ready?'已安装':s.active?'下载中 '+(s.bytes/size*100).toFixed(1)+'% · 请保持前台':s.paused?'已暂停':s.error||'未安装 · 建议连接 Wi-Fi'
  if(s.active){action('暂停',async()=>{if(!await pack('pause'))$('msg').textContent='未保存断点，需重新下载'});return}
  if(ready)action('重新校验',async()=>{$('status').textContent='正在校验…';$('msg').textContent=await pack('verify')?'校验通过':'校验失败，请移除后重新安装'})
  else{
   action(s.paused?'继续下载':'下载',()=>pack('download'))
   action('从文件导入',()=>{$('file').click()})
  }
  if(ready||s.paused)action('移除',()=>{if($('panel').dataset.confirm==='yes'){delete $('panel').dataset.confirm;return pack('remove')}
   $('panel').dataset.confirm='yes';$('msg').textContent='再次点移除，将删除扩展包和断点，保留收藏与存档'
  })
 }catch(e){$('status').textContent='无法连接本机资源管理器'}
}
$('file').onchange=()=>{
 const f=$('file').files[0];$('file').value='';if(!f)return
 run(async()=>{
  if(f.size!==size)throw Error('文件大小不符，请选择原始 cn_base_05.zip')
  for(let i=0;i<size;i+=1048576){
   const str=await new Promise((ok,no)=>{const rd=new FileReader();rd.onload=()=>ok(rd.result.split(',')[1]);rd.onerror=()=>no(rd.error);rd.readAsDataURL(f.slice(i,i+1048576))})
   await pack('import',{offset:i,data:str})
   $('status').textContent='导入中 · 请保持前台';document.querySelector('progress').value=i+1048576
  }
  $('status').textContent='正在校验…'
  if(!await pack('finish'))throw Error('导入失败，请核对版本与可用空间')
 })
}
mgMusic.controls($('mgPackMusic'))
$('panel').addEventListener('close',()=>{mgMusic.download(false);mgMusic.stop()})
$('packs').onclick=()=>{delete $('panel').dataset.confirm;$('panel').showModal();refresh()}
$('close').onclick=()=>$('panel').close()
setInterval(()=>{if(!busy&&downloading)refresh()},1000)
async function init(){
 rows=await fetch('collection/list.json').then(r=>r.json())
 try{const raw=await slot('read');if(raw){const s=JSON.parse(raw);if(!Array.isArray(s.favorites)||!s.fits)throw Error();state=s}}catch{locked=true}
 await refresh()
 const r=rows.find(r=>r.id===state.id)||rows[0]
 if(!r.name)$('filter').value='other'
 render();choose(r)
 document.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
}
init().catch(e=>notify('图鉴初始化失败 '+String(e)))
