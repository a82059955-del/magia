"""V21. Keep native scenes and the original callback owners together."""
from pathlib import Path
from cn_web_v17 import once
from cn_web_v20 import stage as previous
from cn_sync188 import sync

MEDIA=r"""
/* MG21_MEDIA */
function mgMedia21(c){
 if(/^game:(231|233|352)(?:,|$)/.test(c))return window.__mgDisplay20?.(c)===true
 if(!/^game:(351|353|361),/.test(c))return false
 const page=location.href
 let done=false,timer
 function release(){
   clearTimeout(timer);done=true
   window.jQuery?.('#commandDiv').off('.mgMovie21')
   window.removeEventListener('hashchange',release)
 }
 function recover(){
   if(done||location.href!==page)return release()
   release()
   window.__mgDisplay20?.('game:352')
   window.gameCommand('game:400,true')
   window.nativeCallback?.({})
   window.iosGame?.notice?.('影片未能播放，请检查本地影片文件')
 }
 window.jQuery?.('#commandDiv').one('nativeCallback.mgMovie21',release)
 window.addEventListener('hashchange',release)
 const sent=window.__mgDisplay20?.(c)===true
 if(!done)timer=setTimeout(recover,sent?240000:0)
 return true
}
"""
DRAW=r"""/* mg21_draw */
var page=location.href,done=false,timer,div=$("#commandDiv");
function cleanup(){
 clearTimeout(timer);div.off(".mgDraw21");window.removeEventListener("hashchange",cancel);
}
function cancel(){if(done)return;done=true;cleanup();b.endGachaAnimation();b.setWebView(!0)}
function finish(fallback){
 if(done)return;
 if(location.href!==page)return cancel();
 done=true;cleanup();
 if(fallback)b.endGachaAnimation();
 b.setWebView(!0);
 if(a.tutorialId)a.tutorialUtil[a.tutorialId]();else location.href="#/GachaResult"
}
div.on("nativeCallback.mgDraw21",function(_,result){if(result==="GachaResult")finish(false)});
window.addEventListener("hashchange",cancel);
b.setWebView(!1);
var sent=false;
try{sent=window.gameCommand("game:231,"+JSON.stringify(a.gachaResultJson))===true}catch(_){}
if(!done)timer=setTimeout(function(){finish(true)},sent?90000:0)"""
OPENING=r"""l=function(a){
 var page=location.href;
 function fail(msg){
  b.ready.target.className="";b.androidKeyStop=!1;b.androidKeyForceStop=!1;c.setWebView(!0);
  a.callback?a.callback():(c.changeBg(e.bgName),c.startBgm(e.bgmName),b.ready.hide());
  new b.PopupClass({popupId:"movieCheck21",title:"影片无法播放",content:msg,closeBtnText:"确定"})
 }
 Promise.resolve().then(function(){return window.webkit.messageHandlers.magiaPacks.postMessage({key:"21",op:"opening"})})
 .then(function(state){
   if(location.href!==page)return;
   if(state===1)return __cnScene0OriginalMovie(a);
   fail(state===0?"未找到 op_movie3.usm，请检查影片解压目录。":"op_movie3.usm 文件头异常，请检查影片文件。")
 },function(){if(location.href===page)fail("无法检查影片，请查看本地日志。")})
}"""
VOICE=r"""const playScene21=async()=>{
     const resolve=async cue=>{
       if(typeof cue!=='string'||!/^fullvoice\/section_(event_)?\d+\/vo_full_902/.test(cue))return cue
       try{return await window.webkit.messageHandlers.magiaPacks.postMessage({key:'21',op:'voice',cue})||cue}
       catch{return cue}
     }
     const cues=await Promise.all([].concat(voice||[]).map(resolve))
     if(!closed&&current()===line&&panel.isConnected&&mode==='line'&&window.mg99.prefs().voice)
       window.mgVoice?.play(cues)
    }
    if(/^902/.test(id)){window.mgVoice?.stop();void playScene21()}
    const playback=/^902/.test(id)?null:window.mgVoice?.play(voice)"""
