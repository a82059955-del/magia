"""CN 2.2.1 web compatibility. Apply only to the staged copy."""
from pathlib import Path
from cn_web_v17 import once
from cn_web_v21 import stage as previous, between, DRAW

DRAW22=between(DRAW,'b.setWebView(!1);','if(!done)timer=',r'''var sent=false;
function start22(ready){
 if(done)return;
 clearTimeout(timer);
 if(location.href!==page)return cancel();
 if(ready!==1)return finish(true);
 b.setWebView(!1);
 try{sent=window.gameCommand("game:231,"+JSON.stringify(a.gachaResultJson))===true}catch(_){}
 ''')+'''
}
timer=setTimeout(function(){finish(true)},6000);
try{
 window.webkit.messageHandlers.magiaPacks.postMessage({key:"22",op:"gacha"})
 .then(start22,function(){finish(true)})
}catch(_){finish(true)}'''
DRAW22=DRAW22.replace('mg21_draw','mg22_draw').replace('if(fallback)b.', 'if(fallback&&sent)b.').replace('cleanup();b.end','cleanup();if(sent)b.end')

MOVIE=r""" // CN registers pushSceneMovie (351) but no 353.
 const opening=c==='game:353,resource/movie/other/op_movie3.usm'||c==='game:351,resource/movie/other/op_movie3.usm'
 if(opening)c='game:351,resource/movie/other/op_movie3.usm'
 const sent=window.__mgDisplay20?.(c)===true
 if(!done)timer=setTimeout(recover,sent?240000:0)
 if(opening&&sent&&!done){
   let misses=0
   const check=async()=>{
     if(done||location.href!==page)return
     let visible
     try{visible=await window.webkit.messageHandlers.magiaPacks.postMessage({key:'22',op:'movie'})}
     catch{return}
     if(done||location.href!==page||visible!==0)return
     if(++misses===2)return recover()
     probe=setTimeout(check,3000)
   }
   probe=setTimeout(check,4000)
 }
"""

