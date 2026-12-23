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
 const help=()=>note('在“文件”中打开 Magia → Movies，放入同名 MP4、MOV 或 M4V。低画质优先读取文件名末尾带 _low 的版本。')
 async function movie(path){
   const page=location.href,mode=prefs().movie
   const stem=path.split(',')[0].split('/').pop().replace(/\.(usm|mp4|mov|m4v)$/i,'')
   let msg=''
   try{
     if(!mode)msg='视频已在设置中关闭'
     else if(!/^[A-Za-z0-9_-]{1,100}$/.test(stem))msg='影片名称无效'
     else{
       window.mgVoice?.stop()
       const play=name=>window.webkit.messageHandlers.magiaMovies.postMessage(name)
       let result=mode===1&&stem.length<=96?await play(stem+'_low'):'missing'
       if(result==='missing'&&page===location.href)result=await play(stem)
       msg=({missing:'找不到影片，请放入 Magia/Movies/'+stem+'.mp4',failed:'影片无法解码',busy:'请先关闭当前播放器'})[result]||''
     }
   }catch{msg='本地播放器无法启动'}
   setTimeout(()=>{
     if(location.href!==page)return
     window.nativeCallback?.({})
     if(msg)setTimeout(()=>{if(location.href===page)note(msg)},250)
   },20)
 }
 let scene,serial=0
 function clear(){
   serial++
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
   if(/^game:(351|353|361),/.test(c)){movie(c.slice(9));return true}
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