HOME=r"""
 window.mgStoryStart21=()=>{
   ++seq;observer?.disconnect();pending=null;wanted='';active=''
   if(host){delete host.dataset.render;delete host.dataset.pending}
   host=null
   if(!engine)return
   engine.stop();engine.view.remove();mgTalk.stop()
   removePartner()
   if(actor){
     engine.stage.removeChild(actor)
     actor.destroy({children:true,texture:!!urls.length,baseTexture:!!urls.length})
     actor=null;clearUrls(urls)
   }
 }
"""
QUEST=r"""c=Object.assign({},c,{questBattle:Object.assign({},c.questBattle)});
for(var slot21=1;slot21<=3;slot21++){
 var name21="missionMaster"+slot21,master21=c.questBattle[name21];
 if(!master21||typeof master21.description!=="string")
   c.questBattle[name21]=Object.assign({},master21,{description:""})
}
c.missionRewardCode={itemCode:"",rewardType:""};"""
ARENA=""";setTimeout(function(){
 var wrap=a.doc.querySelector("#ArenaFreeRank #matchingWrap");
 if(!wrap)return;
 wrap.querySelectorAll("li.enemyWrap").forEach(function(row){
   if(getComputedStyle(row).opacity==="0"){
     row.style.setProperty("animation","none","important");
     row.style.setProperty("opacity","1","important");
     row.style.setProperty("transform","none","important")
   }
 })
},850)"""

def between(s,left,right,new):
    a=s.index(left)
    return s[:a]+new+s[s.index(right,a+len(left)):]

def stage(root):
    previous(root)
    update(Path(root)/'www'/'magica')

