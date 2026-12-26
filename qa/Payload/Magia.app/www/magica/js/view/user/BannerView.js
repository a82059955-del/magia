/* CN_OFFLINE_BANNER_TITLES_V2 */
/* Only the three reviewed offline banner surfaces; image success remains untouched. */
(function(){
  if(window.__MAGIA_OFFLINE_DOCUMENT__!==true||window.__cnOfflineBannerTitles)return;
  function plain(value){var t=document.createElement('textarea');t.innerHTML=String(value||'').replace(/<br\s*\/?\s*>/gi,' ').replace(/<[^>]*>/g,'');return t.value.replace(/\s+/g,' ').trim();}
  var specials={
    '/magica/resource/image_web/banner/announce/banner_0119_m.png':'スタートダッシュガチャ',
    '/magica/resource/image_web/banner/gacha/gachabanner_0730_m.png':'スタートダッシュメモリアガチャ',
    '/magica/resource/image_web/banner/common/banner_purchase_001_1_m.png':'マギアパスポート',
    '/magica/resource/image_web/banner/common/banner_purchase_001_1_a.png':'マギアパスポート',
    '/magica/resource/image_web/banner/announce/banner_0317_m.png':'年末梦幻Magia签'
  };
  function pathname(img){var a=document.createElement('a');a.href=img.getAttribute('src')||'';return a.pathname;}
  function title(img,rows,news){var p=pathname(img),row=null;for(var j=0;j<(rows||[]).length;j++){var x=rows[j];if(p===x.imagePath+'_m.png'||p===x.imagePath+'_s.png'){row=x;break;}}
    if(row&&plain(row.description))return plain(row.description);
    var host=img.parentNode,id=row&&row.announcementId||host&&host.getAttribute('data-newsId');
    for(var j=0;j<(news||[]).length;j++)if(String(news[j].id)===String(id)&&plain(news[j].subject))return plain(news[j].subject);
    return specials[p]||'';
  }
  // The original IMG (including its original link, classes and animation) owns
  // both the artwork and the alt text. Never create a sibling, frame or button.
  function bind(img,label,kind,archive,passive){
    if(!label)return;img.alt=label;
    if(img.__cnOfflineBannerAlt)return;img.__cnOfflineBannerAlt=true;
    var keys=['width','height','font-size','text-align','display'],saved=null,alternate=false;
    function putBox(broken){
      if(!saved){saved=keys.map(function(k){return [img.style.getPropertyValue(k),img.style.getPropertyPriority(k)];});}
      if(kind==='Side'){img.style.width='160px';img.style.height='60px';}
      if(kind==='Carousel'){img.style.width='272px';img.style.height='72px';}
      if(broken){img.style.display='inline-block';img.style.fontSize='14px';img.style.textAlign='center';}
    }
    function restore(){if(!saved)return;keys.forEach(function(k,i){if(saved[i][0])img.style.setProperty(k,saved[i][0],saved[i][1]);else img.style.removeProperty(k);});saved=null;}
    var originalPath=passive?pathname(img):'/magica/resource/image_web/banner/announce/banner_0426_s.png';
    function fail(){
      if(archive&&!alternate&&pathname(img)===originalPath){
        alternate=true;putBox(false);img.style.objectFit='contain';img.src=archive;return;
      }
      // No supported offline destination and no artwork: do not leave a broken hotspot.
      if(passive&&img.parentNode===passive){if(passive.parentNode)passive.parentNode.removeChild(passive);return;}
      putBox(true);
    }
    img.addEventListener('error',fail);img.addEventListener('load',function(){
      if(!img.naturalWidth)return;
      if(archive&&pathname(img)===archive){putBox(false);return;}
      if(alternate){img.style.removeProperty('object-fit');alternate=false;}
      restore();
    });
    if(img.complete&&!img.naturalWidth&&img.getAttribute('src'))fail();
  }
  // 1077 has no matching route or dated offline catalog for these exact editions.
  // Confirm path, link, window and side slot, not just an image number reused by later editions.
  var inactiveSide={
    376:["0351","#/RegularEventTop","2020-03-04 15:00:00","2020-03-16 14:59:59","心魔战 振动的海蓝宝石之踵"],
    433:["0385","#/RegularEventTop","2020-05-22 15:10:00","2020-06-03 14:59:59","心魔战 顺从的红宝石之脐"],
    466:["0399","#CampaignQuizTop","2020-08-17 15:10:00","2020-09-07 14:59:59","魔法纪录奇迹问答"],
    536:["0448","#/CampaignBoxGachaTop","2020-12-28 15:00:00","2021-01-19 14:59:59","2021年御神签箱"],
    629:["0492","#/CampaignSummerMissionTop","2021-06-28 15:10:00","2021-08-13 14:59:59","夏日任务"],
    743:["0553","#/CampaignBoxGachaTop","2022-01-11 00:00:00","2022-01-18 14:59:59","时女拾遗物语 御神签箱"],
    880:["0617","#CampaignQuizTop","2022-08-22 15:10:00","2022-09-05 14:59:59","魔法纪录奇迹问答"],
    962:["0643","#/CampaignBoxGachaTop","2023-01-10 15:00:00","2023-01-17 14:59:59","新春☆初梦Scramble 御神签箱"],
    1142:["0721","#/CampaignBoxGachaTop","2024-01-01 00:00:00","2024-01-19 14:59:59","新年龙突猛进！御神签箱"]
  };
  // Exact source descriptions only. Never change the shared data, image or destination.
  // Suffix, link, original dates, announcement flag, original text, Chinese IMG alt.
  var sideTitles={
    585:["0470","#/CampaignSumoTop","2021-04-01 00:00:00","2021-04-14 14:59:59",false,"マジカル紙相撲 鏡場所","魔法纸相扑 镜界赛场"],
    674:["0515","#/MissionTop/1251","2021-09-13 15:10:00","2021-09-21 23:59:59",false,"ミッションストーリー【お月見はゆらねむパジャマパーティー】","任务剧情【赏月就要在熟睡的睡衣派对】"],
    702:["0532","#/MissionTop","2021-11-12 00:00:00","2021-11-19 23:59:59",true,"正直になりたい神楽燦","神乐灿想要变得直率"],
    784:["0578","#/CampaignSumoTop","2022-04-01 00:00:00","2022-04-18 14:59:59",false,"相撲豪華版","相扑豪华版"],
    1002:["0656","#/CampaignSumoTop","2024-03-25 16:00:00","2024-03-25 16:10:00",false,"相撲超豪華版","相扑超豪华版"],
    1241:["0748","#/EventWitchExchangePage","2024-07-12 15:00:00","2024-07-19 14:59:59",false,"右上：アリナのアトリエ ストーリー追加ミニバナー","右上：阿莉娜的工作室 追加剧情小横幅"]
  };
  window.__cnOfflineBannerTitles={
    home:function(root,rows){var images=root.querySelectorAll('img.mypageBanner');for(var j=0;j<images.length;j++)bind(images[j],title(images[j],rows,[]),'Carousel');},
    side:function(root,row){var img=root.querySelector('img');if(!img)return;var label=plain(row.description),archive=null;
      var entry=sideTitles[row.bannerId];
      if(entry&&window.__MAGIA_OFFLINE_DOCUMENT__===true&&typeof row.bannerId==='number'&&
          row.showMypageSub===true&&row.showMypage===false&&row.showAnnounce===entry[4]&&
          row.outerBannerLink===''&&!row.announcementId&&row.description===entry[5]&&
          row.imagePath==='/magica/resource/image_web/banner/announce/banner_'+entry[0]&&
          row.bannerLink===entry[1]&&row.startAt===entry[2]&&row.endAt===entry[3]&&
          root.getAttribute('data-href')===entry[1]&&pathname(img)===row.imagePath+'_s.png')label=entry[6];
      if(row.bannerId===513&&row.imagePath==='/magica/resource/image_web/banner/announce/banner_0426'&&row.bannerLink==='#/MissionTop'){
        archive='/magica/resource/image_web/announcement_archive/54d4c33b0c9a42065767ca2d29a1622584fefc7df8693f3f842310ae5c08c6e1.png';
        if(label==='ストーリーミッション')label='剧情任务';
      }
      var spec=inactiveSide[row.bannerId],passive=null;
      if(spec&&row.showMypageSub===true&&row.imagePath==='/magica/resource/image_web/banner/announce/banner_'+spec[0]&&
          row.bannerLink===spec[1]&&row.startAt===spec[2]&&row.endAt===spec[3]&&
          root.getAttribute('data-href')===spec[1]&&pathname(img)===row.imagePath+'_s.png'){
        // The original image remains. There must be no linkBtn, delegated tap, sound or input lock.
        root.classList.remove('linkBtn','TE','se_decide');root.removeAttribute('data-href');
        passive=root;
        if(!label||/[ぁ-ヿ]/.test(label))label=spec[4];
        if(row.bannerId===466)archive='/magica/resource/image_web/announcement_archive/da08d5e411642b578c6a6a6eb8de3645c88a5f66403a44c3dc43db6e81c7b9a6.png';
        if(row.bannerId===376||row.bannerId===433)archive=row.imagePath+'_m.png';
      }
      bind(img,label,'Side',archive,passive);},
    announce:function(root,rows,news){var images=root.querySelectorAll('#announceBannerArea .pickUpEvent img');for(var j=0;j<images.length;j++)bind(images[j],title(images[j],rows,news),'Announce');}
  };
})();