def stage(root):
    previous(root)
    base=Path(root)/'www'/'magica'
    def patch(path,old,new):
        p=base/path
        p.write_text(once(p.read_text(encoding='utf8'),old,new),encoding='utf8')
    patch('js/gacha/GachaAnimation.js',DRAW,DRAW22)
    p=base/'entry.js'
    s=once(p.read_text(encoding='utf8'),'MG21_MEDIA','MG22_MEDIA')
    s=once(s,' let done=false,timer\n function release(){\n   clearTimeout(timer);done=true',
           ' let done=false,timer,probe\n function release(){\n   clearTimeout(probe);clearTimeout(timer);done=true')
    s=between(s,' const sent=window.__mgDisplay20?.(c)===true',' return true\n}',MOVIE)
    p.write_text(s,encoding='utf8')
    # An already open chapter with a single playable section has no visible
    # chapter heading to tap if the keyframe never runs in WKWebView.
    patch('js/view/quest/QuestChapterListPartsView.js','this.sectionList.appendChild(g)',
        '''this.sectionList.appendChild(g);
if(21===Number(this.model.chapterId)&&this.el.classList.contains("open")){
 var list22=this.sectionList,chapter22=this.el;
 setTimeout(function(){
  if(!chapter22.isConnected||!chapter22.classList.contains("open")||!list22.querySelector("li.section:not(.off)"))return;
  if(getComputedStyle(list22).opacity==="0"){
   list22.style.setProperty("animation","none","important");
   list22.style.setProperty("opacity","1","important")
  }
 },650)
}''')
    patch('talk/talk.js','function show(line){','function show(line,key22){')
    patch('talk/talk.js','if(pref.sub)show(phrase)','if(pref.sub)show(phrase,k)')
    patch('talk/talk.js',' timer=setTimeout(()=>el.remove(),duration)',""" const started=performance.now()
 const home=!gallery&&key22&&window.mgVoice?.inspect?.().current===key22
 timer=setTimeout(()=>el.remove(),home?Math.max(9500,line.length*265):duration)
 if(home)Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage(
   {key:'22',op:'duration',cue:key22})).then(ms=>{
   if(!el.isConnected||cue?.voice!==key22||!(ms>0&&ms<=180000))return
   clearTimeout(timer)
   timer=setTimeout(()=>el.remove(),Math.max(0,Math.max(duration,ms+650)-(performance.now()-started)))
 }).catch(()=>{})""")
    # Never advance CREATED to LOTTERY merely because the app relaunched.
    # Keep session validation and the original cancellation/abandon transactions.
    p=base/'entry.js'
    s=once(p.read_text(encoding='utf8'),' function present(request,home=false){',
        ' /* MG22_RECOVERY */\n function present(request,home=false,resume=false){')
    s=once(s,"   if(home&&(!row||page()!=='MyPage'))return",
        """   if(home&&((!row&&!issue)||page()!=='MyPage'))return""")
    s=once(s," if(!issue&&row&&!row.scene0StoryOnly&&window.mgQuestRuntime&&window.mgQuestRunner&&typeof window.resolveNativeBattle==='function'){",
        """ const runnable=!issue&&match&&row&&!row.scene0StoryOnly&&window.mgQuestRuntime&&
   typeof window.mgQuestRunner==='function'&&typeof window.resolveNativeBattle==='function'
 const launch32=!!(runnable&&(!home||resume))
 const trace32=phase=>window.__mgStory18?.(phase,'271_battle',Number(row?.questBattleId)||0)
 // The quest web runtime and its recovery UI share the WKWebView hidden by the native handoff.
 if(!home||resume){
   window.gameCommand('game:400,true')
   trace32(launch32?'requested':'fallback')
 }
 if(launch32){""")
    s=once(s,'   window.mgQuestRuntime.open(row,window.mgQuestRunner()).then(()=>{',
        '   Promise.resolve().then(()=>window.mgQuestRuntime.open(row,window.mgQuestRunner())).then(()=>{trace32("finish");')
    s=once(s,"     showBlocked('战斗未完成，已保留存档。'+String(err&&err.message||''))",
        """     trace32('failed')
     if(home&&page()==='MyPage'){
       present(null,true)
       window.iosGame.notice?.('恢复未完成，请重新选择')
     }else showBlocked('战斗未完成，已保留存档。'+String(err&&err.message||''))""")
    s=once(s,"   const keep=button(home?'暂时保留':'返回主页',async()=>{",
        """   const ordinary=home&&!scene&&(cancel||paid)
   if(ordinary){
     msg.textContent='关卡 '+row.questBattleId+(cancel?' · 尚未扣除 AP。可放弃准备后重新选关。':
       ' · 已消耗 '+row.usedAp+' AP。退出不返还 AP 和活动道具，不发放奖励。')
     if(runnable)button('继续战斗',async()=>{
       const current=window.iosGame.checkPreparation()
       if(!current||current.userQuestBattleResultId!==id||current.questBattleId!==row.questBattleId||
          current.recoveryEpoch!==row.recoveryEpoch||current.preparationOnly!==row.preparationOnly)
         throw Error('出击记录已变更')
       close();present(null,true,true)
     })
   }
   let armed=false,allowConfirm=false
   const keep=button(home?'暂时保留':'返回主页',async()=>{
     if(ordinary){
       if(armed){close();present(null,true);return}
       return
     }""")
    s=once(s,'   if(cancel&&!scene&&window.webkit?.messageHandlers?.magiaPacks){',
        """   if(ordinary)keep.hidden=true
   if(!home&&cancel&&!scene&&window.webkit?.messageHandlers?.magiaPacks){""")
    s=once(s,'     let armed=false,allowConfirm=false\n     const exit=', '     const exit=')
    s=once(s,"         exit.textContent='确认退出本场'",
        """         for(const other of box.querySelectorAll('button'))if(other!==exit&&other!==keep)other.disabled=true
         keep.textContent='保留战斗';keep.hidden=false
         exit.textContent='确认退出本场'""")
    s=once(s,"   const check=()=>{if(page()==='MyPage')present(null,true)}",
        """   const check=()=>{
     if(page()!=='MyPage')return
     if(document.readyState==='loading'||!document.body){
       document.addEventListener('DOMContentLoaded',check,{once:true})
       return
     }
     present(null,true)
   }""")
    s=once(s,"   if(cancel)button(scene?'取消剧情准备':'取消出击准备',async()=>{",
           "   if(cancel)button(scene?'取消剧情准备':'放弃准备',async()=>{")
    p.write_text(s,encoding='utf8')
    patch('engine.js','document.close();window.mg97.bind();window.mgQuest101.bind()',
          'document.close();window.mgQuest101.bind();window.mg97.bind()')

    patch('engine.js','window.iosGame={',r"""// V32.2: inspect the same profile used by quest/start. Never call get during preflight.
 function inspectQuest32(id,quest,epoch){
   const p=requireReservation(id,quest,epoch)
   if(p.scene0StoryOnly||p.recoveryKind||p.tutorialPreparation||
      !Number.isSafeInteger(epoch)||!Number.isSafeInteger(quest)||quest<=0||
      typeof id!=='string'||!id)throw Error('invalid_quest32')
   const a=store.load('progress').profile.battleSession
   if(!a||a.id!==id||a.quest?.questBattleId!==quest)throw Error('stale_quest32')
   const prepared=p.preparationOnly===true&&canCancelPreparation(p)&&a.phase==='CREATED'&&!a.nativeResponse
   const paid=ordinaryPaid(p)&&a.phase==='LOTTERY'&&!!a.nativeResponse
   if(!prepared&&!paid)throw Error('phase_quest32')
   const waves=a.native?.waveList
   if(!Array.isArray(waves)||!waves.length)throw Error('waves_quest32')
   return {phase:a.phase,waves:waves.length}
 }
 window.iosGame={
   inspectQuest32,""")
