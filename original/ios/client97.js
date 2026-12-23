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
 function browse(cg=false){
   close()
   const box=view=el('section',document.body,null,'position:fixed;inset:4vh max(6vw,env(safe-area-inset-left));z-index:2147483647;background:#fffcf8;border-radius:22px;box-shadow:0 0 0 200vw #20152696;padding:16px;display:flex;flex-direction:column;gap:10px')
   box.id='mgBrowse'
   const head=el('header',box,null,'display:flex;gap:10px;align-items:center')
   const input=el('input',head,null,'width:35%;min-width:0;flex:1;border:1px solid #dbb9c7;border-radius:12px;padding:7px;font-size:17px;user-select:text;-webkit-user-select:text')
   input.placeholder=cg?'搜索章节或图片编号':'搜索名称或编号'
   let mode=0
   const fav=prefs(),filter=btn(head,'全部',()=>{mode=(mode+1)%(cg||route()==='StoryCollection'?2:4);filter.textContent=['全部','已收藏','已解锁','未解锁'][mode];draw(0)})
   if(!cg&&route()!=='StoryCollection')btn(head,'读取图片包',window.mgArt97.choose)
   btn(head,'关闭',close)
   const body=el('div',box,null,'flex:1;overflow:auto;touch-action:pan-y;min-height:0')
   const foot=el('footer',box,null,'display:flex;justify-content:center;align-items:center;gap:16px')
   const prev=btn(foot,'上一页',()=>draw(page-1)),count=el('span',foot,null,'font:16px system-ui;color:#53253a'),next=btn(foot,'下一页',()=>draw(page+1))
   const items=cg?stills:route()==='StoryCollection'?stories():all('[data-archive]').map(node=>({node,id:node.dataset.archive,label:node.dataset.label,open:node.dataset.unlocked==='1'}))
   function draw(index){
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
       const b=btn(line,(cg||r.type?'':r.id.slice(1)+'　')+r.label,()=>{if(cg)return show(rows,page*12+j);close();if(r.type)jump(r.type,r.node.dataset.chapter);else tap(r.node)})
       b.style.flex='1';b.style.textAlign='left';b.disabled=!r.open
       if(r.open){
         const star=btn(line,fav.has(r.id)?'★':'☆',()=>{
           if(fav.has(r.id))fav.delete(r.id);else fav.add(r.id)
           const value=encodeURIComponent(JSON.stringify([...fav]))
           if(value.length>3700){fav.delete(r.id);return notice('收藏空间已满')}
           document.cookie='mgFav97='+value+'; Path=/magica/; Max-Age=31536000; SameSite=Strict'
           if(prefs().has(r.id)!==fav.has(r.id))return notice('收藏保存失败')
           draw(page)
         })
         star.style.fontSize='21px'
       }
     })
   }
   input.oninput=()=>draw(0);draw(0)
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
   if(c.startsWith("game:481,")&&route()==="CharaCollection"){
     try{const {voice}=JSON.parse(c.slice(9));if(/^vo_[a-zA-Z0-9_-]+$/.test(voice)){window.mgVoice.play(voice);return true}}catch{}
   }
   if(c.startsWith('game:120,')&&route()!=='MyPage'){
     const key=c.slice(9).split(',')[0]
     if(/^vo_[a-zA-Z0-9_-]+$/.test(key)){window.mgVoice.play(key);return true}
   }
   if(c==='game:121')window.mgVoice.stop()
   if(route()==='StoryCollection'&&c==='game:27,saveDataCallback'){
     setTimeout(()=>window.saveDataCallback?.({}),0);return true
   }
   if(routes.includes(route())&&/^game:(351|353|361),/.test(c)){
     const url=location.href
     setTimeout(()=>{if(location.href===url){window.nativeCallback?.({});notice('此版本还不能播放 USM 影片')}},50)
     return true
   }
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
