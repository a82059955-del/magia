let pickerLimit=36,guideQuery=''
function pickGuide(){
 main.innerHTML=btn('‹ 手记','go(0)')+'<h2>选择看板角色</h2><input placeholder="搜索姓名或编号" value="'+esc(guideQuery)+'" oninput="guideQuery=this.value;pickerLimit=36;guideList()"><div id="guideList"></div>'
 guideList();scrollTo(0,0)
}
function guideList(){
 const cs=Object.values(byN).filter(c=>(c.name+c.n+c.jp).includes(guideQuery))
 document.querySelector('#guideList').innerHTML='<div class="grid">'+cs.slice(0,pickerLimit).map(c=>btn(pic(c)+esc(c.name),'chooseGuide('+c.n+')','card')).join('')+'</div>'+(cs.length>pickerLimit?btn('更多','pickerLimit+=36;guideList()','wide'):'')
}
function chooseGuide(n){state.guide=String(n);state.costume=null;save();go(0)}
function dress(){
 const options=modelOptions(state.guide||'1001')
 if(!options.length)return downloads()
 state.costume=options[(options.indexOf(state.costume)+1)%options.length];save();home()
}
function home(){
 const i=state.last,l=state.read[i]||0,c=byN[state.guide]||byN[1001],options=modelOptions(c.n)
 const num=options.includes(state.costume)?state.costume:options.find(x=>x.endsWith('01'))||options[0]
 if(num)state.costume=num
 const guide=files[5]?(num?'换装 · '+num:'无对应模型'):'下载 Live2D'
 main.innerHTML='<section class="lobby"><div class="toolbar">'+btn('<img src="'+noticeIcon+'" alt=""> 公告','bulletin()')+btn('换背景','wallChange()')+btn('资源管理','downloads()')+'</div><div id="guide">'+pic(c)+'</div><div class="switcher">'+btn('♡ '+esc(c.name)+'  ›','pickGuide()')+btn(guide,'dress()')+'</div><div class="journal"><small>剧情手记　 /　'+(l+1)+' · '+S[i][4]+'</small><h2>'+title(i)+'</h2><p>'+clean(lines(i)[l][1]).slice(0,55)+'</p>'+btn(state.read[i]==null?'开始阅读　›':'继续阅读　›','read('+i+','+l+')','primary')+'</div></section><div class="team shortcuts">'+btn('主线 · 小丘比','read(7,state.read[7]||0)')+btn('剧情插图','resources()')+'</div><div class="flex squad"><h2 style="flex:1">我的编队</h2>'+btn('调整编队','go(1)')+'</div><div class="team members">'+state.team.map(k=>card(C[k])).join('')+'</div>'+btn('进入练习战　→','go(3)','wide primary train')+'<small class="scores">读完 '+S.filter((s,j)=>state.read[j]===s[4]-1).length+' 组　收藏 '+state.fav.length+' 张　胜利 '+state.wins+' 次</small>'
 const el=main.querySelector?.('.lobby')
 if(!el)return
 el.style.setProperty('--bg','url('+wall[state.wall%2||0]+')')
 if(files[4]){
  const paths=[...files[4].map.keys()].filter(k=>k.startsWith('bg/story/bg_adv_')&&k.endsWith('.jpg')).sort()
  const path=state.bgFile||paths.find(k=>k.endsWith('21011.jpg'))||paths[0]
  if(path)artwork(el,4,path,true)
 }
 if(num)showModel(document.querySelector('#guide'),num)
}
function wallChange(){
 state.wall=state.wall?0:1
 if(files[4]){
  const bg=[...files[4].map.keys()].filter(k=>k.startsWith('bg/story/bg_adv_')&&k.endsWith('.jpg')).sort()
  state.bgFile=bg[(bg.indexOf(state.bgFile||'bg/story/bg_adv_21011.jpg')+1)%bg.length]
 }
 save();home()
}
if(native)inspectPacks()
