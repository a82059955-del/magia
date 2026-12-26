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

define("underscore backbone backboneCommon ajaxControl text!template/user/AnnounceTemp.html text!template/user/AnnounceTempMainte.html command".split(" "),function(k,r,b,l,t,u,p){var n,h,q;return r.View.extend({events:function(){var a={};window.isBrowser&&(a[b.cgti+" .debugBtn"]=this.debugBtn,a[b.cgti+" .debugOpenBtn"]=this.debugOpenBtn,a[b.cgti+" .debugCloseBtn"]=this.debugCloseBtn,a[b.cgti+" .debugClearBtn"]=this.debugClearBtn);a[b.cgti+" .titleList"]=this.openText;a[b.cgti+" .bannerAnnounce"]=
this.openText;a[b.cgti+" .otherNews"]=this.openText;a[b.cgti+" .bannerLinkBtn"]=this.bannerLink;a[b.cgti+" .newsClose.btn"]=this.closeText;a[b.cgti+" .announceBtn"]=this.categoryToggle;a[b.cgti+" .andMoreBtn"]=this.andMore;a[b.cgti+" .announcePassport"]=this.passPortAnnounce;a[b.cgti+" .outerLink"]=this.outerLink;a[b.cgti+" .announceTextLink"]=this.announceTextLink;a[b.cgti+" .announceOuterLink"]=this.outerLink;a[b.cgti+" .separateOuterLink"]=this.separateOuterLink;return a},initialize:function(a){this.listenTo(this,
"removeView",this.removeView);this.model=JSON.parse(a.announcementJson);this.bannerModel=JSON.parse(a.bannerJson);this.currentCategory="NEW";if("Maintenance"!==b.historyArr[b.historyArr.length-1])this.readDay=b.storage.gameUser.get("announcementViewAt")?Date.parse(b.storage.gameUser.get("announcementViewAt")):-1,this.template=k.template(t),this.currentTime=l.getPageJson().currentTime;else{this.readDay=Infinity;this.template=k.template(u);var c=new Date;this.currentTime=c.getFullYear()+"/"+(c.getMonth()+
1)+"/"+c.getDate()+" "+c.getHours()+":"+c.getMinutes()+":"+c.getSeconds()}var d=this;window.isLocal&&window.isDebug&&(this.currentTime="2017-11-20 20:00:00");this.model=k.filter(this.model,function(a){return Date.parse(a.startAt.replace(/-/g,"/"))<=Date.parse(d.currentTime)});this.model=k.sortBy(this.model,function(a){return a.startAt});this.newestList=k.sortBy(this.model,function(a){return-1*a.sortKey});this.render();b.scrollSet("scrollTextWrap","newsField");b.scrollSet("newsScrollWarp","announceTitle");
"Maintenance"!==b.historyArr[b.historyArr.length-1]&&b.scrollSet("announceBannerArea","scrollBar");a.firstViewNews&&this.openTextFirst(a.firstViewNews);a.targetEvent&&this.openTextEvent(a.targetEvent);a.targetCampaign&&this.openTextCampaign(a.targetCampaign)},render:function(){k.sortBy(this.model,function(a){return-1*a.sortKey});var a=k.sortBy(this.bannerModel,function(a){return a.sortKey}),c=[],d=b.thisPlatform?b.thisPlatform:b.ua.android?"ANDROID":b.ua.ios?"IOS":window.isDebug?"IOS":"DMM";console.log("platForm",
d);this.platForm=d;if("Maintenance"!==b.historyArr[b.historyArr.length-1]){for(var f=this.newestList.length,e=0,g=Date.parse(l.getPageJson().currentTime);e<f;){var m=this.newestList[e].startAt.replace(/-/g,"/"),p=this.newestList[e].endAt.replace(/-/g,"/");g>=Date.parse(m)&&Date.parse(m)>this.readDay&&Date.parse(p)>g&&(0>c.indexOf(this.newestList[e].category)&&(this.newestList[e].displayOs&&"ALL"===this.newestList[e].displayOs?c.push(this.newestList[e].category):this.newestList[e].displayOs&&this.newestList[e].displayOs===
d&&c.push(this.newestList[e].category)),3===c.length&&(e=f));e++}0<c.length&&(-1<c.indexOf("NEW")?this.currentCategory="NEW":-1<c.indexOf("MNT")?this.currentCategory="MNT":-1<c.indexOf("UPD")&&(this.currentCategory="UPD"))}f={};"Maintenance"!==b.location&&(e=Date.parse(l.getPageJson().currentTime),g=(new Date(e)).getDay(),f.week=g,g=b.storage.gameUser?b.storage.gameUser.toJSON():l.getPageJson().gameUser,g.passportExpiredAt?(m=Math.floor((Date.parse(g.passportExpiredAt)-e)/1E3/60/60/24),f.passport=
-1<m?!1:!0):f.passport=!0,f.passport=!1,g.startdashGachaExpiredAt?(m=Math.floor(Date.parse(g.startdashGachaExpiredAt)-e),f.startDashGacha=0<m?!0:!1):f.startDashGacha=!1,g.startdashMemoriaGachaExpiredAt?(m=Math.floor(Date.parse(g.startdashMemoriaGachaExpiredAt)-e),f.startDashGachaMemoria=0<m?!0:!1):f.startDashGachaMemoria=!1,f.startDashCampaign=!1,g.startdashCampaignExpiredAt&&(g=new Date(g.startdashCampaignExpiredAt),m=Math.floor(g.getTime()-e),0<m&&(e=k.findWhere(l.getPageJson().campaignList,{campaignType:"STARTDASH"}))))&&
(f.startDashCampaign=!0,f.startDashCampaignContent={},f.startDashCampaignContent.campaignId=e.id,f.startDashCampaignContent.endDate=g.getMonth()+1+"/"+g.getDate()+" "+g.getHours()+":"+g.getMinutes(),e=k.findWhere(this.model,{campaignId:e.id|0}))&&(f.startDashCampaignContent.campaignNewsId=e.id);if(window.__MAGIA_OFFLINE_DOCUMENT__===true&&this.readDay<Infinity)a=a.map(function(r){if(!r||r.announcementId||r.outerBannerLink||r.showAnnounce!==true)return r;var path='/magica/resource/image_web/banner/announce/banner_';var retired=r.bannerLink==='#/RegularEventTop'&&((r.bannerId===328&&r.showMypage===true&&r.showMypageSub===false&&r.showAnnounce===true&&r.imagePath===path+'0314'&&r.startAt==='2019-12-26 15:10:00'&&r.endAt==='2019-12-31 14:59:59')||(r.bannerId===376&&r.showMypage===false&&r.showMypageSub===true&&r.imagePath===path+'0351'&&r.startAt==='2020-03-04 15:00:00'&&r.endAt==='2020-03-16 14:59:59'));var summer=r.bannerId===863&&r.showMypage===true&&r.showMypageSub===false&&r.imagePath===path+'0604'&&r.startAt==='2022-07-29 15:10:00'&&r.endAt==='2022-08-29 14:59:59'&&r.bannerLink==='#/CampaignSummerMissionTop';return retired||summer?k.extend({},r,{bannerLink:''}):r;});this.$el.html(this.template({model:window.mg99.visible(this.newestList,this.currentTime,d),newFlg:c,readDay:this.readDay,banner:a,addShow:f,currentTime:this.currentTime,userAgent:d}));window.__cnOfflineBannerTitles&&window.__cnOfflineBannerTitles.announce(this.el,a,this.model);this.el.style.width="100%";this.el.style.height="100%";this.el.style.position=
"relative";b.doc.getElementById("popupArea").getElementsByClassName("popupTextArea")[0].appendChild(this.el);n=b.doc.getElementById("popupArea").getElementsByClassName("announceTitle")[0];h=b.doc.getElementById("popupArea").getElementsByClassName("newsField")[0];q=b.doc.getElementById("announceTab");b.addClass(q.getElementsByClassName(this.currentCategory)[0],"current");n.classList.add(this.currentCategory);if("Maintenance"!==b.historyArr[b.historyArr.length-1]){a=this.model.length;c=-1;for(d=Date.parse(l.getPageJson().currentTime);0<
a;)a--,f=this.model[a].startAt.replace(/-/g,"/"),e=this.model[a].endAt.replace(/-/g,"/"),d>=Date.parse(f)&&Date.parse(f)>this.readDay&&Date.parse(e)>d&&(c=this.model[a].id,a=0);-1<c&&!window.isLocal&&l.ajaxSimpleGet(b.linkList.readAnnounce,"",function(a){b.responseSetStorage(a)})}},debugBtn:function(a){a.preventDefault();if(!b.isScrolled()){a=b.doc.getElementsByClassName("announceList")[0];var c=b.doc.getElementsByClassName("announceText")[0],d=b.doc.getElementsByClassName("announceDebug")[0];a.classList.add("none");
c.classList.add("none");d.classList.remove("none")}},debugOpenBtn:function(a){a.preventDefault();if(!b.isScrolled()){a=b.doc.getElementById("taTitle").value;var c=b.doc.getElementById("taText").value,d=l.getPageJson().currentTime,d=d.split(" ")[0],d=d.replace(/\//g,"-");this.model.unshift({id:987654321,displayOs:"ALL",category:"NEW",subject:a,text:c,htmlPath:"",imgPath:"",startAt:d+" 00:00:00",endAt:d+" 23:59:59",sortKey:10,createdAt:"2017-09-22 20:07:44"});this.openTextFirst(987654321);b.doc.getElementsByClassName("announceDebug")[0].classList.add("none")}},
debugCloseBtn:function(a){a.preventDefault();b.isScrolled()||(a=b.doc.getElementsByClassName("announceList")[0],b.doc.getElementsByClassName("announceDebug")[0].classList.add("none"),a.classList.remove("none"))},debugClearBtn:function(a){a.preventDefault();b.isScrolled()||(b.doc.getElementById("taTitle").value="",b.doc.getElementById("taText").value="")},openText:function(a){a.preventDefault();if(!b.isScrolled()&&(a=k.findWhere(this.model,{id:a.currentTarget.getAttribute("data-newsId")|0}))){var c=
"";a.imgPath&&(c='\x3cdiv class\x3d"newsImage announceImg"\x3e\x3cimg src\x3d"'+resDir+a.imgPath+'"\x3e\x3c/div\x3e');window.mg99.news(h.getElementsByClassName("newsTextField")[0],c,a,b,p);if("DMM"===this.platForm&&h.getElementsByClassName("newsTextField")[0].getElementsByClassName("notDMM"))for(var c=h.getElementsByClassName("newsTextField")[0].getElementsByClassName("notDMM"),d=0;c[d];)b.addClass(c[d],"hide"),d=d+1|0;p.getBaseData(b.getNativeObj());for(var f=b.doc.getElementById("scrollTextWrap").getElementsByClassName("announceImg"),
e=0,c=0;c<f.length;c++)d=new Image,d.onload=function(){e++;e>=f.length&&b.scrollRefresh("scrollTextWrap","newsField",!0)},d.src=f[c].src;c=a.startAt.split("-");d=a.subject.replace(/(<br>|<br \/>|<br\/>)/gi,"");b.doc.getElementById("announceTitle").getElementsByClassName("announceMultiLine")[0].innerHTML=d;switch(a.category){case "NEW":a="公告";break;case "MNT":a="维护中";break;case "UPD":a="更新";break;default:a="公告"}b.doc.getElementById("categoryBanner").innerText=a;b.doc.getElementById("innerDate").innerText=
Number(c[1])+"/"+Number(c[2].split(" ")[0]);b.doc.getElementsByClassName("announceList")[0].classList.add("none");b.doc.getElementsByClassName("announceText")[0].classList.remove("none");h.classList.add("on");n.classList.add("off");a=b.doc.getElementById("popupArea").getElementsByClassName("newsCloseMini")[0];a.classList.add("on");a.addEventListener(b.cgti,this.closeText,!1);b.scrollRefresh("scrollTextWrap","newsField",!0)}},openTextFirst:function(a){if(a=k.findWhere(this.model,{id:a|0})){var c=Date.parse(l.getPageJson().currentTime),
d=a.startAt.replace(/-/g,"/"),f=a.endAt.replace(/-/g,"/");if(!(c<Date.parse(d)&&Date.parse(f)<=c)){c="";a.imgPath&&(c='\x3cdiv class\x3d"newsImage announceImg"\x3e\x3cimg src\x3d"'+resDir+a.imgPath+'"\x3e\x3c/div\x3e');window.mg99.news(h.getElementsByClassName("newsTextField")[0],c,a,b,p);if("DMM"===this.platForm&&h.getElementsByClassName("newsTextField")[0].getElementsByClassName("notDMM"))for(c=h.getElementsByClassName("newsTextField")[0].getElementsByClassName("notDMM"),d=0;c[d];)b.addClass(c[d],"hide"),
d=d+1|0;p.getBaseData(b.getNativeObj());for(var e=b.doc.getElementById("scrollTextWrap").getElementsByClassName("announceImg"),g=0,c=0;c<e.length;c++)d=new Image,d.onload=function(){g++;g>=e.length&&b.scrollRefresh("scrollTextWrap","newsField",!0)},d.src=e[c].src;c=a.startAt.split("-");d=a.subject.replace(/(<br>|<br \/>|<br\/>)/gi,"");b.doc.getElementById("announceTitle").getElementsByClassName("announceMultiLine")[0].innerHTML=d;switch(a.category){case "NEW":a="公告";break;case "MNT":a="维护中";
break;case "UPD":a="更新";break;default:a="公告"}b.doc.getElementById("categoryBanner").innerText=a;b.doc.getElementById("innerDate").innerText=Number(c[1])+"/"+Number(c[2].split(" ")[0]);b.doc.getElementsByClassName("announceList")[0].classList.add("none");b.doc.getElementsByClassName("announceText")[0].classList.remove("none");h.classList.add("on");n.classList.add("off");a=b.doc.getElementById("popupArea").getElementsByClassName("newsCloseMini")[0];a.classList.add("on");a.addEventListener(b.cgti,
this.closeText,!1);b.scrollRefresh("scrollTextWrap","newsField",!0)}}},openTextEvent:function(a){if(a=k.findWhere(this.model,{eventId:a|0})){Date.parse(l.getPageJson().currentTime);var c="";a.imgPath&&(c='\x3cdiv class\x3d"newsImage announceImg"\x3e\x3cimg src\x3d"'+resDir+a.imgPath+'"\x3e\x3c/div\x3e');window.mg99.news(h.getElementsByClassName("newsTextField")[0],c,a,b,p);if("DMM"===this.platForm&&h.getElementsByClassName("newsTextField")[0].getElementsByClassName("notDMM"))for(var c=h.getElementsByClassName("newsTextField")[0].getElementsByClassName("notDMM"),
d=0;c[d];)b.addClass(c[d],"hide"),d=d+1|0;p.getBaseData(b.getNativeObj());for(var f=b.doc.getElementById("scrollTextWrap").getElementsByClassName("announceImg"),e=0,c=0;c<f.length;c++)d=new Image,d.onload=function(){e++;e>=f.length&&b.scrollRefresh("scrollTextWrap","newsField",!0)},d.src=f[c].src;c=a.startAt.split("-");d=a.subject.replace(/(<br>|<br \/>|<br\/>)/gi,"");b.doc.getElementById("announceTitle").getElementsByClassName("announceMultiLine")[0].innerHTML=d;switch(a.category){case "NEW":a="公告";
break;case "MNT":a="维护中";break;case "UPD":a="更新";break;default:a="公告"}b.doc.getElementById("categoryBanner").innerText=a;b.doc.getElementById("innerDate").innerText=Number(c[1])+"/"+Number(c[2].split(" ")[0]);b.doc.getElementsByClassName("announceList")[0].classList.add("none");b.doc.getElementsByClassName("announceText")[0].classList.remove("none");h.classList.add("on");n.classList.add("off");c=b.doc.getElementById("popupArea").getElementsByClassName("newsCloseMini")[0];c.classList.add("on");
a=function(){b.g_popup_instance.popupView.close()};c.addEventListener(b.cgti,a,!1);c=b.doc.getElementsByClassName("newsClose")[0];c.innerText="关闭";b.addClass(c,"eventClose");b.removeClass(c,"newsClose");c.addEventListener(b.cgti,a,!1);b.scrollRefresh("scrollTextWrap","newsField",!0)}},openTextCampaign:function(a){if(a=k.findWhere(this.model,{campaignId:a|0})){var c="";a.imgPath&&(c='\x3cdiv class\x3d"newsImage announceImg"\x3e\x3cimg src\x3d"'+resDir+a.imgPath+'"\x3e\x3c/div\x3e');window.mg99.news(h.getElementsByClassName("newsTextField")[0],c,a,b,p);if("DMM"===this.platForm&&h.getElementsByClassName("newsTextField")[0].getElementsByClassName("notDMM"))for(var c=h.getElementsByClassName("newsTextField")[0].getElementsByClassName("notDMM"),d=0;c[d];)b.addClass(c[d],"hide"),d=d+1|0;p.getBaseData(b.getNativeObj());for(var f=b.doc.getElementById("scrollTextWrap").getElementsByClassName("announceImg"),e=0,c=0;c<f.length;c++)d=new Image,d.onload=function(){e++;e>=f.length&&b.scrollRefresh("scrollTextWrap","newsField",!0)},d.src=f[c].src;c=
a.startAt.split("-");d=a.subject.replace(/(<br>|<br \/>|<br\/>)/gi,"");b.doc.getElementById("announceTitle").getElementsByClassName("announceMultiLine")[0].innerHTML=d;switch(a.category){case "NEW":a="公告";break;case "MNT":a="维护中";break;case "UPD":a="更新";break;default:a="公告"}b.doc.getElementById("categoryBanner").innerText=a;b.doc.getElementById("innerDate").innerText=Number(c[1])+"/"+Number(c[2].split(" ")[0]);b.doc.getElementsByClassName("announceList")[0].classList.add("none");b.doc.getElementsByClassName("announceText")[0].classList.remove("none");
h.classList.add("on");n.classList.add("off");c=b.doc.getElementById("popupArea").getElementsByClassName("newsCloseMini")[0];c.classList.add("on");a=function(){b.g_popup_instance.popupView.close()};c.addEventListener(b.cgti,a,!1);c=b.doc.getElementsByClassName("newsClose")[0];c.innerText="关闭";b.addClass(c,"eventClose");b.removeClass(c,"newsClose");c.addEventListener(b.cgti,a,!1);b.scrollRefresh("scrollTextWrap","newsField",!0)}},closeText:function(a){a.preventDefault();b.isScrolled()||(b.doc.getElementsByClassName("announceList")[0].classList.remove("none"),
b.doc.getElementsByClassName("announceText")[0].classList.add("none"),h.classList.remove("on"),n.classList.remove("off"),h.getElementsByClassName("newsTextField")[0].innerHTML="",b.doc.getElementById("popupArea").getElementsByClassName("newsCloseMini")[0].classList.remove("on"),window.isLocal||"Maintenance"===b.historyArr[b.historyArr.length-1]||b.scrollRefresh("announceBannerArea","scrollBar"),b.scrollRefresh("newsScrollWarp","announceTitle"))},bannerLink:function(a){a.preventDefault();b.isScrolled()||
(-1<location.hash.indexOf(a.currentTarget.dataset.href)?b.g_popup_instance.popupView.close():(b.ready.show(),setTimeout(function(){location.href=a.currentTarget.dataset.href},500)))},categoryToggle:function(a){a.preventDefault();b.isScrolled()||this.currentCategory===a.currentTarget.getAttribute("data-category")||(a=a.currentTarget.getAttribute("data-category"),b.removeClass(q.getElementsByClassName(this.currentCategory)[0],"current"),n.classList.remove(this.currentCategory),b.addClass(q.getElementsByClassName(a)[0],
"current"),n.classList.add(a),this.currentCategory=a,b.scrollRefresh("newsScrollWarp","announceTitle",!0))},andMore:function(a){
 a.preventDefault()
 if(!b.isScrolled()){
   window.mg99.more(a.currentTarget,this.newestList,this.currentTime,this.platForm,this.readDay)
   b.scrollRefresh()
 }
 },passPortAnnounce:function(a){a.preventDefault();b.isScrolled()||b.globalMenuView.moneyPopup(a)},outerLink:function(a){a.preventDefault();b.isScrolled()||(a=a.currentTarget.dataset.outlink)&&p.browserOpen(a)},separateOuterLink:function(a){a.preventDefault();
b.isScrolled()||(a=b.ua.android?a.currentTarget.dataset.androidUrl:a.currentTarget.dataset.iosUrl)&&p.browserOpen(a)},announceTextLink:function(a){a.preventDefault();if(!b.isScrolled()&&"Maintenance"!==b.historyArr[b.historyArr.length-1]){var c=a.currentTarget.dataset.href;c&&(-1<location.hash.indexOf(a.currentTarget.dataset.href)?b.g_popup_instance.popupView.close():location.href=c)}},removeView:function(){this.off();this.remove()}})});