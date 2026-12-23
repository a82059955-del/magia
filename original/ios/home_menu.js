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
  if(/^game:35[13],resource\/movie\/other\/op_movie3\.usm$/.test(c)&&location.hash.startsWith('#/Scene0Top')){
   const page=location.href
   setTimeout(()=>{
    if(page!==location.href)return
    window.nativeCallback({})
    window.iosGame?.notice('当前版本无法播放 scene0 片头，已跳过')
   },20)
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
   22:{voice:0,movie:0},222:{deleteVoice:0,deleteMovie:0},500:{pnote:0},520:{ap:0}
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
