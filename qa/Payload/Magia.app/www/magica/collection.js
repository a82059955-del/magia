'use strict'
const $=id=>document.getElementById(id)
const native=window.webkit?.messageHandlers
const pack=(op,p={})=>native.magiaPacks.postMessage({op,key:'5',...p})
const slot=(op,value='')=>native.magiaSaves.postMessage({op,slot:'collection',value})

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
const catalog={
 '5':['Live2D','cn_base_05.zip',915609476,'轻量版内置 6 套，安装后可用全部 1,240 套模型。已安装时不用重下。'],
 '12':['语音 ①','cn_voice_01.zip',1985163011,'角色语音、部分剧情、音乐和音效。含 7,079 条已匹配的主页语音。'],
 '13':['语音 ②','cn_voice_02_done.zip',1801181697,'补充 69,680 个剧情语音文件。只看角色主页无需下载此包。']
}
catalog['11']=['剧情图片','cn_scenario_img.zip',517376952,'第 11 包 · 4,239 张原图。剧情播放时按需读取。']
catalog['4']=['背景','cn_base_04.zip',790972163,'原版剧情背景 · 第 7 包。安装后自动用于剧情。']
catalog['2']=['图鉴图片','cn_base_02.zip',957669887,'可选补充包 · 按文件路径查找图鉴原图，未匹配时保留缺图提示。']
catalog['6']=['⑥ 战斗模型','cn_base_03.zip',1422289288,'角色与敌人动作、图集和演出。可检查第一关样本，暂不支持进入战斗。']
catalog['9']=['⑨ 战斗特效','cn_base_06.zip',1135265479,'战斗及剧情特效。可检查 126 组战斗特效配对，暂不支持实时播放。']
const keys=['5','4','11','12','13','2','6','9']
// Read only the central directory and selected test files from verified ZIPs.
// This fixture uses the isolated 1011011 / deck 11 test, never the player's save.
async function inspectBattlePack(key,read,progress=()=>{}){
 const size=catalog[key][2],text=new TextDecoder()
 const check=(ok,msg='资源目录异常')=>{if(!ok)throw Error(msg)}
 const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength)
 async function range(offset,n){
  check(offset>=0&&n>0&&n<=8*1024*1024&&offset+n<=size)
  const result=new Uint8Array(n)
  for(let at=0;at<n;at+=1048576){
   const count=Math.min(1048576,n-at)
   const str=atob(await read(key,'read',{offset:offset+at,size:count}))
   check(str.length===count,'资源读取不完整')
   for(let i=0;i<count;i++)result[at+i]=str.charCodeAt(i)
  }
  return result
 }
 // Pack 6 also has a ZIP64 end record with matching 32-bit directory values.
 const end=view(await range(size-22,22))
 check(end.getUint32(0,true)===0x06054b50&&end.getUint32(4,true)===0&&end.getUint16(20,true)===0)
 const start=end.getUint32(16,true),len=end.getUint32(12,true)
 if(start+len===size-98){
  const ext=view(await range(size-98,76))
  check(ext.getUint32(0,true)===0x06064b50&&ext.getUint32(56,true)===0x07064b50&&
    Number(ext.getBigUint64(64,true))===size-98&&Number(ext.getBigUint64(32,true))===end.getUint16(10,true)&&
    Number(ext.getBigUint64(40,true))===len&&Number(ext.getBigUint64(48,true))===start)
 }else check(start+len===size-22)
 const raw=await range(start,len),dir=view(raw),entries=new Map()
 let p=0
 for(let i=0;i<end.getUint16(10,true);i++){
  check(p+46<=len&&dir.getUint32(p,true)===0x02014b50)
  const n=dir.getUint16(p+28,true),next=p+46+n+dir.getUint16(p+30,true)+dir.getUint16(p+32,true)
  check(next<=len&&n>0)
  const name=text.decode(raw.subarray(p+46,p+46+n))
  const offset=dir.getUint32(p+42,true),packed=dir.getUint32(p+20,true),length=dir.getUint32(p+24,true)
  check(!entries.has(name)&&offset+30+packed<=start)
  if(!name.endsWith('/')){
   check(length&&packed&&!(dir.getUint16(p+8,true)&1)&&dir.getUint16(p+10,true)===8)
   entries.set(name,{offset,packed,length})
  }
  p=next
 }
 check(p===len)
 const prefix='madomagi/resource/image_native/'
 if(key==='9'){
  const paths=[...entries.keys()].filter(x=>x.startsWith(prefix+'effect/quest_v2/'))
  const pairs=paths.filter(x=>x.endsWith('.vfxb')&&entries.has(x.slice(0,-5)+'.mobile.vfxt'))
  check(paths.length===252&&pairs.length===126,'战斗特效配对不完整')
  return '目录检查通过 · 126 组战斗特效文件配对完整'
 }
 check(key==='6')
 const folder=prefix+'mini/anime_v2/'
 async function extract(file){
  const path=folder+file,e=entries.get(path)
  check(e&&e.length<=4*1024*1024,'缺失或异常 · '+file)
  const h=view(await range(e.offset,30))
  check(h.getUint32(0,true)===0x04034b50&&h.getUint16(8,true)===8)
  const n=h.getUint16(26,true),extra=h.getUint16(28,true)
  check(e.offset+30+n+extra+e.packed<=start)
  const b=await range(e.offset+30,n+extra+e.packed)
  check(text.decode(b.subarray(0,n))===path)
  const stream=new Blob([b.subarray(n+extra)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const out=await new Response(stream).arrayBuffer()
  check(out.byteLength===e.length,'解压长度异常 · '+file)
  return text.decode(out)
 }
 const units=['210100_r','200100_r','100101_r','400101_r','710300_l',
              '210100_m_r','200100_m_r','100101_m_r','400100_m_r','100100_d_r']
 let frames=0,motions=0
 for(const [i,id] of units.entries()){
  progress('主线 1011011 样本 · '+(i+1)+' / '+units.length)
  const stem='mini_'+id
  const data=JSON.parse(await extract(stem+'.ExportJson'))
  const tiles=new Set()
  check(data.config_file_path.length>0)
  for(const file of data.config_file_path){
   const plist=await extract(file)
   const png=plist.match(/<key>textureFileName<\/key>\s*<string>([^<]+)<\/string>/)?.[1]
   check(png&&entries.has(folder+png),'缺少图集 · '+file)
   for(const match of plist.matchAll(/<key>([^<]+\.png)<\/key>/g))tiles.add(match[1])
  }
  const bones=new Map(data.armature_data.flatMap(a=>a.bone_data.map(b=>[b.name,b.display_data])))
  for(const animation of data.animation_data)for(const m of animation.mov_data){
   motions++
   for(const track of m.mov_bone_data)for(const f of track.frame_data){
    frames++
    const idx=f.dI??0
    if(idx<0)continue
    const sprite=bones.get(track.name)?.[idx]?.name
    check(typeof sprite==='string'&&(!sprite.endsWith('.png')||tiles.has(sprite)),'部件引用异常 · '+id+' / '+m.name)
   }
  }
 }
 check(frames===26419&&motions===137,'样本动作数量不符')
 return '主线 1011011 样本通过 · 10 套动作数据，'+motions+' 个动作，'+frames+' 个关键帧'
}

let batch=[],planned='',notice='',available=[]
const summary=document.createElement('div')
summary.id='bundle'
summary.innerHTML='<div><b></b><small></small></div><button type="button"></button><button type="button">全部校验</button>'
$('tabs').before(summary)
const [all,checkAll]=summary.querySelectorAll('button')
function cancelBatch(reason){
 batch=[];planned='';notice=reason
}
function updateBatch(states,active){
 available=keys.filter((k,i)=>states[i]&&states[i].size===catalog[k][2]&&states[i].file===catalog[k][1])
 const state=k=>states[keys.indexOf(k)]
 const missing=available.filter(k=>!state(k).ready)
 const total=missing.reduce((a,k)=>a+catalog[k][2],0)
 const done=available.length-missing.length
 summary.querySelector('b').textContent='已装 '+done+' / '+available.length+(total?' · 缺 '+amount(total):'')
 summary.querySelector('small').textContent=batch.length?'前台队列剩 '+batch.length+' 项，离开页面会停止排队':notice||'仅统计本机支持的下载包'
 all.textContent=batch.length?'取消排队':planned?'确认下载':'补齐可下载包'
 all.disabled=busy||(!batch.length&&(!!active||!missing.length))
 checkAll.disabled=busy||!!active||!!batch.length||!done
 all.onclick=()=>run(async()=>{
  if(batch.length){cancelBatch('已取消排队，当前下载可单独暂停');return}
  const list=missing.join(',')
  if(planned!==list){
   planned=list;notice=missing.map(k=>catalog[k][0]).join('、')+' · 建议 Wi-Fi';return
  }
  planned=''
  if(state(missing[0]).free>=0&&state(missing[0]).free<total){notice='剩余空间不足，未开始下载';return}
  batch=missing.slice();notice='';describe(batch[0])
  try{await invoke(batch[0],'download')}catch(e){cancelBatch(String(e))}
 })
 checkAll.onclick=()=>run(async()=>{
  planned='';const bad=[]
  for(const k of available.filter(k=>state(k).ready)){
   summary.querySelector('small').textContent='校验中 · '+catalog[k][0]
   try{if(!await invoke(k,'verify'))bad.push(k)}catch{bad.push(k)}
  }
  notice=bad.length?'请重装 '+bad.map(k=>catalog[k][0]).join('、'):'全部已装包校验通过'
  if(bad.length)describe(bad[0])
 })
}

let selected='5',serial=0,downloading=false,confirmKey='',messages={}
const amount=n=>n>=1e9?(n/1e9).toFixed(2)+' GB':(n/1e6).toFixed(1)+' MB'
const invoke=(key,op,p={})=>pack(op,{key,...p})
function describe(key){
 selected=key;confirmKey=''
 $('actions').replaceChildren();$('msg').textContent=''
 $('status').textContent='检查资源…'
 $('summary').textContent=catalog[key][3]
 $('warning').hidden=!['12','13'].includes(key)
 $('filename').textContent=catalog[key][1]+' · '+amount(catalog[key][2])+' · SHA-256'
 $('progress').value=0
}
function selectPack(key){
 if(busy||batch.length)return
 planned='';describe(key);refresh()
}
for(const key of keys){
 const b=document.createElement('button');b.id='tab'+key;b.textContent=catalog[key][0]
 b.onclick=()=>selectPack(key);$('tabs').append(b)
}
function action(label,fn){
 const b=document.createElement('button');b.textContent=label
 b.onclick=()=>run(fn);$('actions').append(b)
}
async function run(fn){
 if(busy)return
 const key=selected
 busy=true;all.disabled=checkAll.disabled=true;serial++;messages[key]='';$('actions').replaceChildren();$('msg').textContent=''
 try{await fn(key)}catch(e){messages[key]=String(e)}
 finally{busy=false;await refresh()}
}
function remove(key){
 if(confirmKey!==key){
  confirmKey=key;messages[key]='再次点移除将清除此包、断点及对应缓存，保留存档与其他资源。';return
 }
 confirmKey='';return invoke(key,'remove')
}
let watchingAAC=false
function renderAAC(key,s){
 const a=s.aac||{},phase=a.phase
 watchingAAC=false
 if(!['12','13'].includes(key)||!s.ready)return
 const phaseName={index:'正在索引',running:'转换中',paused:'已暂停',space:'空间不足',error:'请重新校验语音包',done:'扫描完成'}
 const done=a.done||0,total=a.total||0,skip=a.skip||0
 const label=phaseName[phase]||'等待索引'
 $('status').textContent='已安装 · AAC '+label+(total?' · '+done+'/'+total+' · 已转 '+(done-skip)+' · 跳过 '+skip:'')
 if(total){
   $('progress').max=total
   $('progress').value=done
 }
 watchingAAC=!phase||phase==='index'||phase==='running'
 if(phase==='running')action('暂停转换',k=>invoke(k,'aacPause'))
 if(phase==='paused'||phase==='space')action('继续转换',k=>invoke(k,'aacResume'))
}

async function refresh(){
 if(busy)return
 const tick=++serial,key=selected
 try{
  const states=await Promise.all(keys.map(k=>invoke(k,'status').catch(()=>null)))
  if(tick!==serial||busy)return
  const model=states[0],s=states[keys.indexOf(key)],active=keys.find((k,i)=>states[i]?.active)
  if(batch.length&&!active){
   const was=batch[0]
   while(batch.length&&states[keys.indexOf(batch[0])]?.ready)batch.shift()
   if(!batch.length)cancelBatch('下载队列已完成')
   else if(was===batch[0]||!states[keys.indexOf(batch[0])]){
    cancelBatch('队列已停止，请检查下载状态')
   }else{
    const next=batch[0];describe(next)
    return run(async()=>{try{await invoke(next,'download')}catch(e){cancelBatch(String(e))}})
   }
  }
  updateBatch(states,active)
  downloading=!!active
  mgMusic.download(downloading&&$('panel').open)
  if(model&&ready!==model.ready){
   const wanted=$('outfit').value;ready=model.ready
   if(current){if(ready)state.fits[current.id]=wanted;choose(current)}
  }
  keys.forEach((k,i)=>{
   const el=$('tab'+k),st=states[i]
   el.setAttribute('aria-pressed',String(k===key))
   el.textContent=catalog[k][0]+(st?.ready?' ✓':st?.active?' ↓':st?.paused?' Ⅱ':'')
  })
  if(key==='11'&&(!s||s.file!==catalog[key][1])){
   $('actions').replaceChildren();$('status').textContent='播放剧情时点顶部「插图包」，选择原始 ZIP 即可。'
   $('msg').textContent='此安装包支持临时读取，重开游戏或重新载入页面后需再次选择。'
   return
  }
  if(!s)throw Error('资源服务不可用')
  const size=catalog[key][2]
  if((s.size&&s.size!==size)||(s.file&&s.file!==catalog[key][1]))throw Error('版本不符，请重新安装完整客户端')
  $('actions').replaceChildren()
  $('progress').max=size;$('progress').value=s.ready?size:Math.max(0,s.bytes||0)
  $('space').textContent=s.free>=0?'可用空间约 '+amount(s.free):''
  $('msg').textContent=messages[key]||s.error||''
  $('status').textContent=s.ready?'已安装':s.active?(s.bytes>=size?'正在校验…':'下载中 '+Math.min(100,Math.max(0,s.bytes)/size*100).toFixed(1)+'% · 请保持前台'):s.paused?'已暂停 · 可尝试续传':'未安装 · 建议使用 Wi-Fi'
  if(s.active){
   if(s.bytes<size)action('暂停',async k=>{cancelBatch('已停止排队');if(!await invoke(k,'pause'))messages[k]='未保存断点，需重新下载'})
   return
  }
  renderAAC(key,s)
  if(s.ready&&(key==='6'||key==='9'))action(key==='6'?'检查首关样本':'检查特效配对',async k=>{
    $('status').textContent='正在读取目录…'
    try{
      messages[k]=await inspectBattlePack(k,invoke,t=>{$('status').textContent=t})
    }catch(err){
      messages[k]='检查未完成 · '+String(err.message||err)+'。可尝试重新校验。'
    }
  })
  if(s.ready)action('重新校验',async k=>{
   $('status').textContent='正在校验…'
   messages[k]=await invoke(k,'verify')?'校验通过':'校验失败，请移除后重新安装'
  })
  else if(active)action('查看当前下载',()=>describe(active))
  else{
   action(s.paused?'继续下载':'下载',async k=>{confirmKey='';await invoke(k,'download')})
   action('从文件导入',()=>{$('file').click()})
  }
  if(s.partial&&!s.ready)action('清理未完成导入',k=>invoke(k,'discardImport'))
  if(s.ready||s.paused)action('移除',remove)
 }catch(e){
  if(tick===serial){$('actions').replaceChildren();$('status').textContent=String(e)}
 }
}
$('file').onchange=()=>{
 const f=$('file').files[0];$('file').value='';if(!f)return
 run(async key=>{
  const size=catalog[key][2]
  if(f.size!==size)throw Error('文件大小不符，请选择原始 '+catalog[key][1])
   for(let i=0;i<size;i+=1048576){
    const str=await new Promise((ok,no)=>{const rd=new FileReader();rd.onload=()=>ok(rd.result.split(',')[1]);rd.onerror=()=>no(rd.error);rd.readAsDataURL(f.slice(i,i+1048576))})
    await invoke(key,'import',{offset:i,data:str})
    $('status').textContent='导入中 · 请保持前台';$('progress').value=i+1048576
   }
   $('status').textContent='正在校验…'
   if(!await invoke(key,'finish'))throw Error('导入失败，请核对版本与可用空间')
 })
}
mgMusic.controls($('mgPackMusic'))
$('panel').addEventListener('close',()=>{mgMusic.download(false);mgMusic.stop()})
function openPacks(key){
 if(!$('panel').open)$('panel').showModal()
 selectPack(key)
}
$('packs').onclick=()=>openPacks(selected)
$('close').onclick=()=>$('panel').close()
setInterval(()=>{if(!busy&&(downloading||(watchingAAC&&$('panel').open)))refresh()},1200)
async function init(){
 rows=await fetch('collection/list.json').then(r=>r.json())
 try{const raw=await slot('read');if(raw){const s=JSON.parse(raw);if(!Array.isArray(s.favorites)||!s.fits)throw Error();state=s}}catch{locked=true}
 await refresh()
 const r=rows.find(r=>r.id===state.id)||rows[0]
 if(!r.name)$('filter').value='other'
 render();choose(r)
 if(location.hash==='#packs')openPacks('5')
 if(location.hash==='#battlePacks')openPacks('6')
 document.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
}
init().catch(e=>notify('图鉴初始化失败 '+String(e)))
