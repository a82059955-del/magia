// SPDX-License-Identifier: GPL-3.0-only
// Inside backboneCommon. The route can change before Backbone removes
// the old DOM or its AMD load finishes. A second visit has a new serial.
a.onScreen716=function(name,serial){
  return serial===a.routeSerial716 && String(a.location).split(/[/?]/)[0]===name &&
    location.hash.split(/[/?]/)[1]===name;
};
var pendingOpening716=null;
// Use the same on-device JSON probe as Scene 0 before consuming an
// event introduction or starting a review chapter. Web-only harnesses
// without an iOS bridge still use the original browser player.
a.checkEventStory717=function(id,ready,failed){
  if(!/^5\d{5}-/.test(id)||!window.__mgQuestWK)return ready();
  var packs=window.webkit?.messageHandlers?.magiaPacks;
  if(!packs||typeof packs.postMessage!=="function")return failed();
  var reply;
  try{reply=packs.postMessage({key:"31",op:"story",id:id});}
  catch(_){return failed();}
  Promise.resolve(reply).then(function(value){
    if(value===true||value===1)ready();
    else failed();
  },failed);
};
a.leaveOpening716=function(){
  a.routeSerial716=(a.routeSerial716||0)+1;
  if(pendingOpening716)pendingOpening716();
};
function opening716(options,unread){
  var screen=options.opening716,serial=a.routeSerial716,cmd=options.cmd;
  if(!a.onScreen716(screen,serial))return;
  if(pendingOpening716)pendingOpening716();
  if(!unread)return options.callback();
  var shade=l(a.ready.target),channel=l("#commandDiv"),timer=null;
  var daily=screen==="EventDailyTowerTop";
  function close(){
    if(pendingOpening716!==close)return;
    pendingOpening716=null;
    clearTimeout(timer);
    shade.off(".opening716");
    channel.off(".opening716");
  }
  function current(){
    return pendingOpening716===close && a.onScreen716(screen,serial);
  }
  function finish(event,result){
    // The offline transport also notifies #commandDiv on a successful
    // GET. It must never acknowledge a movie, a story or a battle.
    if(!current() || (result && result.mgPageEcho716))return;
    if(daily)window.__mgStory18?.("finish","717_open_"+options.storyId,0);
    close();
    if(!daily)cmd.setWebView(true);
    options.callback();
    if(daily)cmd.setWebView(true);
  }
  function failed(reason){
    if(!current())return;
    close();
    window.__mgStory18?.("failed","717_open_"+options.storyId,reason);
    cmd.setWebView(true);
    a.ready.target.className="";
    a.androidKeyStop=false;
    options.callback();
    window.iosGame?.notice(reason===1?"未找到可播放的活动剧情 "+options.storyId+"，请检查剧情资源。":
      "无法启动活动剧情 "+options.storyId+"，请重新进入活动或从回顾重试。");
  }
  function registered(reply){
    if(!current())return;
    if(!reply || reply.resultCode==="error"){if(daily)failed(2);else close();return;}
    a.responseSetStorage(reply);
    if(daily)cmd.endL2d();
    cmd.setWebView(false);
    channel.on("nativeCallback.opening716",finish);
    if(daily){
      window.__mgStory18?.("requested","717_open_"+options.storyId,0);
      if(cmd.startStory(options.storyId,{canAuto:false,canOpenLog:false})===false)return failed(3);
    }else cmd.startStory(options.storyId);
    if(window.isBrowser && current())channel.trigger("nativeCallback");
  }
  function register(){
    if(!current())return;
    options.ajaxControl.ajaxPost(a.linkList.userQuestAdventureRegist,
      {adventureId:String(options.storyId)},registered);
  }
  function fade(){
    if(!current())return;
    cmd.changeBg("web_black.jpg");
    // Keep the original 500ms transition, but defer registration as well
    // as playback. Leaving during the fade must not consume the story.
    timer=setTimeout(function(){
      if(!current())return;
      if(daily)a.checkEventStory717(options.storyId,register,function(){failed(1);});
      else register();
    },500);
  }
  pendingOpening716=close;
  if(a.ready.target.classList.contains("preNativeFadeIn"))fade();
  else {
    shade.one("webkitAnimationEnd.opening716",fade);
    a.addClass(a.ready.target,"preNativeFadeIn");
  }
}
