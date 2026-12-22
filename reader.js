const [routes,positions]=/*ROUTES*/
const branchFiles=new Set(Object.keys(routes).map(i=>S[i][0]+'/'+S[i][1]))
let branchesOnly=false,bookmarksOnly=false
state.bookmarks??={}
state.speed??=1
let timer,playing=false
function stopReader(){clearTimeout(timer);playing=false}
function nextGroup(i){
 const path=S[i][0]+'/'+S[i][1],edges=routes[i]
 if(edges)return edges[0][1]
 let k=i+1
 if(branchFiles.has(path))while(k<S.length&&S[k][0]+'/'+S[k][1]===path)k++
 return k<S.length?k:-1
}
function jump(i,j=0){
 if(i<0)return go(2)
 const here=state.last
 if(here!==i&&S[here][1]===S[i][1]){
  state.steps??={}
  state.steps[i]=here
 }
 read(i,j)
}
function previous(i){
 const from=state.steps?.[i]
 if(from!=null&&S[from][1]===S[i][1])read(from,S[from][4]-1)
 else read(Math.max(0,i-1),0)
}
function bookmark(i,j){
 if(state.bookmarks[i]===j)delete state.bookmarks[i]
 else state.bookmarks[i]=j
 read(i,j)
}
function readerSpeed(i,j){
 state.speed=state.speed===1?1.5:state.speed===1.5?2:1
 read(i,j)
}
function logbook(i){
 stopReader()
 const a=lines(i)
 main.innerHTML='<div class="history">'+btn('‹ 返回阅读','read('+i+','+state.read[i]+')')+'<h2>'+title(i)+'</h2>'+a.map(([who,line],x)=>btn('<div><small>'+(x+1)+'　'+esc(who)+'</small><br>'+clean(line)+'</div>','read('+i+','+x+')','row'+(x===state.read[i]?' current':''))).join('')+'</div>'
 document.querySelector('.current')?.scrollIntoView?.({block:'center'})
}
function toggleChoices(){
 const menu=document.querySelector('.options')
 menu.hidden=!menu.hidden
 if(!menu.hidden)menu.scrollIntoView({block:'center'})
}
function read(i,j){
 releaseArt();token++;clearTimeout(timer)
 const m=S[i],a=lines(i);j=Math.max(0,Math.min(j,a.length-1))
 state.last=i;state.read[i]=j;save()
 const [n,t,c,v,id]=a[j],end=j===a.length-1
 const choices=end&&routes[i]?.[0][0]?routes[i]:null
 const target=nextGroup(i),next=end?'jump('+target+')':'read('+i+','+(j+1)+')'
 if(end)playing=false
 const at=i+','+j
 const tools=btn('‹ 目录','go(2)')+btn('记录','logbook('+i+')')+btn(state.bookmarks[i]===j?'★ 已收藏':'☆ 书签','bookmark('+at+')')+btn(playing?'暂停':'自动','playing=!playing;read('+at+')',playing?'on':'')+btn(state.speed+'×','readerSpeed('+at+')')
 const options=choices?'<div class="options" hidden>'+choices.map(([text,k])=>btn(clean(text),'jump('+k+')','option')).join('')+'</div>':''
 const hasPic=id!=null&&(pictures[id]||archive)
 const visual=slot(id,c)
 const bottom=btn(j?'上一句':'上一组',j?'read('+i+','+(j-1)+')':'previous('+i+')')+btn('重读','read('+i+',0)')+(choices?btn('选择分支',"toggleChoices()",'primary'):btn(end?(target<0?'目录':'下一组'):'下一句',next,'primary'))
 main.innerHTML='<div class="reader"><div class="controls">'+tools+'</div><div class="where">'+title(i)+'　'+(j+1)+' / '+a.length+'</div><section class="canvas '+(hasPic?'illustrated':'')+'"><div class="visual pos'+positions[i][j]+'">'+visual+'</div><div class="dialogue"><b>'+esc(n)+'</b>'+btn(clean(t),choices?"toggleChoices()":next,'words')+'</div>'+options+'</section><div class="foot"><input aria-label="阅读进度" type="range" min="0" max="'+(a.length-1)+'" value="'+j+'" onchange="read('+i+',Number(this.value))"><div class="team">'+bottom+'</div></div></div>'
 storyScene(i,j);loadArt(id);scrollTo(0,0)
 if(playing)timer=setTimeout(()=>read(i,j+1),Math.max(2300,900+t.length*135)/state.speed)
}
