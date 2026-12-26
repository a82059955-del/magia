define(["jquery","backbone","backboneCommon","command"],function(f,r,c,d){function H(a,b){b=(b||c.location||"").replace(/^#\//,"");if("QuestBattleSelect"!==b&&"MainQuest"!==b&&"EventWitchTopPage"!==b&&"QuestResult"!==b)return a;try{a&&"object"==typeof a&&"function"==typeof window.__MAGIACN_TRANSLATE__&&window.__MAGIACN_TRANSLATE__(a,b)}catch(k){console.warn("MagiaCN cached pageJson translation failed",k)}return a}function F(a,b){var e=a.id;a=(new (r.Model.extend({url:b,parse:function(b){return b[e]}}))).fetch({success:function(b,a){c.setStorage(b,e);p[e]=a[e];v(a)}});g.push(a)}function G(a,b){var e=a.id;a=(new (r.Collection.extend({url:b,parse:function(b){return b[e]}}))).fetch({success:function(b,a){c.setStorage(b,e);p[e]=a[e];v(a)}});g.push(a)}function D(a,b){a=f.ajax({url:b,type:"GET",dataType:"json"}).done(function(b){console.log("fetch",
b);for(var a in b)u.push(a),p[a]=b[a];v(b)});g.push(a)}function v(a){"undefined"!==typeof a.resultCode&&"error"==a.resultCode&&x();f.extend(t,a);y+=1;y==z+1&&f(n).trigger("complete",t)}function x(){for(var a=g.length,b=0;b<a;b++)4!=g[b].readyState&&g[b].abort()}function q(){d.startBgm("bgm00_system01");d.changeBg("web_common.ExportJson");d.stopMemoriaTop();d.endQuest();d.endArena();d.endL2d();d.hideMiniChara();d.hideMultiMiniChara();d.popEventBranch();d.hideSubQuestBg();d.popEventSingleRaid();d.deleteEventWitchExchangeAnime();
d.callTouchesClear();d.weekQuestTopUnset();d.stopComposeEffect();d.turnOffCamera();d.stopNormalGachaMemoria();d.formationPreviewRemove();d.enemyFormationPreviewRemove();d.endGachaAnimation();d.endPlayMovie();d.hideEventDungeon();d.hideEventRaid();d.setWebView()}function A(a,b){"error"!==a.resultCode&&b&&b(a);c.loading.hide()}function E(a,b){var e=0;_.each(a,function(a,k,g){var m=c.storageType[k]||null;u.push(k);p[k]=g[k];switch(m){case "model":var m={},B=r.Model.extend({url:c.linkList[k]});c.hasModel(k)?
(m[k]=a,c.responseSetStorage(m)):(m=new B(a),c.setStorage(m,k));break;case "collection":m={},B=r.Collection.extend({url:c.linkList[k]}),c.hasModel(k)?(m[k]=a,c.responseSetStorage(m)):(a=new B(a),c.setStorage(a,k))}if(Object.keys(g).length-1==e){if(n.interruptCheck(g,b))return;a:{if("undefined"!==typeof g.resultCode&&("error"==g.resultCode&&x(),"maintenance"==g.resultCode)){if(l)break a;l=!0;160>(window.app_ver.split(".").join("")|0)?(q(),location.href="#/Maintenance",location.reload()):d.nativeReload("#/Maintenance");
break a}f(n).trigger("complete",g)}}e=e+1||0})}function cnP0RequestError(req,x){
 if(x.cnP0ErrorHandled)return true;
 if(window.__MAGIA_OFFLINE_DOCUMENT__!==true||!req||!x.responseJSON||x.responseJSON.resultCode!=="error"||(x.status!==409&&x.status!==503))return false;
 var u;try{u=new URL(req.url,location.href);}catch(e){return false;}if(u.origin!==location.origin)return false;
 var row=null,mission=false;
 if(req.type==="POST"){switch(u.pathname){
 case "/magica/api/userPiece/compose":row="记忆强化或界限突破";break;
 case "/magica/api/userPiece/sale":row="出售记忆";break;
 case "/magica/api/userCharaAtbEnhancementCell/open":row="属性强化";break;
 case "/magica/api/userCharaEnhancementCell/open":row="精神强化";break;
 case "/magica/api/patrol/end":case "/magica/api/patrol/endAll":row="巡逻领取";break;
 }}else if(req.type==="GET"&&u.pathname==="/magica/api/page/MissionTop"){row="任务列表";mission=true;}
 if(!row)return false;
 if(mission&&c.location!=="MissionTop")return false;
 x.cnP0ErrorHandled=true;
 var body=x.responseJSON,code=body.errorCode,raw=body.errorTxt,reported=typeof raw==="string"&&raw.trim()&&raw!==code;
 function plain(t){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
 var title=typeof body.title==="string"&&body.title.trim()?plain(body.title):mission?"任务列表暂未打开":row+"：结果未确认";
 var msg=reported?plain(raw).replace(/&lt;br\s*\/?&gt;/gi,"<br>"):mission?"任务列表加载失败。":code==="persistence_failed"?"保存本次操作时出错。":x.status===503?"离线服务暂时未能返回操作结果。":"本次操作未能完成。";
 msg+="（"+x.status+"）<br>"+(mission?"请返回首页，再打开任务。":"请返回首页，重新进入页面核对存档，再决定是否重试。");
 d.setWebView();c.tapBlock(false);c.loading.hide();c.ready.hide();c.androidKeyStop=false;c.androidKeyForceStop=false;
 new c.PopupClass({title:title,popupId:"resultCodeError",content:msg,canClose:true,closeBtnText:"返回首页"},null,null,function(){
  if(window.isBrowser&&window.isDebug){location.href="#/TopPage";location.reload();}else d.nativeReload("#/TopPage");
 });return true;
}
function cnUnconfirmedResult(req,x,p){
 if(window.__MAGIA_OFFLINE_DOCUMENT__!==true||!req||req.type!=="POST")return p;
 var b=x.responseJSON;if(!b||b.resultCode!=="error")return p;
 var timed=x.status===504&&b.errorCode==="offline_service_execution_timeout";
 if(!timed&&!(x.status===500&&b.errorCode==="offline_dispatch_failed"))return p;
 var u;try{u=new URL(req.url,location.href);}catch(e){return p;}if(u.origin!==location.origin)return p;
 var piece=u.pathname==="/magica/api/userPiece/compose";if(!piece&&u.pathname!=="/magica/api/patrol/end")return p;
 p.title=(piece?"记忆强化或界限突破":"巡逻领取")+"：结果未确认";
 p.content=(timed?"离线处理超时":"未收到完整的操作结果")+"（"+x.status+"），操作可能已保存。<br>请返回首页，核对"+(piece?"记忆和材料":"巡逻队伍和奖励")+"后再决定是否重试。";
 return p;
}
function w(a,b,e){if(cnP0RequestError(a,b))return;if(cnStoryOccupied(a,b))return;if(b.responseJSON&&"maintenance"==b.responseJSON.resultCode)l||(l=!0,160>(window.app_ver.split(".").join("")|0)?(q(),location.href="#/Maintenance"):d.nativeReload("#/Maintenance"));else if(0==b.status)d.setWebView(),c.tapBlock(!1),c.loading.hide(),c.androidKeyStop=!0,new c.PopupClass({title:"通信错误",popupId:"resultCodeError",content:"请在网络状况良好的环境下重试。",decideBtnText:"重新加载",canClose:!1},null,function(){f("#resultCodeError .decideBtn").on(c.cgti,function(a){f("#resultCodeError .decideBtn").off();
d.nativeReload("#/TopPage");window.isDebug&&window.isBrowser&&(location.href="#/TopPage",location.reload())})});else if(429==b.status||502==b.status||503==b.status)d.setWebView(),c.loading.hide(),c.tapBlock(!1),c.androidKeyStop=!0,new c.PopupClass({title:"通信错误",popupId:"resultCodeError",content:"当前访问过于集中。\x3cbr\x3e请稍后再访问。",decideBtnText:"返回首页",canClose:!1},null,function(){f("#resultCodeError .decideBtn").on(c.cgti,function(a){f("#resultCodeError .decideBtn").off();d.nativeReload("#/TopPage");
window.isDebug&&window.isBrowser&&(location.href="#/TopPage",location.reload())})})}var C,collectionHistory=r.history,y=0,z=0,t={},p={},u={},g=[],l=!1;// Only ordinary daily-tower result callbacks have a matching return route here.
// Use the request's source, not whatever page is visible at ajaxComplete.
// Do not retain battle data after completion. Acknowledgement must match the very
// same source, victory, player and ending; issuing "skip" is not confirmation.
var cnStoryInFlight=typeof WeakMap==="function"?new WeakMap():null;
function cnResultStorySend(x,req){
 if(window.__MAGIA_OFFLINE_DOCUMENT__!==true || c.location!=="QuestResult" || !c.pageObj || !req || req.type!=="POST")return;
 var skip=req.url==="/magica/api/userQuestAdventure/skip";
 if(!skip && req.url!=="/magica/api/userQuestAdventure/regist")return;
 var rows=c.questNativeResponse && c.questNativeResponse.userQuestBattleResultList;
 var win=rows && rows.length===1 && rows[0],q=win && win.questBattle;
 if(!q || win.questBattleStatus!=="SUCCESSFUL" || !win.id || !q.endStory || win.questBattleId!==q.questBattleId ||
    typeof q.questBattleId!=="number" || !/^[1-9][0-9]*$/.test(String(q.questBattleId)))return;
 var sections=c.storage && c.storage.userSectionList;
 var match=sections && typeof sections.findWhere==="function" && sections.findWhere({sectionId:q.sectionId});
 var section=match && typeof match.get==="function" && match.get("section");
 if(!section || section.questType!=="DAILYTOWER" || section.parameter!=="DAILYTOWERTYPE=NORMAL" ||
    !q.eventId || section.eventId!==q.eventId || section.sectionId!==q.sectionId)return;
 var data;try{data=JSON.parse(req.data);}catch(ignore){return;}
 if(!data || data.adventureId!==q.endStory)return;
 var old=c.g_popup_instance && c.g_popup_instance.cnStoryReturn;
 if(skip && old && !old.skip && old.win===win)delete c.g_popup_instance.cnStoryReturn;
 var mark=x.cnStoryRequest={win:win,source:c.pageObj,url:req.url,skip:skip,next:"#/EventDailyTowerTop/normal/"+q.questBattleId};
 if(!cnStoryInFlight || !win.userId)return;
 if(!skip && typeof x.always==="function"){
  cnStoryInFlight.set(win,mark);
  x.always(function(){if(cnStoryInFlight.get(win)===mark)cnStoryInFlight.delete(win);});
 }else if(skip && typeof x.done==="function"){
  var prior=cnStoryInFlight.get(win);
  if(!prior || prior.source!==mark.source)return;
  x.done(function(reply){
   var rows=reply && reply.resultCode==="success" && reply.userQuestAdventureList;
   var row=Array.isArray(rows) && rows.length===1 && rows[0];
   if(x.status===200 && row && row.userId===win.userId && row.adventureId===data.adventureId &&
      row.skipped===true && cnStoryInFlight.get(win)===prior)prior.skipConfirmed=true;
  });
 }
}
// The original popup is a singleton. Never replace the active first-visit or schedule
// window to display a delayed story response; no timer, synthetic click or extra view.
function cnStoryReturned(mark){
 return !!(mark && window.__MAGIA_OFFLINE_DOCUMENT__===true &&
  c.prevPageObj===mark.source && ((c.location==="EventDailyTowerTop" && location.hash===mark.next) ||
  (c.location==="MyPage" && location.hash==="#/MyPage" && c.cnTowerHomeWin && c.cnTowerHomeWin.has(mark.win))));
}
function cnStoryWaitForClose(owner,next){
 var remove=owner.remove;
 owner.remove=function(){
  owner.remove=remove;
  var val=remove.apply(this,arguments);
  // Tutorial close may synchronously open the ticket explanation.
  Promise.resolve().then(next);
  return val;
 };
}
function cnStoryVisibleOwner(owner){
 if(!owner || !owner.popupView || !owner.popupModel || typeof owner.remove!=="function" ||
    typeof owner.popupModel.get!=="function" || typeof Promise!=="function")return false;
 var mo=owner.popupModel,el=owner.popupView.el;
 if(!el || !el.parentNode || el.parentNode!==c.popupArea || !el.classList)return false;
 return (c.location==="MyPage" && location.hash==="#/MyPage" &&
         (el.classList.contains("announcementPopup") || el.id==="ConsentRulesPopupSec")) ||
        mo.get("popupType")==="tutorial" ||
        (mo.get("popupType")==="typeB" && el.classList.contains("schedulePopup")) ||
        (mo.get("popupType")==="typeC" && mo.get("title")==="记忆之页的获取方法");
}
function cnStoryFailure(x,req,mark){
 var body=x.responseJSON;
 return !!(mark && window.__MAGIA_OFFLINE_DOCUMENT__===true && req && req.type==="POST" && req.url===mark.url &&
  x.status===503 && body && body.resultCode==="error" && body.errorCode==="offline_service_dispatch_failed" &&
  body.title===undefined && body.errorTxt===undefined);
}
// The router reuses a tower page object on a second tower route. That is
// no longer the return from this result, even if the player picked the same row.
function cnStoryOutdated(mark){
 return !!(mark && (mark.skipConfirmed || (c.location==="EventDailyTowerTop" &&
  c.pageObj && c.pageObj===c.prevPageObj && c.pageObj!==mark.source &&
  location.hash.indexOf("#/EventDailyTowerTop/")===0)));
}
function cnStoryOccupied(req,x){
 var mark=x&&x.cnStoryRequest;
 if(!cnStoryFailure(x,req,mark))return false;
 if(cnStoryOutdated(mark))return true;
 if(!cnStoryReturned(mark)||!cnStoryVisibleOwner(c.g_popup_instance))return false;
 x.cnStoryOwner=c.g_popup_instance;
 return true;
}
function cnStoryPopupWhenFree(mark,p,owner){
 var target=c.pageObj;
 function after(){
  if(!cnStoryReturned(mark) || c.pageObj!==target)return;
  var active=c.g_popup_instance;
  if(!active){new c.PopupClass(p);return;}
  if(active!==owner && owner.popupView===null && cnStoryVisibleOwner(active) &&
     active.popupModel.get("popupType")==="typeC")cnStoryWaitForClose(active,function(){
    if(cnStoryReturned(mark) && c.pageObj===target && !c.g_popup_instance)new c.PopupClass(p);
  });
 }
 cnStoryWaitForClose(owner,after);
}
function cnStoryBeforeGuide(shown,mark){
 var pending=false;
 shown.cnStoryBeforeHome=function(resume){
  return c.location==="MyPage" && shown.cnStoryBeforeNavi(mark.win.questBattle.eventId,resume);
 };
 shown.cnStoryBeforeNavi=function(id,resume){
  if(!cnStoryReturned(mark) || c.g_popup_instance!==shown || typeof shown.remove!=="function" ||
     id!==mark.win.questBattle.eventId || typeof Promise!=="function")return false;
  if(!pending){
   var target=c.pageObj;pending=true;
   cnStoryWaitForClose(shown,function(){
    if(cnStoryReturned(mark) && c.pageObj===target && !c.g_popup_instance)resume();
   });
  }
  return true;
 };
}
function cnResultStoryPopup(x,req,p){
 if(x.cnTowerMessage){
  var owner503=x.cnTowerMessage;delete x.cnTowerMessage;
  if(c.g_popup_instance===owner503 && req && req.type==="GET" && x.status===503 &&
     p.title===undefined && p.content===undefined)return;
 }
 var mark=x.cnStoryRequest;
 if(mark)delete x.cnStoryRequest;
 var original=mark && c.location==="QuestResult" && c.pageObj===mark.source && c.questNativeResponse &&
              c.questNativeResponse.userQuestBattleResultList && c.questNativeResponse.userQuestBattleResultList[0]===mark.win;
 var returned=cnStoryReturned(mark),owner=x.cnStoryOwner;
 if(owner)delete x.cnStoryOwner;
 var failure=cnStoryFailure(x,req,mark) && p.title===undefined && p.content===undefined;
 if(failure && cnStoryOutdated(mark))return;
 var use=(original||returned) && failure;
 if(use){
  p.title=mark.skip?"跳过记录未确认":"剧情记录未确认";
  p.content=mark.skip?"这次跳过剧情的操作可能未记录。":"这段剧情的已读状态可能未保存。";
 }
 if(failure && owner){
  if(!use || !returned)return;
  var active=c.g_popup_instance;
  if(active){
   if(cnStoryVisibleOwner(active))cnStoryPopupWhenFree(mark,p,active);
   return;
  }
 }
 var shown=new c.PopupClass(p);
 if(use)cnStoryBeforeGuide(shown,mark);
 if(use && original)shown.cnStoryReturn=mark;
 return shown;
}
f(document).ajaxSend(function(a,b,c){cnResultStorySend(b,c);window.g_sns?(b.setRequestHeader("USER-ID-FBA9X88MAE",window.g_sns),window.isDebug&&window.g_token&&b.setRequestHeader("F4-Access-Token",window.g_token),window.app_ver&&b.setRequestHeader("F4S-CLIENT-VER",window.app_ver),window.sendHostName||(window.sendHostName=location.hostname),b.setRequestHeader("X-Platform-Host",window.sendHostName),window.modelName&&
b.setRequestHeader("CLIENT-MODEL-NAME",window.modelName),window.osVersion&&b.setRequestHeader("CLIENT-OS-VER",window.osVersion),window.bootCount&&b.setRequestHeader("CLIENT-SESSION-ID",window.bootCount),window.webInitTime&&b.setRequestHeader("WEBVIEW-SESSION-ID",window.webInitTime)):window.isDebug||window.isBrowser||x()});f(document).ajaxStart(function(a){c.loading.show()});f(document).ajaxError(function(a,b,e,m){"timeout"==m?(d.setWebView(),c.tapBlock(!1),c.loading.hide(),c.androidKeyStop=!0,new c.PopupClass({title:"通信错误",
popupId:"resultCodeError",content:"请在网络状况良好的环境下重试。",decideBtnText:"重新加载",canClose:!1},null,function(){f("#resultCodeError .decideBtn").on(c.cgti,function(a){f("#resultCodeError .decideBtn").off();d.nativeReload("#/TopPage");window.isDebug&&window.isBrowser&&(location.href="#/TopPage",location.reload())})})):"abort"==m?(c.tapBlock(!1),c.loading.hide()):b.responseJSON&&"maintenance"==b.responseJSON.resultCode&&!l&&(l=!0,160>(window.app_ver.split(".").join("")|0)?(q(),location.href="#/Maintenance",
location.reload()):d.nativeReload("#/Maintenance"))});f(document).ajaxComplete(function(a,b){if(b.collectionEntryRecovered)return;if(cnP0RequestError(arguments[2],b))return;var req=arguments[2];if(window.__MAGIA_OFFLINE_DOCUMENT__===true&&b.status===409&&req&&req.type==='POST'){var expired=false;try{var url=new URL(req.url,location.href),link=new URL(c.linkList.arenaStart,location.href);if(url.origin===link.origin&&url.pathname===link.pathname&&url.pathname==='/magica/api/arena/start'){var response=b.responseJSON||JSON.parse(b.responseText),choice=JSON.parse(req.data);expired=response.resultCode==='error'&&response.errorCode==='arena_match_expired'&&choice.arenaBattleType==='FREE_RANK'&&choice.arenaBattleOpponentTeamType==='A';}}catch(ignore){}if(expired){if(location.hash.split('?')[0]==='#/ArenaFreeRank'&&!window.__cnArenaListLeaving){window.__cnArenaListLeaving=true;c.tapBlock(false);c.loading.hide();if(window.isBrowser)location.reload();else d.nativeReload('#/ArenaFreeRank');}return;}}200==b.status&&b.responseJSON&&b.responseJSON.fox&&(b.responseJSON.adjust?d.setFoxData(b.responseJSON.fox,b.responseJSON.adjust):d.setFoxData(b.responseJSON.fox));if(!window.webInitTime&&b.responseJSON&&b.responseJSON.currentTime){a=b.responseJSON.currentTime.split(" ");var e="";_.each(a[0].split("/"),function(a){e+=a});_.each(a[1].split(":"),function(a){e+=a});window.webInitTime=e}400==b.status?c.loading.hide():
b.responseJSON&&"maintenance"==b.responseJSON.resultCode?l||(l=!0,160>(window.app_ver.split(".").join("")|0)?(q(),location.href="#/Maintenance",location.reload()):d.nativeReload("#/Maintenance")):200!==b.status&&429!==b.status&&502!==b.status&&503!==b.status?(a=b.status?b.status:"-",window.isBrowser&&404==b.status||(C=function(){c.tapBlock(!1);c.loading.hide();f("#resultCodeError .decideBtn").on(c.cgti,function(a){f("#resultCodeError .decideBtn").off();d.nativeReload("#/TopPage");window.isDebug&&
window.isBrowser&&(location.href="#/TopPage",location.reload())})},c.androidKeyStop=!0,"-"==a?new c.PopupClass({title:"通信错误",popupId:"resultCodeError",content:"请在网络状况良好的环境下重试。",decideBtnText:"重新加载",canClose:!1},null,C):new c.PopupClass(cnUnconfirmedResult(arguments[2],b,{title:"意外错误",popupId:"resultCodeError",content:"发生意外错误。\x3cbr /\x3e非常抱歉给您带来不便。["+a+"]",decideBtnText:"返回首页",canClose:!1}),null,C))):b.responseJSON&&"error"==b.responseJSON.resultCode&&(c.tapBlock(!1),c.loading.hide(),cnResultStoryPopup(b,arguments[2],{title:b.responseJSON.title,
popupId:"resultCodeError",content:b.responseJSON.errorTxt,closeBtnText:"关闭"}))});f.ajaxSetup({timeout:2E4});var n={interruptCheck:function(a,b){a.forceClearCache&&d.clearWebCache();if(a.resourceUpdated)return c.androidKeyStop=!0,new c.PopupClass({title:"数据更新",popupId:"resultCodeError",content:"数据已更新。\x3cbr\x3e即将前往首页。",decideBtnText:"返回首页",canClose:!1},null,function(){c.tapBlock(!1);c.loading.hide();f("#resultCodeError .decideBtn").on(c.cgti,function(a){f("#resultCodeError .decideBtn").off();
d.nativeReload("#/TopPage");window.isDebug&&window.isBrowser&&(location.href="#/TopPage",location.reload())})}),!0;a.interrupt&&!b&&(-1==a.interrupt.page.indexOf(c.location)&&(c.interrupt=a.interrupt.page),location.href=a.interrupt.page,b=window.app_ver.split(".").join("")|0,"#/TopPage"==a.interrupt.page?160>b||window.isDebug&&window.isBrowser?(q(),location.href="#/TopPage",location.reload()):d.nativeReload("#/TopPage"):"#/NewVersionRecommend"==a.interrupt.page?160>b||window.isDebug&&window.isBrowser?
(q(),location.href="#/NewVersionRecommend",location.reload()):d.nativeReload("#/NewVersionRecommend"):"#/Ban"==a.interrupt.page&&(160>b||window.isDebug&&window.isBrowser?(q(),location.href="#/Ban",location.reload()):d.nativeReload("#/Ban")));return!1},ajaxPost:function(a,b,c){g=[];a=f.ajax({url:a,type:"POST",contentType:"application/JSON",dataType:"JSON",data:JSON.stringify(b),error:function(a){console.log("想弹出通信错误提示");w(this,a)},success:function(a){n.interruptCheck(a,!1)||A(a,c)}});g.push(a)},
ajaxPlainPost:function(a,b,c){g=[];a=f.ajax({url:a,type:"POST",contentType:"text/plain",dataType:"text",data:b,error:function(a){w(this,a)},success:function(a){n.interruptCheck(a,!1)||A(a,c)}});g.push(a)},ajaxSimpleGet:function(a,b,c,cnProfileComplete){g=[];a=f.ajax({url:""!==b?a+"/"+b:a,type:"GET",error:function(a){w(this,a)},success:function(a){if(window.isLocal)try{a=JSON.parse(a)}catch(k){}n.interruptCheck(a,!1)||A(a,c)},complete:function(){if(typeof cnProfileComplete==="function")cnProfileComplete()}});g.push(a)},simplePageModelGet:function(a,b,d){a=a?a:c.location;a=window.isLocal?"/magica/json/page/"+
a+".json":"/magica/api/page/"+a;this.ajaxPost(a,b,d)},pageModelGet:function(a,b,c){window.g_sns||d.getSNS();window.isDebug&&!window.g_token&&d.getAccessToken();if(window.isLocal)this.eachGet(a,b,c);else this.onceGet(a,b,c)},eachGet:function(a,b,d){p=null;p={};y=0;g=[];u=null;u=[];window.isLocal&&"noConnect"!=d&&D({id:c.location},"/magica/json/page/"+c.location+".json");b=0;t={};z=a.length;if("noConnect"==d)f(n).trigger("complete",t);else for(;b<z;){d=c.storageType[a[b].id]||null;var e=c.linkList[a[b].id];
if(!c.hasModel(a[b].id)||a[b].refresh)switch(d){case "model":F(a[b],e);break;case "collection":G(a[b],e);break;case null:D(a[b],e)}else p[a[b].id]=H(c.storage[a[b].id].toJSON(),c.location),v(p[a[b].id]);b=b+1|0}},onceGet:function(a,b,d){var cnPatrolHome=null;
if(window.__MAGIA_OFFLINE_DOCUMENT__===true && !d && c.location==="PatrolTop" && location.hash==="#/PatrolTop" && c.historyArr && c.historyArr[c.historyArr.length-2]==="MyPage"){
 var homeRoot=c.doc.getElementById("MyPage");
 if(homeRoot && c.prevPageObj && typeof window.require==="function" && window.require.defined && window.require.defined("MyPage") && c.prevPageObj===window.require("MyPage")){
  var oldPatrol=c.storage.userPatrolList;
  cnPatrolHome={root:homeRoot,home:c.prevPageObj,target:c.pageObj,json:p,pure:u,old:oldPatrol,rows:oldPatrol && oldPatrol.models && oldPatrol.models.slice()};
 }
}
var collectionRecovery="CharaCollection"===c.location&&c.prevPageObj&&c.doc.querySelector("#CollectionTop")?{page:c.prevPageObj,json:p,pure:u,target:c.pageObj}:null;var e=d?"POST":"GET";p=null;p={};u=null;u=[];for(var g=b?!0:!1,n=b="",h=0,l=0;h<a.length;){var q=c.storageType[a[h].id]||null,r=c.hasModel(a[h].id),v=a[h].refresh;!r||r&&v?("collection"===q&&r&&c.storage[a[h].id].reset(),delete c.storage[a[h].id],"GET"==e?b+=0===
l?"value\x3d"+a[h].id:","+a[h].id:"POST"==e&&(n+=0===l?""+a[h].id:","+a[h].id),l=l+1|0):p[a[h].id]=H(c.storage[a[h].id].toJSON(),c.location);h=h+1|0}var t;"GET"==e?t=b=-1!=b.indexOf("value\x3d")?b+("\x26timeStamp\x3d"+(new Date).getTime()):(/*cnWarmProjectionV1*/"value\x3d\x26timeStamp\x3d"+(new Date).getTime()):"POST"==e&&(""!==n?d.value=n:void 0===d.value&&(d.value=[]),t=JSON.stringify(d));a={url:"/magica/api/page/"+c.location,type:e,dataType:"json",data:t};"POST"==e&&(a.contentType="application/JSON");if(cnPatrolHome)cnPatrolHome.pending=p;
var cnTrip=c.cnTowerTrip,cnPending=p,cnTarget=c.pageObj;
if(cnTrip)delete c.cnTowerTrip;
function cnLiveTrip(){
 var rows=c.questNativeResponse && c.questNativeResponse.userQuestBattleResultList;
 return !!(cnTrip && window.__MAGIA_OFFLINE_DOCUMENT__===true && !c.tutorialId &&
   c.location==="EventDailyTowerTop" && location.hash===cnTrip.next &&
   c.prevPageObj===cnTrip.source && c.pageObj===cnTarget && p===cnPending &&
   rows && rows.length===1 && rows[0]===cnTrip.win);
}
if(cnTrip && e==="GET" && cnLiveTrip())a.data+="&cnTowerReturn="+cnTrip.tag;
else cnTrip=null;
a.error=function(a){
var issue=a.responseJSON;
if(cnLiveTrip() && a.status===503 && issue && issue.resultCode==="error" &&
   issue.errorCode==="offline_service_dispatch_failed" && issue.title===undefined && issue.errorTxt===undefined){
 // w creates the original, actionable communication-error popup. A bare
 // service failure must not replace that same popup with an empty one.
 var prior=c.g_popup_instance;
 w(this,a);
 if(c.g_popup_instance && prior!==c.g_popup_instance)a.cnTowerMessage=c.g_popup_instance;
 return;
}
if(cnPatrolHome && p===cnPatrolHome.pending && a.status===503 && !(a.responseJSON && a.responseJSON.resultCode==="maintenance") && c.location==="PatrolTop" && location.hash==="#/PatrolTop" && c.pageObj===cnPatrolHome.target && c.prevPageObj===cnPatrolHome.home && c.doc.getElementById("MyPage")===cnPatrolHome.root && c.historyArr[c.historyArr.length-1]==="PatrolTop"){
 a.collectionEntryRecovered=true;
 c.pageObj=cnPatrolHome.home;c.prevPageObj=null;p=cnPatrolHome.json;u=cnPatrolHome.pure;
 if(cnPatrolHome.old && cnPatrolHome.rows && !c.storage.userPatrolList){cnPatrolHome.old.reset(cnPatrolHome.rows,{silent:true});c.storage.userPatrolList=cnPatrolHome.old;}
 c.historyArr.pop();c.location="MyPage";collectionHistory.navigate("MyPage",{replace:true});location.replace("#/MyPage");
 f("#MyPage .linkBtn").each(function(){this.linkBtnFlg=false;});c.loading.hide();c.ready.hide();c.tapBlock(false);c.androidKeyStop=false;c.androidKeyForceStop=false;
 new c.PopupClass({title:"巡逻暂未打开",popupId:"resultCodeError",content:"巡逻页面加载失败。已返回主页，可以重试或进入其他页面。",closeBtnText:"关闭"});return;
}
if(collectionRecovery&&(429===a.status||502===a.status||503===a.status||504===a.status)&&!(a.responseJSON&&"maintenance"===a.responseJSON.resultCode)&&"CharaCollection"===c.location&&c.pageObj===collectionRecovery.target&&c.doc.querySelector("#CollectionTop")){
a.collectionEntryRecovered=!0;
c.pageObj=collectionRecovery.page;c.prevPageObj=null;p=collectionRecovery.json;u=collectionRecovery.pure;
"CharaCollection"===c.historyArr[c.historyArr.length-1]&&c.historyArr.pop();c.location="CollectionTop";collectionHistory.navigate("/CollectionTop",{replace:!0});location.replace("#/CollectionTop");
f("#CollectionTop .linkBtn").each(function(){this.linkBtnFlg=!1});c.loading.hide();c.ready.hide();c.tapBlock(!1);c.androidKeyStop=!1;c.androidKeyForceStop=!1;
new c.PopupClass({title:"通信错误",popupId:"resultCodeError",content:(a.responseJSON&&a.responseJSON.errorTxt?a.responseJSON.errorTxt+"<br>":"")+"魔法少女图鉴加载失败（"+a.status+"）。<br>已返回图鉴菜单，请稍后重试。",closeBtnText:"关闭"});return;
}w(this,a)};a.success=function(a){
if(cnTrip && a && a.resultCode==="success" && a.cnTowerClosed===cnTrip.tag){
 // The pending tower has never rendered; the result still owns the screen.
 // Keep its registration/skip notice through this second router.before.
 if(cnLiveTrip()){
  c.cnTowerHomeWin=new WeakSet();c.cnTowerHomeWin.add(cnTrip.win);
  c.pageObj=cnTrip.source;
  location.replace("#/MyPage");
 }
 return;
}
E(a,g)
};"noConnect"==
d?E({dummy:""},g):f.ajax(a)},getPageJson:function(){return p},getPagePureJsons:function(){return u}};return n});