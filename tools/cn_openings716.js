// SPDX-License-Identifier: GPL-3.0-only
// Inside backboneCommon. The route can change before Backbone removes
// the old DOM or its AMD load finishes. A second visit has a new serial.
a.onScreen716=function(name,serial){
  return serial===a.routeSerial716 && String(a.location).split(/[/?]/)[0]===name &&
    location.hash.split(/[/?]/)[1]===name;
};
var pendingOpening716=null;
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
    close();
    if(!daily)cmd.setWebView(true);
    options.callback();
    if(daily)cmd.setWebView(true);
  }
  function registered(reply){
    if(!current())return;
    if(!reply || reply.resultCode==="error"){close();return;}
    a.responseSetStorage(reply);
    if(daily)cmd.endL2d();
    cmd.setWebView(false);
    channel.on("nativeCallback.opening716",finish);
    if(daily)cmd.startStory(options.storyId,{canAuto:false,canOpenLog:false});
    else cmd.startStory(options.storyId);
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
    timer=setTimeout(register,500);
  }
  pendingOpening716=close;
  if(a.ready.target.classList.contains("preNativeFadeIn"))fade();
  else {
    shade.one("webkitAnimationEnd.opening716",fade);
    a.addClass(a.ready.target,"preNativeFadeIn");
  }
}
