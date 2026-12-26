define("underscore backbone backboneCommon ajaxControl command text!template/collection/CharaCollectionDetail.html".split(" "),function(h,m,a,p,d,n){function cnCollectionCaptionV1(model,cmd,costume){
  // 原生通用剧情已支持 textFieldSizeX/Y。只平移会把长句的另一端裁出左边；
  // 用真实语音面板边界限定宽度，同时留足多行高度，不修改任何字幕文字或剧情文件。
  // 普通单人、特殊角色及换装同样受右栏遮挡；作用域按档案语音视图，而不是角色白名单。
  if(!cmd||!model||!model.chara||a.location!=="CharaCollection")return cmd;
  var detail=a.doc&&a.doc.getElementById("cardDetail");
  if(!detail||detail.classList.contains("showLive2dFullscreen"))return cmd;
  // 换装会隐藏第一个语音分类，不能用其零尺寸矩形判断整个右栏不存在。
  var panels=a.doc.querySelectorAll("#charaVoice .commonFrame3"),right=0;
  for(var i=0;i<panels.length;i++){
    var rect=panels[i].getBoundingClientRect();
    if(rect.width>0&&rect.height>0&&rect.left>200&&(!right||rect.left<right))right=rect.left;
  }
  if(!(right>200))return cmd;
  var width=Math.min(560,Math.floor(right-45));
  cmd.textFieldSizeX=width;
  cmd.textFieldSizeY=260;
  var paired=model.chara.doubleUnitFlg&&(!costume||costume==="00");
  var anchor=typeof cmd.x==="number"&&isFinite(cmd.x)?cmd.x:(paired?400:250);
  cmd.txtAdjustX=Math.floor((right-15)/2)-anchor;
  cmd.txtAdjustY=140;
  return cmd;
}
var cnUnusedGalleryOwners={1001:1,1002:1,1003:1,1004:1,1005:1,1006:1,1007:1,1008:1,1009:1,1010:1,1011:1,1012:1,1013:1,1014:1,1015:1,1016:1,1017:1,1018:1,1019:1,1020:1,1021:1,1022:1,1023:1,1024:1,1025:1,1026:1,1027:1,1028:1,1029:1,1030:1,1031:1,1032:1,1033:1,1034:1,1035:1,1036:1,1037:1,1038:1,1039:1,1040:1,1041:1,1042:1,1043:1,1044:1,1045:1,1046:1,1047:1,1048:1,1049:1,1050:1,1051:1,1052:1,1053:1,1101:1,1102:1,1103:1,1104:1,1105:1,1106:1,1107:1,1108:1,1109:1,1110:1,1112:1,1113:1,1116:1,1117:1,1118:1,1120:1,1121:1,1125:1,1133:1,1137:1,1139:1,1143:1,1144:1,1201:1,1202:1,1203:1,1209:1,1210:1,1216:1,1217:1,1301:1,1302:1,1303:1,1309:1,1401:1,1402:1,1501:1,1502:1,1601:1,1701:1,1801:1,2001:1,2002:1,2003:1,2004:1,2005:1,2006:1,2007:1,2009:1,2100:1,2101:1,2102:1,2103:1,2104:1,2105:1,2106:1,2107:1,2201:1,2202:1,2203:1,2300:1,2301:1,2400:1,2401:1,2402:1,2500:1,2501:1,2502:1,2503:1,2600:1,2601:1,2602:1,2700:1,2701:1,3001:1,3002:1,3003:1,3004:1,3005:1,3006:1,3007:1,3008:1,3009:1,3010:1,3011:1,3012:1,3013:1,3014:1,3015:1,3016:1,3017:1,3018:1,3019:1,3020:1,3021:1,3022:1,3023:1,3024:1,3025:1,3026:1,3027:1,3028:1,3029:1,3030:1,3031:1,3032:1,3033:1,3034:1,3035:1,3036:1,3037:1,3038:1,3039:1,3040:1,3041:1,3042:1,3043:1,3044:1,3045:1,3046:1,3047:1,3048:1,3049:1,3050:1,3052:1,3053:1,3054:1,3055:1,3056:1,3057:1,3058:1,3059:1,3501:1,3502:1,3503:1,3504:1,3505:1,3901:1,3902:1,4001:1,4002:1,4003:1,4004:1,4011:1,4012:1,4013:1,4014:1,4021:1,4022:1,4023:1,4024:1,4025:1,4026:1,4027:1,4028:1,4029:1,4031:1,4032:1,4033:1,4034:1,4035:1,4036:1,4044:1,4045:1,4046:1,4051:1,4052:1,4053:1,4061:1,4062:1,4121:1,4122:1};
function cnUnusedGalleryEntry(id){id=String(id);return Object.prototype.hasOwnProperty.call(cnUnusedGalleryOwners,id)?{cue:"vo_char_"+id+"_00_12"}:null;}

var cnRarityAwakeningOwners={1047:1,3021:1,3034:1,3036:1,3039:1,3040:1,3041:1,3042:1,3044:1,3045:1,3047:1,3048:1};
function cnRarityAwakeningCue(id){
  return Object.prototype.hasOwnProperty.call(cnRarityAwakeningOwners,String(id)) ? "vo_char_"+id+"_00_22" : null;
}
function cnRarityDefault(view){return view.live2dId==="00" && view.voicePrefixNo==="00";}
function cnRarityAppend(view,id){
  var cue=cnRarityAwakeningCue(id),voice=view.el.querySelector("#charaVoice");
  if(!cue || !voice)return;
  var panel=a.doc.createElement("div"),title=a.doc.createElement("p"),button=a.doc.createElement("div");
  panel.className="commonFrame3 rarityAwakeningGallery";
  title.className="common_title_frame";title.textContent="未采纳觉醒语音";
  button.className="commonFrame4 voiceBtn";button.textContent="未实装五星觉醒语音";
  button.setAttribute("data-rarity-awakening",cue);
  panel.appendChild(title);panel.appendChild(button);voice.appendChild(panel);
  cnRarityRefresh(view);
}
function cnRarityRefresh(view){
  var archive=view.el.querySelector(".cnArchiveBlock");
  if(archive)archive.style.display=cnRarityDefault(view)?"":"none";
  cnArchiveGateRefresh(view);
  var unused=view.el.querySelector(".unusedGallery");
  if(unused)unused.style.display=cnRarityDefault(view)?"":"none";
  var panel=view.el.querySelector(".rarityAwakeningGallery");
  if(panel)panel.style.display=cnRarityDefault(view)?"":"none";
}
/* Current gallery-only auditions: the bits bind an exact default actor, exact source cue and a checked HCA. */
var cnArchiveSlots=["03","04","05","06","07","08","09","10","11","32","41","63","64","65","66","23","46"];
var cnArchiveBits={1001:131071,1002:131071,1003:131071,1004:131071,1005:131071,1006:131071,1007:131071,1008:131071,1009:131071,1010:131071,1011:131071,1012:131071,1013:131071,1014:131071,1015:131071,1016:131071,1017:131071,1018:131071,1019:131071,1020:131071,1021:122879,1022:131071,1023:131071,1024:114687,1025:131071,1026:131071,1027:131071,1028:131071,1029:131071,1030:129023,1031:131071,1032:131071,1033:131071,1034:131071,1035:131071,1036:122879,1037:131071,1038:126975,1039:131071,1040:131071,1041:131071,1042:100351,1043:131071,1044:131071,1045:122879,1046:131071,1047:131071,1048:131071,1049:131071,1050:131071,1051:131071,1052:131071,1053:122879,1101:131071,1102:122879,1103:131071,1104:126975,1105:131071,1106:131071,1107:131071,1108:131071,1109:131071,1110:131071,1112:126975,1113:131071,1116:131071,1117:131071,1118:131071,1120:131071,1121:131071,1125:131071,1133:131071,1137:126975,1139:131071,1143:131071,1144:131071,1201:131071,1202:131071,1203:114687,1209:131071,1210:126975,1216:131071,1217:131071,1301:131071,1302:131071,1303:131071,1309:131071,1401:126975,1402:131071,1501:131071,1502:122879,1601:122879,1701:131071,1801:126975,2001:131071,2002:4095,2003:131071,2004:131071,2005:131071,2006:131071,2007:131071,2009:131071,2100:131071,2101:98303,2102:131071,2103:106495,2104:131071,2105:131067,2106:131071,2107:100351,2201:131071,2202:98303,2203:131071,2300:131071,2301:131067,2400:131071,2401:131071,2402:122875,2500:131071,2501:131071,2502:131071,2503:131067,2600:131071,2601:131067,2602:98303,2700:131071,2701:131071,3001:131071,3002:131071,3003:131071,3004:131071,3005:131071,3006:131071,3007:131071,3008:131071,3009:131071,3010:131071,3011:131071,3012:131071,3013:131071,3014:131071,3015:131071,3016:131071,3017:131071,3018:131071,3019:131071,3020:131071,3021:131071,3022:131071,3023:131071,3024:131071,3025:131071,3026:131071,3027:131071,3028:131071,3029:131071,3030:131071,3031:131071,3032:131071,3033:131071,3034:131071,3035:131071,3036:131071,3037:131071,3038:131071,3039:131071,3040:131071,3041:131071,3042:131071,3043:131071,3044:131071,3045:131071,3046:131071,3047:131071,3048:131071,3049:131071,3050:131071,3051:131071,3052:131071,3053:131071,3054:131071,3055:131071,3056:131071,3057:131071,3058:131071,3059:131071,3501:131071,3502:131071,3503:118783,3504:126975,3505:126975,3901:131071,3902:131071,4001:131071,4002:131071,4003:131071,4004:131071,4011:131071,4012:131071,4013:131071,4014:131071,4021:131071,4022:131071,4023:131071,4024:131071,4025:131071,4026:131071,4027:131071,4028:131071,4029:131071,4031:131071,4032:131071,4033:131071,4034:131071,4035:131071,4036:131071,4041:131071,4042:131071,4043:131071,4044:131071,4045:131071,4046:131071,4051:131071,4052:131071,4053:131071,4061:131071,4062:131071,4121:131071,4122:131071};
var cnArchiveSections=[
  ["个人剧情通关",["03","04","05"],["第一话通关","第二话通关","第三话通关"]],
  ["个人剧情选关",["06","07","08","09","10","11"],["选关语音①","选关语音②","选关语音③","选关语音④","选关语音⑤","选关语音⑥"]],
  ["团队对战",["32"],["GvG 语音"]],
  ["看板互动",["41"],["隐藏点击语音"]],
  ["Magia",["63","64","65","66"],["Magia ①","Magia ②","Magia ③","Magia ④"]]
];
/* Independent archive previews never remove "off" or edit the ordinary rank-locked control. */
function cnArchiveGated(slot){return slot==="23"||slot==="46";}
function cnArchiveOrdinaryAvailable(view,id,slot){
 var voice=view.el.querySelector("#charaVoice");if(!voice)return false;
 var cue="vo_char_"+id+"_00_"+slot;
 // Separate data selectors intentionally omit our data-archive-slot; an existing rarity audition also takes precedence.
 var els=voice.querySelectorAll('[data-voice="'+slot+'"],[data-rarity-awakening="'+cue+'"],[data-unused-voice="'+cue+'"]');
 for(var j=0;j<els.length;j++){
  var n=els[j],ok=!n.disabled&&n.getAttribute("aria-disabled")!=="true";
  for(var e=n;e&&e!==voice;e=e.parentElement){
   if(e.hidden||e.classList.contains("off")||e.classList.contains("hide")||e.style.display==="none"){ok=false;break;}
  }
  if(ok&&view.el.parentNode&&view.el.querySelector("#cardDetailWrap.voice")&&voice.getClientRects().length&&!n.getClientRects().length)ok=false;
  if(ok)return true;
 }
 return false;
}
function cnArchiveGateRefresh(view){
 var id=view.model&&view.model.toJSON().charaId,wrap=view.el.querySelector(".cnArchiveBlock");
 if(!wrap||!id)return;
 var keys=["23","46"],labels=["觉醒语音④（资料试听）","胜利语音④（资料试听）"],panel=wrap.querySelector(".cnArchiveGated"),head,list;
 for(var i=0;i<keys.length;i++){
  var slot=keys[i],cue="vo_char_"+id+"_00_"+slot,needed=cnRarityDefault(view)&&cnArchiveAllowed(id,slot)&&!cnArchiveOrdinaryAvailable(view,id,slot);
  var el=panel&&panel.querySelector('[data-archive-slot="'+slot+'"]');
  if(!needed){if(el)el.parentNode.removeChild(el);continue;}
  if(!panel){
   panel=a.doc.createElement("div");panel.className="commonFrame3 cnArchiveGated";
   head=a.doc.createElement("p");head.className="common_title_frame cnArchiveTitle";
   head.textContent="资料试听";
   list=a.doc.createElement("div");list.className="cnArchiveSlotList";
   panel.appendChild(head);panel.appendChild(list);wrap.appendChild(panel);
  }
  if(!el){list=panel.querySelector(".cnArchiveSlotList");el=a.doc.createElement("div");el.className="commonFrame4 voiceBtn";
    el.setAttribute("data-archive-slot",slot);el.setAttribute("data-archive-voice",cue);el.textContent=labels[i];list.appendChild(el);}
 }
 if(panel&&!panel.querySelector("[data-archive-slot]"))wrap.removeChild(panel);
}
function cnArchiveGateWatch(view){
 if(view.cnGateObs)view.cnGateObs.disconnect();
 if(typeof MutationObserver==="undefined")return;
 var v=view.el.querySelector("#charaVoice");if(!v)return;
 var ob=new MutationObserver(function(changes){
  for(var i=0;i<changes.length;i++){
   var n=changes[i].target,inside=false;
   for(;n&&n!==v;n=n.parentElement){if(n.classList&&n.classList.contains("cnArchiveBlock")){inside=true;break;}}
   if(!inside){cnArchiveGateRefresh(view);break;}
  }
 });view.cnGateObs=ob;
 ob.observe(v,{subtree:true,childList:true,attributes:true,attributeFilter:["class","style","hidden","disabled","aria-disabled"]});
}

function cnArchiveAllowed(id,slot){
  var at=cnArchiveSlots.indexOf(slot);
  return at>=0&&Object.prototype.hasOwnProperty.call(cnArchiveBits,String(id))&&!!(cnArchiveBits[String(id)]&(1<<at));
}
function cnArchiveAppend(view,id){
  var voice=view.el.querySelector("#charaVoice");if(!voice||!cnArchiveBits[String(id)])return;
  var wrap=a.doc.createElement("div");wrap.className="cnArchiveBlock";
  for(var n=0;n<cnArchiveSections.length;n++){
    var desc=cnArchiveSections[n],section=a.doc.createElement("div"),head=a.doc.createElement("p"),list=a.doc.createElement("div");
    section.className="commonFrame3";head.className="common_title_frame cnArchiveTitle";
    list.className="cnArchiveSlotList";
    for(var j=0;j<desc[1].length;j++){
      var slot=desc[1][j];if(!cnArchiveAllowed(id,slot))continue;
      var item=a.doc.createElement("div");item.className="commonFrame4 voiceBtn";
      item.setAttribute("data-archive-slot",slot);item.setAttribute("data-archive-voice","vo_char_"+id+"_00_"+slot);
      item.textContent=desc[2][j];list.appendChild(item);
    }
    if(list.children.length){head.textContent=desc[0];section.appendChild(head);section.appendChild(list);wrap.appendChild(section);}
  }
  if(wrap.children.length)voice.appendChild(wrap);
}
var cnCollectionVoiceEpoch=0;
function cnCollectionReleaseTapV1(view){
  var epoch=cnCollectionVoiceEpoch;
  setTimeout(function(){
    if(epoch===cnCollectionVoiceEpoch&&a.location==="CharaCollection"&&a.doc.getElementById("cardDetail")===view.el)a.tapBlock(!1);
  },500);
}
function cnCollectionStopVoiceV1(){cnCollectionVoiceEpoch++;d.stopVoice();}
function cnCollectionDelayedVoiceV1(view,voice){
  var epoch=cnCollectionVoiceEpoch;
  setTimeout(function(){
    var detail=a.doc&&a.doc.getElementById("cardDetail");
    if(epoch===cnCollectionVoiceEpoch&&a.location==="CharaCollection"&&detail===view.el&&detail.classList.contains("showLive2dFullscreen"))d.startVoice(voice);
  },200);
}
var k=function(b,e,f){if(!e)cnCollectionStopVoiceV1();var c={};c.id=String(b.charaId+(f||"00"));c.x=!b.chara.doubleUnitFlg||b.chara.doubleUnitFlg&&f&&"00"!==f?250:400;c.y=1024===a.displayWidth?Math.floor(a.doc.getElementsByTagName("body")[0].offsetHeight/2):Math.ceil(a.shortSize/2);!b.chara.doubleUnitFlg||f&&"00"!==f||(c.subId=b.chara.doubleUnitLive2dDetail,c.subX=-80,c.subY=0);e?(c.voice=
e,c.key=e,d.storyMotionL2dVoice(cnCollectionCaptionV1(b,c,f))):(c.type=1,c.key="idle",d.endL2d(),c.txtVisible=!0,d.startL2d(cnCollectionCaptionV1(b,c,f)))},l=function(a,d){var b;d.live2dList.filter(function(c,d){0<=c.live2dId.indexOf(a)&&(b=c)});return b};return m.View.extend({id:"cardDetail",events:function(){var b={};b[a.cgti+" #detailCardImage .cardImg"]=this.cardZoom;b[a.cgti+" #detailCardImage .zoomImg"]=this.cardZoom;b[a.cgti+" #detailTab li"]=this.tabChange;b[a.cgti+" .collectionBack"]=this.detailClose;b[a.cgti+" .voiceBtn"]=this.voiceStart;b[a.cgti+
" .cardIllustWrap .mb_pink"]=this.visualChangeCard;b[a.cgti+" .miniCharaBtn .mb_pink"]=this.visualChangeCommand;b[a.cgti+" .moviePlayBtn"]=this.charaMoviewPlay;b[a.cgti+" .live2dChangeBtn"]=this.live2dChange;b[a.cgti+" .voicePlayBtn"]=this.playVoice;b[a.cgti+" .moviePlayBtn"]=this.charaMoviewPlay;b[a.cgti+" .fullScreenEnd"]=this.finishFullScreen;b[a.cgti+" .voiceCheck"]=this.voiceCheck;return b},initialize:function(b){cnCollectionStopVoiceV1();a.androidKeyStop=!0;this.live2dId="00";this.template=h.template(n);b=this.model.toJSON().currentCard;
if(b=l(this.live2dId,b))this.voicePrefixNo=b.voicePrefixNo,this.voiceFullScreen=!1},render:function(){var model=this.model.toJSON();this.$el.html(this.template({model:model,unusedGalleryEntry:cnUnusedGalleryEntry(model.charaId)}));cnRarityAppend(this,model.charaId);cnArchiveAppend(this,model.charaId);cnRarityRefresh(this);cnArchiveGateWatch(this);return this},cardZoom:function(b){b.preventDefault();a.isScrolled()||a.doc.querySelector("#detailCardImage").classList.toggle("zoom")},tabChange:function(b){cnCollectionStopVoiceV1();var e=b.currentTarget.dataset.type;a.doc.querySelector("#cardDetailWrap").className=e;cnArchiveGateRefresh(this);"voice"==e?(k(this.model.toJSON(),null,this.live2dId),a.addClass(a.doc.querySelector("#detailCardImage"),
"hide")):(d.endL2d(),a.removeClass(a.doc.querySelector(".voiceBtn.current"),"current"),a.removeClass(a.doc.querySelector("#detailCardImage"),"hide"));a.removeClass(b.currentTarget.parentNode.querySelector(".current"),"current");a.addClass(b.currentTarget,"current");a.scrollRefresh(null,null,!0)},detailClose:function(b){if(b&&(b.preventDefault(),a.isScrolled()))return;if(this.cnGateObs){this.cnGateObs.disconnect();this.cnGateObs=null;}cnCollectionStopVoiceV1();a.tapBlock(!1);d.endL2d();this.remove();a.removeClass(a.doc.querySelector("#mainContent"),"hide");a.removeClass(a.doc.querySelector("#globalMenuContainer"),
"hide");a.androidKeyStop=!1;a.scrollRefresh()},voiceStart:function(b){b.preventDefault();if(!a.isScrolled()){var e=this.model.toJSON().charaId,f="vo_char_"+e+"_"+this.voicePrefixNo+"_"+b.currentTarget.dataset.voice;var extra=b.currentTarget.dataset.unusedVoice,entry;var awakening=b.currentTarget.dataset.rarityAwakening;if(awakening!==undefined){if(extra!==undefined||!cnRarityDefault(this)||b.currentTarget.dataset.voice!==undefined||awakening!==cnRarityAwakeningCue(e))return;f=awakening;}var aslot=b.currentTarget.dataset.archiveSlot,acue=b.currentTarget.dataset.archiveVoice;if(aslot!==undefined||acue!==undefined){if(extra!==undefined||awakening!==undefined||b.currentTarget.dataset.voice!==undefined||!cnRarityDefault(this)||!cnArchiveAllowed(e,aslot)||(cnArchiveGated(aslot)&&cnArchiveOrdinaryAvailable(this,e,aslot))||acue!=="vo_char_"+e+"_00_"+aslot||!this.el.contains(b.currentTarget)||!b.currentTarget.parentNode||b.currentTarget.parentNode.style.display==="none")return;f=acue;}if(extra!==undefined){entry=cnUnusedGalleryEntry(e);if(!entry||extra!==entry.cue||!cnRarityDefault(this)||b.currentTarget.dataset.voice!=="12")return;f=entry.cue;}cnCollectionStopVoiceV1();var c=!1;this.model.toJSON().chara.doubleUnitFlg&&"00"==this.live2dId&&(c=!0);var g=this.model.toJSON().chara.doubleUnitFlg&&"88"==this.live2dId;this.voiceFullScreen?(a.doc.getElementById("charaVoice").getElementsByClassName("current")[0]&&a.removeClass(a.doc.getElementById("charaVoice").getElementsByClassName("current")[0]),
a.addClass(a.doc.getElementById("cardDetail"),"showLive2dFullscreen"),a.tapBlock(!0),a.androidKeyStop=!0,b={},b.id=String(e+this.live2dId),b.key=g?"idle":f,b.type=g?1:0,b.x=c?Math.floor(a.doc.getElementsByTagName("body")[0].offsetWidth/2)+180:Math.floor(a.doc.getElementsByTagName("body")[0].offsetWidth/2),b.y=1024===a.displayWidth?Math.floor(a.doc.getElementsByTagName("body")[0].offsetHeight/2):Math.ceil(a.shortSize/2),c&&(b.subId=this.model.toJSON().chara.doubleUnitLive2dDetail,b.subX=-60,b.subY=
0),b.txtVisible=!0,d.startL2d(b),g&&cnCollectionDelayedVoiceV1(this,f),cnCollectionReleaseTapV1(this)):(a.removeClass(a.doc.querySelector(".voiceBtn.current"),"current"),a.addClass(b.currentTarget,"current"),g?d.startVoice(f):(c={},c.id=String(e+this.live2dId),c.voice=f,d.storyMotionL2dVoice(cnCollectionCaptionV1(this.model.toJSON(),c,this.live2dId))))}},finishFullScreen:function(b){b.preventDefault();a.isScrolled()||(cnCollectionStopVoiceV1(),a.tapBlock(!1),a.removeClass(a.doc.getElementById("cardDetail"),"showLive2dFullscreen"),a.androidKeyStop=!1,k(this.model.toJSON(),
null,this.live2dId))},voiceCheck:function(b){b.preventDefault();a.isScrolled()||(this.voiceFullScreen?(a.removeClass(b.currentTarget,"on"),this.voiceFullScreen=!1):(a.addClass(b.currentTarget,"on"),this.voiceFullScreen=!0))},visualChangeCard:function(b){b.preventDefault();if(!a.isScrolled()&&(b=b.currentTarget,!b.classList.contains("off")&&!b.classList.contains("selected"))){a.removeClass(a.doc.querySelector(".cardIllustWrap .selected"),"selected");a.addClass(b,"selected");b=this.model.get("cardList")[b.dataset.cardarrindex];
var e=a.doc.querySelector("#detailCardImage .cardImg"),f=a.doc.querySelector("#detailCardImage .cardFrame"),c=a.doc.querySelector("#detailCardImage .zoomImg img"),g="frame_"+b.card.attributeId.toLowerCase()+"_"+b.card.rank.toLowerCase();e.dataset.nativeimgkey="card_"+b.cardId+"_c";e.dataset.src="resource/image_native/card/image/card_"+b.cardId+"_c.png";c.dataset.nativeimgkey="card_"+b.cardId+"_c";c.dataset.src="resource/image_native/card/image/card_"+b.cardId+"_c.png";f.dataset.nativebgkey=g;f.dataset.src=
"resource/image_native/card/frame/"+g+".png";d.getBaseData(a.getNativeObj());a.doc.querySelector(".illustrator").textContent=b.card.illustrator;a.doc.querySelector(".illustTitle").textContent="★"+b.rankNum+

// TL(LiviaMedeiros): "插画"
"插画"

}},visualChangeCommand:function(b){var e,f;b.preventDefault();a.isScrolled()||(b=b.currentTarget,b.classList.contains("off")||b.classList.contains("selected")||(a.removeClass(a.doc.querySelector(".miniCharaBtn .selected"),"selected"),a.addClass(b,"selected"),"chara"==b.dataset.commandtype?
(e="mini/image/",f="mini_"+this.model.toJSON().currentCard.card.miniCharaNo+"_d",this.model.toJSON()):(e="card/image/",f="card_"+this.model.get("cardList")[b.dataset.cardarrindex].cardId+"_d",this.model.get("cardList")),b=a.doc.querySelectorAll(".discPreview .discWrap img"),h.each(b,function(a){a.dataset.nativeimgkey=f;a.dataset.src="resource/image_native/"+e+f+".png"}),d.getBaseData(a.getNativeObj())))},live2dChange:function(b){b.preventDefault();a.isScrolled()||(cnCollectionStopVoiceV1(),a.removeClass(a.doc.querySelector(".live2dBtns .current"),
"current"),a.addClass(b.currentTarget,"current"),this.live2dId=b.currentTarget.dataset.live2did,b=this.model.toJSON().currentCard,this.voicePrefixNo=l(this.live2dId,b).voicePrefixNo,cnRarityRefresh(this),"00"!==this.voicePrefixNo?(a.addClass(a.doc.querySelector("#charaVoice .chara"),"hide"),a.addClass(a.doc.querySelector("#charaVoice .compose"),"hide"),a.addClass(a.doc.querySelector("#charaVoice .quest"),"hide")):(a.removeClass(a.doc.querySelector("#charaVoice .chara"),"hide"),a.removeClass(a.doc.querySelector("#charaVoice .compose"),
"hide"),a.removeClass(a.doc.querySelector("#charaVoice .quest"),"hide")))},charaMoviewPlay:function(b){b.preventDefault();if(!a.isScrolled()){a.androidKeyStop=!0;d.stopVoice();var e=this.model.toJSON().charaId;$(a.ready.target).on("webkitAnimationEnd",function(){d.changeBg("web_black.jpg");$(a.ready.target).off();$(a.ready.target).on("webkitAnimationEnd",function(b){"readyFadeOut"==b.originalEvent.animationName&&(a.ready.target.className="")});$("#commandDiv").on("nativeCallback",function(b,c){a.androidKeyStop=
!1;a.ready.target.className="nativeFadeOut";d.startBgm(a.bgm);d.changeBg(a.background);d.setWebView();$("#commandDiv").off()});setTimeout(function(){d.setWebView(!1);d.stopBgm();d.playCharaMovie(e)},500)});a.addClass(a.ready.target,"preNativeFadeIn")}},playVoice:function(b){b.preventDefault();a.isScrolled()||(d.stopVoice(),b="vo_char_"+this.model.toJSON().charaId+"_00_01",d.startVoice(b))}})});