def update(base):
    def read(name):return (base/name).read_text(encoding='utf8')
    def write(name,s):(base/name).write_text(s,encoding='utf8')
    eng=once(read('engine.js'),' setInterval(addRoutes,1000)','')
    eng=between(eng,'function addRoutes(){','\n})();','')
    eng=sync(base,eng)
    # Offline Android's verified June 8 calendar preset. Keep the account
    # clock, explicit selections, and other features independent.
    eng=once(eng,'    function contentTime(){','''    /* MG21_UPSTREAM_188 */
    function drawTime21(){
      var at=contentTime();
      return currentProfile.contentClock||towerTime||at<="2024/07/31 14:59:59"?at:"2024/06/08 12:00:00";
    }
    function contentTime(){''')
    for left,right in [('output.body.gachaScheduleList=gacha.schedule','return output;'),('var selectedGacha=gacha.select','return ok(draw.body);')]:
        i=eng.index(left)
        j=eng.index(right,i)
        eng=eng[:i]+eng[i:j].replace('contentTime()','drawTime21()')+eng[j:]
    eng=once(eng,'output.body.gachaScheduleList=gacha.schedule','output.body.currentTime=drawTime21();output.body.gachaScheduleList=gacha.schedule')
    write('engine.js',eng)
    js=between(read('entry.js'),' window.styleHomeTools=function','\n})()', '')
    js=between(js,' // Android CNMovieInventory',' let scene,serial=0'," const help=()=>note('影片从已导入的本地资源读取')\n")
    js=once(js,'function gameCommand(c){',MEDIA+'''
function gameCommand(c){
  if(typeof c==='string'&&/^game:(231|233|35[123]|361)(?:,|$)/.test(c))return mgMedia21(c)''')
    js=once(js,'   if(/^game:(351|353|361),/.test(c)){movie();return true}','')
    js=once(js,'(?:ShopTop|CharaList','(?:GachaTop|ShopTop|CharaList')
    js=once(js,'const pairs={311:312','const pairs={430:431,432:433,470:471,490:491,311:312')
    js=once(js,'  if(!Object.hasOwn(pairs,op)',"""  if([430,432,470,490].includes(op)&&route()!=='GachaTop')return false
  if(!Object.hasOwn(pairs,op)""")
    js=once(js,'  if(!current())clear()',"""  if(route()!=='GachaTop')for(const op of [431,433,471,491])if(layers.has(op))dispatch('game:'+op)
  if(!current())clear()""")
    js=once(js,'const playback=window.mgVoice?.play(voice)',VOICE)
    js=once(js," window.__mgStory18?.('mounted',id)"," window.mgStoryStart21?.()\n window.__mgStory18?.('mounted',id)")
    js=once(js,' function outfits(){',HOME+' function outfits(){')
    js=once(js,"if(target.dataset.pending!=='yes')resize()","""if(target.dataset.pending!=='yes'){
       if(engine&&actor&&!engine.view.isConnected)target.prepend(engine.view)
       resize();engine?.start()
     }""")
    js=once(js,'     host.prepend(engine.view)',"""     engine.view.hidden=false
     host.prepend(engine.view)
     requestAnimationFrame(()=>{if(request===seq&&host===target&&target.isConnected){
       resize();engine.renderer.render(engine.stage)
     }})""")
    write('entry.js',js)
    name='js/quest/scene0/Top.js'
    write(name,between(read(name),'l=function(a){/*CN_OFFLINE_SCENE0_MOVIE_V1*/',',u=function()',OPENING))
    name='js/gacha/GachaAnimation.js'
    s=between(read(name),'$("#commandDiv").on("nativeCallback"', '},500);window.isBrowser', DRAW)
    write(name,s)
    name='js/view/arena/ArenaFreeRankView.js'
    marker='a.doc.getElementById("matchingWrap").appendChild(f)'
    write(name,once(read(name),marker,marker+ARENA))
    name='js/quest/QuestBattleSelect.js'
    s=once(read(name),'c.missionRewardCode={itemCode:"",rewardType:""};',QUEST)
    s=once(s,'c.chestColor=c.missionRewardCode.chestColor','''c.missionRewardCode=c.missionRewardCode||{},
c.missionRewardCode.itemCode=String(c.missionRewardCode.itemCode||""),c.chestColor=c.missionRewardCode.chestColor||"bronze_close"''')
    s=once(s,'c.section.message=c.section.message.replace(/＠/g','c.section.message=String(c.section.message||"").replace(/＠/g')
    s=once(s,'h.section.sectionId===','m&&m.questBattle&&h.section.sectionId===')
    s=once(s,'this.createQuestList();this.advSkipDomSet();this.setPuellaHistoriaOutlinesPopup();','window.__mgQuestStep21=1;this.createQuestList();window.__mgQuestStep21=2;this.advSkipDomSet();window.__mgQuestStep21=3;this.setPuellaHistoriaOutlinesPopup();')
    s=once(s,'g.startL2d(b)','window.__mgQuestStep21=4;g.startL2d(b);window.__mgQuestStep21=5')
    s=once(s,'v=c=t=w=null','window.__mgQuestStep21=0;v=c=t=w=null')
    s=once(s,'b=a.doc.querySelector("#advSkipPopBtn");n?', 'b=a.doc.querySelector("#advSkipPopBtn");if(!b)return;n?')
    write(name,s)
    name='js/_common/backboneCommon.js'
    write(name,once(read(name),'e.giftModel=h.toJSON();','if(h)e.giftModel=h.toJSON();'))
    name='js/quest/QuestUtil.js'
    s=once(read(name),'a=f.itemSet(a);a.isFirstClear=', 'a=f.itemSet(a);if(!a||typeof a.itemCode!=="string")return;a.isFirstClear=')
    s=once(s,'a=f.itemSet(a);n.push(a);a&&','a=f.itemSet(a);if(!a||typeof a.itemCode!=="string")return;n.push(a);a&&')
    write(name,s)