define("underscore backbone backboneCommon ajaxControl text!template/base/MypageBanner.html command".split(" "),function(g,k,a,h,l,m){return k.View.extend({events:function(){var b={};b["touchstart .mypageBanner"]=this.bannerTouch;b["touchmove .mypageBanner"]=this.bannerMoving;b["touchend .mypageBanner"]=this.bannerTouchend;b["webkitTransitionEnd .mypageBanner"]=this.bannerAnimation;b["webkitAnimationEnd .mypageBanner"]=this.bannerAnimation;b["webkitanimationend .mypageBanner"]=this.bannerAnimation;
b["animationend .mypageBanner"]=this.bannerAnimation;b[a.cgti+" .bannerPassport"]=this.passPortBanner;b[a.cgti+" .announceOpen"]=this.announceOpen;b[a.cgti+" .mypageBannerOuterlink"]=this.outerLink;b[a.cgti+" .lot2019"]=this.lotPop;return b},initialize:function(b){this.model=JSON.parse(b);this.lot2019=a.storage.gameUser.toJSON().lotCode2019?a.storage.gameUser.toJSON().lotCode2019:"";this.template=g.template(l);this.campaignBannerMake()},render:function(){var b={},c=Date.parse(h.getPageJson().currentTime),
d=(new Date(c)).getDay();b.week=d;d=a.storage.gameUser?a.storage.gameUser.toJSON():h.getPageJson().gameUser;if(d.passportExpiredAt){var e=Math.floor((Date.parse(d.passportExpiredAt)-c)/1E3/60/60/24);b.passport=-1<e?!1:!0}else b.passport=!0;b.passport=!1;d.startdashGachaExpiredAt?(e=Math.floor(Date.parse(d.startdashGachaExpiredAt)-c),b.startDashGacha=0<e?!0:!1):b.startDashGacha=!1;d.startdashMemoriaGachaExpiredAt?(e=Math.floor(Date.parse(d.startdashMemoriaGachaExpiredAt)-c),b.startDashGachaMemoria=
0<e?!0:!1):b.startDashGachaMemoria=!1;c=g.sortBy(this.model,function(a){return a.sortKey});if(h.getPageJson().cnHistoricalOrdinaryActivityOff===true)c=c.filter(function(row){return !/^#\/?Event(?:SingleRaid|Accomplish|DailyTower|Training|Tower)Top$/.test(String(row.bannerLink||'').trim())});if(h.getPageJson().cnHistoricalArenaMissionBannerOff===true)c=c.map(function(r){return r.bannerId===25&&r.imagePath==='/magica/resource/image_web/banner/announce/banner_0018'&&r.bannerLink==='#/EventArenaMissionTop'&&!r.announcementId&&!r.outerBannerLink?g.extend({},r,{bannerLink:''}):r});if(window.__MAGIA_OFFLINE_DOCUMENT__===true)c=c.map(function(r){if(!r||r.announcementId||r.outerBannerLink)return r;var path='/magica/resource/image_web/banner/announce/banner_';var retired=r.bannerLink==='#/RegularEventTop'&&((r.bannerId===328&&r.showMypage===true&&r.showMypageSub===false&&r.showAnnounce===true&&r.imagePath===path+'0314'&&r.startAt==='2019-12-26 15:10:00'&&r.endAt==='2019-12-31 14:59:59'));var summer=r.bannerId===863&&r.showMypage===true&&r.showMypageSub===false&&r.imagePath===path+'0604'&&r.startAt==='2022-07-29 15:10:00'&&r.endAt==='2022-08-29 14:59:59'&&r.bannerLink==='#/CampaignSummerMissionTop';return retired||summer?g.extend({},r,{bannerLink:''}):r;});this.$el.html(this.template({model:c,currentTime:h.getPageJson().currentTime,addShow:b}));window.__cnOfflineBannerTitles&&window.__cnOfflineBannerTitles.home(this.el,this.model);this.bannaerLength=this.el.getElementsByClassName("mypageBanner").length;(function(v,env,control){
if(window.__MAGIA_OFFLINE_DOCUMENT__!==true)return;
var home=control.getPageJson(),main=home.cnHistoricalSelectionWindow,more=home.cnHistoricalSelectionWindows;
if(!main||home.cnHistoricalOrdinaryActivityOff===true)return;
function bind(p){
var map=p.bannerLink==='#EventSingleRaidTop'||p.bannerLink==='#/EventSingleRaidTop',pre=home.cnHistoricalBannerPreview;
var daily=p.bannerLink==='#/EventDailyTowerTop'||(p.eventId===1091&&p.bannerId===387&&p.bannerLink==='#/EventDailyTowerTop\t');
if(pre&&(pre.bannerId!==p.bannerId||pre.imagePath!==p.imagePath||pre.bannerLink!==p.bannerLink||
   (!map&&(pre.openWallMs!==p.openWallMs||[180,265,460].indexOf(p.bannerId)<0))))return;
function timestamp(n){return typeof n==='number'&&isFinite(n)&&Math.floor(n)===n;}
if(!timestamp(p.openWallMs)||!timestamp(p.closeWallMs)||!timestamp(p.selectedAt)||p.openWallMs>=p.closeWallMs)return;
var rows=v.model||[],row=null,node=null,i;
for(i=0;i<rows.length;i++){
 var r=rows[i];if(!r||r.bannerId!==p.bannerId)continue;
 if(row||r.showMypage!==true||r.startAt!==p.startAt||r.endAt!==p.endAt||r.outerBannerLink||
    (p.eventId===1121&&p.bannerId===542?r.announcementId!==2239:!!r.announcementId)||
    r.imagePath!==p.imagePath||r.bannerLink!==p.bannerLink||(!map&&!daily&&!/^#\/Event(Tower|Accomplish)Top$/.test(r.bannerLink)))return;
 row=r;
}
if(!row)return;
var imgs=v.el.querySelectorAll('img.mypageBanner.linkBtn.se_decide'),src=row.imagePath+'_m.png',href=row.bannerLink;
for(i=0;i<imgs.length;i++){
 if(imgs[i].getAttribute('src')!==src||imgs[i].getAttribute('data-href')!==href)continue;
 if(node)return;node=imgs[i];
}
if(!node)return;
node.addEventListener(env.cgti,function(){
 var at=Math.max(Date.now(),p.selectedAt);
 if(at<p.closeWallMs&&(map||pre||at>=p.openWallMs))return;
 if(node.getAttribute('src')!==src||node.getAttribute('data-href')!==href||
    !node.classList.contains('linkBtn')||!node.classList.contains('se_decide'))return;
 node.classList.remove('linkBtn');node.classList.remove('se_decide');
 setTimeout(function(){if(node.getAttribute('src')===src&&node.getAttribute('data-href')===href){
  node.classList.add('linkBtn');node.classList.add('se_decide');
 }},0);
},true);
}
bind(main);
if(Array.isArray(more))for(var j=0;j<more.length;j++)if(more[j]&&more[j].bannerId!==main.bannerId)bind(more[j]);
})(this,a,h);(function(v,env,control){var p=control.getPageJson().cnHistoricalBannerPreview;
if(!p||typeof p.openWallMs!=='number'||!isFinite(p.openWallMs))return;
var row=null,cs=v.model||[],i;for(i=0;i<cs.length;i++){if(cs[i].bannerId===p.bannerId&&cs[i].imagePath===p.imagePath&&cs[i].bannerLink===p.bannerLink){row=cs[i];break;}}
if(!row)return;var imgs=v.el.querySelectorAll('img.mypageBanner.linkBtn');for(i=0;i<imgs.length;i++){var img=imgs[i];
if(img.getAttribute('src')!==row.imagePath+'_m.png'||img.getAttribute('data-href')!==row.bannerLink)continue;
var down=null,moved=false;if(env.cgti==='touchend'){
img.addEventListener('touchstart',function(e){var t=e.changedTouches[0];down=t?[t.clientX,t.clientY]:null;moved=e.touches.length!==1;},true);
img.addEventListener('touchmove',function(e){var t=e.changedTouches[0];if(t&&down&&(Math.abs(t.clientX-down[0])>16||Math.abs(t.clientY-down[1])>16))moved=true;},true);
img.addEventListener('touchcancel',function(){down=null;moved=true;},true);}
img.addEventListener(env.cgti,function(e){if(Date.now()>=p.openWallMs)return;
var node=e.currentTarget,drag=moved;if(env.cgti==='touchend'){var t=e.changedTouches[0];if(!t||!down||Math.abs(t.clientX-down[0])>16||Math.abs(t.clientY-down[1])>16)drag=true;down=null;}
node.classList.remove('linkBtn');setTimeout(function(){node.classList.add('linkBtn');},0);
e.preventDefault();if(drag||env.tutorialId||env.disableLink||env.isScrolled())return;
if(p.noticeId){v.announceOpen({currentTarget:{dataset:{newsid:p.noticeId}},preventDefault:function(){}});}
else{new env.PopupClass({title:'活动预告',content:'本期活动将于 '+p.openAt.slice(0,16)+' 开放。',closeBtnText:'确定'});}
},true);break;}
})(this,a,h);return this},bannerTouch:function(a){2>this.bannaerLength||(this.swipStart=this.swiping=!0,this.touchPoint=a.originalEvent.changedTouches[0].clientX)},bannerMoving:function(b){if(!(2>this.bannaerLength)&&this.swipStart&&this.swipStart){var c=a.doc.getElementById("mypageBanner").getElementsByClassName("mypageBanner");
!c[this.bannerCount]||c[this.bannerCount].classList.contains("show")||c[this.bannerCount].classList.contains("hide")||c[this.bannerCount].classList.contains("showRevers")||c[this.bannerCount].classList.contains("hideRevers")||(b=b.originalEvent.changedTouches[0].clientX-this.touchPoint,100<b?(this.swipStart=this.swiping=!1,a.removeClass(c[this.bannerCount],"show"),a.removeClass(c[this.bannerCount],"hide"),a.removeClass(c[this.bannerCount],"showing"),a.removeClass(c[this.bannerCount],"showRevers"),
a.addClass(c[this.bannerCount],"hideRevers"),a.removeClass(a.doc.getElementById("indicatorWrap").getElementsByClassName("indiIcon")[this.bannerCount],"on"),this.bannerCount--,0>this.bannerCount&&(this.bannerCount=this.bannaerLength-1),a.addClass(a.doc.getElementById("indicatorWrap").getElementsByClassName("indiIcon")[this.bannerCount],"on"),a.addClass(c[this.bannerCount],"showRevers")):-100>b&&(this.swipStart=this.swiping=!1,a.removeClass(c[this.bannerCount],"show"),a.removeClass(c[this.bannerCount],
"hide"),a.removeClass(c[this.bannerCount],"showing"),a.removeClass(c[this.bannerCount],"showRevers"),a.addClass(c[this.bannerCount],"hide"),a.removeClass(a.doc.getElementById("indicatorWrap").getElementsByClassName("indiIcon")[this.bannerCount],"on"),this.bannerCount++,this.bannerCount>=this.bannaerLength&&(this.bannerCount=0),a.addClass(a.doc.getElementById("indicatorWrap").getElementsByClassName("indiIcon")[this.bannerCount],"on"),a.addClass(c[this.bannerCount],"show")))}},bannerTouchend:function(b){2>
this.bannaerLength||(this.changeFlg&&this.swiping&&(a.removeClass(b.currentTarget,"showing"),a.addClass(b.currentTarget,"hide"),a.removeClass(a.doc.getElementById("indicatorWrap").getElementsByClassName("indiIcon")[this.bannerCount],"on"),this.bannerCount++,this.bannerCount>=this.bannaerLength&&(this.bannerCount=0),a.addClass(a.doc.getElementById("indicatorWrap").getElementsByClassName("indiIcon")[this.bannerCount],"on"),a.addClass(a.doc.getElementById("mypageBanner").getElementsByClassName("mypageBanner")[this.bannerCount],
"show")),this.swipStart=this.swiping=!1)},outerLink:function(b){b.preventDefault();a.isScrolled()||(b=b.currentTarget.dataset.outlink)&&m.browserOpen(b)},bannerAnimation:function(b){if(!(2>this.bannaerLength)){this.bannerCount||(this.bannerCount=0);var c=b.currentTarget.classList;c.contains("show")||c.contains("showRevers")?(c.contains("show")&&a.removeClass(b.currentTarget,"show"),c.contains("showRevers")&&a.removeClass(b.currentTarget,"showRevers"),a.addClass(b.currentTarget,"showing")):c.contains("showing")?
this.swiping?this.changeFlg=!0:(a.removeClass(b.currentTarget,"showing"),a.addClass(b.currentTarget,"hide"),a.removeClass(a.doc.getElementById("indicatorWrap").getElementsByClassName("indiIcon")[this.bannerCount],"on"),this.bannerCount++,this.bannerCount>=this.bannaerLength&&(this.bannerCount=0),a.addClass(a.doc.getElementById("indicatorWrap").getElementsByClassName("indiIcon")[this.bannerCount],"on"),a.addClass(a.doc.getElementById("mypageBanner").getElementsByClassName("mypageBanner")[this.bannerCount],
"show")):c.contains("hide")?a.removeClass(b.currentTarget,"hide"):c.contains("hideRevers")&&a.removeClass(b.currentTarget,"hideRevers")}},announceOpen:function(b){b.preventDefault();if(!a.isScrolled()){a.tapBlock(!0);var c=this,d=6E4*((new Date).getTime()/6E4|0);require(["js/view/system/AnnounceView","text!template/user/AnnouncePopupTemp.html","text!json/event_banner/event_banner.json?bust\x3d"+d,"text!json/announcements/announcements.json?bust\x3d"+d],function(e,d,g,h){new a.PopupClass({title:"公告",
exClass:"announcementPopup",announce:!0},d,function(){setTimeout(function(){a.tapBlock(!1)},500)},function(){c.announceView&&c.announceView.trigger("removeView")});c.announceView=new e({bannerJson:g,announcementJson:h,firstViewNews:Number(b.currentTarget.dataset.newsid)})})}},campaignBannerMake:function(){var b=g.sortBy(this.model,function(a){return a.sortKey}),c=!1,d=h.getPageJson().currentTime;g.each(b,function(b,f){if(!c){f=b.endAt.replace(/-/g,"/");var e=b.startAt.replace(/-/g,"/");b.showMypageSub&&
Date.parse(f)>Date.parse(d)&&Date.parse(e)<Date.parse(d)&&(f=a.doc.createElement("li"),f.className="campaignBanner TE se_decide linkBtn",f.innerHTML='\x3cimg src\x3d"'+b.imagePath+'_s.png"\x3e',f.dataset.href=b.bannerLink,window.__cnOfflineBannerTitles&&window.__cnOfflineBannerTitles.side(f,b),a.doc.getElementById("sideBigBtns").appendChild(f),c=!0)}})},passPortBanner:function(b){b.preventDefault();a.isScrolled()||a.globalMenuView.moneyPopup(b)},lotPop:function(b){b.preventDefault();a.isScrolled()||new a.PopupClass({title:"年末梦幻Magia签",content:'你的抽选号码是\x3cp class\x3d"c_pink" style\x3d"width:80%;font-size:30px;margin:20px auto;border:1px solid #CCC;padding:10px 0px;text-align:center"\x3e'+
a.storage.gameUser.toJSON().lotCode2019+"\x3c/p\x3e中奖者将在12/30播出的年末特别节目\x3cbr\x3e「动画开播前SP〜魔纪夜话〜」\x3cbr\x3e中公布。",closeBtnText:"确定"})},removeView:function(){this.off();this.remove()}})});