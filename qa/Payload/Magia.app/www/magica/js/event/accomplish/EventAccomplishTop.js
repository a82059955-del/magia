/* 1027 historical selection; native dependency list is unchanged. */
define("underscore backbone backboneCommon ajaxControl command text!template/event/accomplish/EventAccomplishTop.html text!css/event/accomplish/EventAccomplishTop.css js/view/quest/QuestListPartsView js/view/quest/ClearAnimationsView js/event/accomplish/CompleteAnimationsView text!css/quest/QuestCommon.css QuestUtil".split(" "), function(){
/* Keep long Chinese lines above the original art's white rim in the three affected editions. */
function fitAccomplishFourLines(box) {
 if(!box || !box.style)return;
 function fit(){
  if(!box.parentNode||!box.ownerDocument.documentElement.contains(box))return;
  if(box.getAttribute("data-cn-rim-fit")==="1"){box.style.lineHeight="";box.style.marginBottom="";box.removeAttribute("data-cn-rim-fit");}
  if(!box.textContent || !box.offsetWidth)return;
  var css=box.ownerDocument.defaultView.getComputedStyle(box), fs=parseFloat(css.fontSize), lh=parseFloat(css.lineHeight);
  if(Math.abs(fs-20)<0.1 && Math.abs(lh-26)<0.1 && box.offsetHeight>3.5*lh && box.offsetHeight<4.5*lh){
   box.style.lineHeight="1.15";box.style.marginBottom="4px";box.setAttribute("data-cn-rim-fit","1");
  }
 }
 fit();
 if(typeof requestAnimationFrame==="function")requestAnimationFrame(fit);
 var fonts=box.ownerDocument.fonts;if(fonts&&fonts.status==="loading")fonts.ready.then(fit);
}
/* Stock reads these counts from event.viewParameterMap; known 2018 page headers omit them.
 * Restore only ephemeral local count variables from a complete actual roster. Never write the event/rows. */
function retainedFront1019(page) {
 // Only admit the exact previously complete 30-section/150-battle roster; count alone is insufficient.
 var uid=page.gameUser&&page.gameUser.userId||page.user&&page.user.userId;
 if(typeof uid!=='string'||!uid||page.user&&page.user.userId!=null&&page.user.userId!==uid||
    !Array.isArray(page.userSectionList)||!Array.isArray(page.userQuestBattleList))return false;
 var sections={},quests={},sids=[],qids=[],i,r,s,q;
 for(i=0;i<page.userSectionList.length;i++){
  r=page.userSectionList[i];s=r&&r.section;
  if(!s){if(!r||r.eventId==null||r.eventId===1019)return false;continue;}
  if(s.eventId!==1019){if(r.eventId===1019||source1019.some(function(x){return Number(x.oneShotKey)===r.sectionId;}))return false;continue;}
  if(r.userId!==uid||r.eventId!=null&&r.eventId!==1019||!Number.isSafeInteger(r.sectionId)||r.sectionId!==s.sectionId||sections[r.sectionId]||s.questType!=='ACCOMPLISH'||typeof r.cleared!=='boolean')return false;
  sections[r.sectionId]=r;sids.push(r.sectionId);
 }
 for(i=0;i<page.userQuestBattleList.length;i++){
  r=page.userQuestBattleList[i];q=r&&r.questBattle;
  if(!q){if(!r||r.eventId==null||r.eventId===1019)return false;continue;}
  if(q.eventId!==1019){if(r.eventId===1019||sections[q.sectionId])return false;continue;}
  if(r.userId!==uid||r.eventId!=null&&r.eventId!==1019||!Number.isSafeInteger(r.questBattleId)||r.questBattleId<=0||r.questBattleId!==q.questBattleId||quests[r.questBattleId]||!sections[q.sectionId]||typeof r.cleared!=='boolean')return false;
  quests[r.questBattleId]=r;qids.push(r.questBattleId);
 }
 if(sids.length!==30||qids.length!==150)return false;
 if(page.userQuestBattleList.some(function(x){return x&&x.questBattle&&x.questBattle.eventId!==1019&&quests[x.questBattleId];}))return false;
 if(page.userEventAccomplish&&page.userEventAccomplish.eventId===1019&&page.userEventAccomplish.userId!==uid)return false;
 if(['userEventAccomplishCharaList','userEventAccomplishQuestBattleList'].some(function(k){var ls=page[k];
  return ls!==undefined&&(!Array.isArray(ls)||ls.some(function(x){return !x||x.eventId===1019&&(x.userId!==uid||k==='userEventAccomplishQuestBattleList'&&(!Number.isSafeInteger(x.questBattleId)||!quests[x.questBattleId]));}));}))return false;
 sids.sort(function(a,b){return a-b;});qids.sort(function(a,b){return a-b;});var open=false;
 for(i=0;i<30;i++){var id=sids[i],row=sections[id],rule=source1019[i],m=i<10?'normal':'challenge',first=(i<10?i:i-10)*5+1;
  if(!rule||rule.mode!==m||rule.first!==first||Number(rule.oneShotKey)!==id||row.section.charaId!==rule.baseCharaId||row.section.parameter!=='ACCOMPLISHTYPE='+m.toUpperCase())return false;
  var complete=true;for(var j=0;j<5;j++){
   var item=quests[qids[i*5+j]];if(item.questBattle.sectionId!==id||item.questBattle.sectionIndex!==j+1||open&&item.cleared)return false;
   if(!item.cleared){open=true;complete=false;}
  }
  if(row.cleared!==complete)return false;
 }
 return true;
}
function limitChallenge1019(page){var t=page&&page.currentTime;if(typeof t==='string'&&/^2018[/]0[34][/]\d\d \d\d:\d\d:\d\d$/.test(t)&&t>='2018/03/28 16:00:00'&&t<='2018/04/02 14:59:59'&&retainedFront1019(page))return 100;return typeof t==='string'&&/^2018[/]03[/]\d\d \d\d:\d\d:\d\d$/.test(t)&&t>='2018/03/23 17:00:00'&&t<'2018/03/28 16:00:00'?100:110;}
function infer1019Counts(event,page) {
 var ok=function(i){return Number.isSafeInteger(i)&&i>0;};
 if(!event || event.eventId!==1019 || event.eventType!=='ACCOMPLISH' ||
    ['ほわほわ少女頑張る！～待って、それ誤解です！～','无忧少女要努力！～等一下，这是误会！～'].indexOf(event.name)<0 ||
    !page || !Array.isArray(page.eventList)||page.eventList.indexOf(event)<0 || !Array.isArray(page.userSectionList) || !Array.isArray(page.userQuestBattleList) || !event.viewParameterMap)return null;
 var h=event.viewParameterMap, own=Object.prototype.hasOwnProperty;
 if((own.call(h,'NORMAL_QUEST_COUNT')&&[50,'50'].indexOf(h.NORMAL_QUEST_COUNT)<0) ||
    (own.call(h,'CHALLENGE_QUEST_COUNT')&&[limitChallenge1019(page),String(limitChallenge1019(page))].indexOf(h.CHALLENGE_QUEST_COUNT)<0))return null;
 var ss=Object.create(null),ids=Object.create(null),normal=0,challenge=0;
 for(var i=0;i<page.userSectionList.length;i++){var v=page.userSectionList[i],s=v&&v.section;if(!s||s.eventId!==1019)continue;
  if(!ok(v.sectionId)||s.sectionId!==v.sectionId||ss[v.sectionId]||s.questType!=='ACCOMPLISH'||
     (s.parameter!=='ACCOMPLISHTYPE=NORMAL'&&s.parameter!=='ACCOMPLISHTYPE=CHALLENGE'))return null;
  ss[v.sectionId]=s.parameter;}
 for(var i=0;i<page.userQuestBattleList.length;i++){var v=page.userQuestBattleList[i],q=v&&v.questBattle;if(!q||q.eventId!==1019)continue;
  if(!ok(v.questBattleId)||q.questBattleId!==v.questBattleId||ids[v.questBattleId]||!ss[q.sectionId])return null;
  ids[v.questBattleId]=true;if(ss[q.sectionId]==='ACCOMPLISHTYPE=NORMAL')normal++;else challenge++;}
 return normal===50&&challenge===limitChallenge1019(page)?{normal:normal,challenge:challenge}:null;
}
/* The host supplies its live selected section, first playable row and calculated progress. No session, battle, response, ID, or default progress is synthesized here. */
function make1019Selection(rows) {
  var byMode={normal:[],challenge:[]},has=Object.prototype.hasOwnProperty;
  rows.forEach(function(r){ byMode[r.mode].push(r); });
  function person(s){ return typeof s==='string'?s.replace(/[\s\u3000]+/g,''):null; }
  function lines(s){return typeof s==='string'?s.replace(/\r\n?|\n|＠|@|<br\s*\/?>/ig,''):null;}
  function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
  function pos(x){return typeof x==='number' && Number.isSafeInteger(x) && x>0;}
  function roster(page,ev,m,f,completed){
    // Stock counts every returned quest in numeric-id order, including cleared rows. A truncated response
    // may produce a plausible but wrong BATTLE number; two values derived from the same listing are not proof.
    var ss=Object.create(null), seen=Object.create(null), selected=[], i, a, q, sr, key;
    for(i=0;i<page.userSectionList.length;i++){
      sr=page.userSectionList[i];if(!sr||!sr.section||sr.section.eventId!==ev.eventId)continue;
      key=sr.sectionId;if(!pos(key)||key!==sr.section.sectionId||ss[key]||sr.section.questType!=='ACCOMPLISH'||
        (sr.section.parameter!=='ACCOMPLISHTYPE=NORMAL'&&sr.section.parameter!=='ACCOMPLISHTYPE=CHALLENGE'))return false;
      ss[key]=sr.section.parameter==='ACCOMPLISHTYPE=NORMAL'?'normal':'challenge';
    }
    for(i=0;i<page.userQuestBattleList.length;i++){
      a=page.userQuestBattleList[i];if(!a||!a.questBattle)continue;q=a.questBattle;if(q.eventId!==ev.eventId)continue;
      if(!pos(a.questBattleId)||q.questBattleId!==a.questBattleId||seen[a.questBattleId]||!ss[q.sectionId]||
        (a.cleared!==true&&a.cleared!==false&&a.cleared!==0&&a.cleared!==1))return false;
      seen[a.questBattleId]=true;selected.push(a);
    }
    if(selected.length!==50+limitChallenge1019(page))return false;
    // Same sorting rule as the stock menu, on actual master IDs, never on oneShot filenames.
    selected.sort(function(a,b){return a.questBattleId-b.questBattleId;});
    var count={normal:0,challenge:0}, cleared={normal:0,challenge:0}, first={normal:null,challenge:null}, challengeStarted=false;
    for(i=0;i<selected.length;i++){
      a=selected[i];key=ss[a.questBattle.sectionId];count[key]++;
      if(key==='challenge')challengeStarted=true;else if(challengeStarted)return false;
      if(a.cleared){if(first[key])return false;cleared[key]++;}else if(!first[key])first[key]=a;
    }
    return count.normal===50&&count.challenge===limitChallenge1019(page)&&first[m]===f&&cleared[m]===completed&&
      (m!=='challenge'||cleared.normal===50);
  }
  var titles=['ほわほわ少女頑張る！～待って、それ誤解です！～','无忧少女要努力！～等一下，这是误会！～'];
  return function(e,n,event,m,completed,x,y,page,debug){
    if(debug || !event || event.eventId!==1019 || event.eventType!=='ACCOMPLISH' || titles.indexOf(event.name)<0 ||
       (m!=='normal' && m!=='challenge') || x!==50 || y!==limitChallenge1019(page) || !Number.isSafeInteger(completed) || completed<0 || completed>=(m==='normal'?x:y) ||
       !page || !Array.isArray(page.eventList) || page.eventList.indexOf(event)<0 ||
       !e || !e.section || !n || !n.model || !n.model.questBattle ||
       !Array.isArray(page.userSectionList)||page.userSectionList.indexOf(e)<0||
       !Array.isArray(page.userQuestBattleList)||page.userQuestBattleList.indexOf(n.model)<0) return null;
    var hd=event.viewParameterMap;if(!hd || (has.call(hd,"NORMAL_QUEST_COUNT")&&[50,"50"].indexOf(hd.NORMAL_QUEST_COUNT)<0)||(has.call(hd,"CHALLENGE_QUEST_COUNT")&&[y,String(y)].indexOf(hd.CHALLENGE_QUEST_COUNT)<0))return null;
    var s=e.section, f=n.model,q=f.questBattle, battle=completed+1;
    if(!pos(e.sectionId)||!pos(f.questBattleId)||s.sectionId!==e.sectionId||q.sectionId!==e.sectionId||
       f.questBattleId!==q.questBattleId||q.eventId!==1019||s.eventId!==1019||s.questType!=='ACCOMPLISH'||
       s.parameter!=='ACCOMPLISHTYPE='+m.toUpperCase()||f.accomplishType!==m||f.questType!=='ACCOMPLISH'||
       (f.cleared!==false&&f.cleared!==0)||f.canPlay!==true||f.questTitle!=='战斗 '+battle) return null;
    // Full retained source ranges, not modulo, resource-key suffix, or alias fan-out.
    var hits=byMode[m].filter(function(r){return r.first<=battle&&battle<=r.last;});if(hits.length!==1)return null;
    if(e.cleared===true||e.cleared===1||!roster(page,event,m,f,completed))return null;
    var r=hits[0],label=person(s.charaName);
    // Never replace stock's native key. If another retained client returns a different key, keep its native data.
    // The original renderer skips an absent texture slot; all drawables of this exact model use 0..2.
    var verifiedSana=(r.oneShotKey==="501924" && r.verifiedDrawableModel===100401 && r.baseCharaId===1004);
    if((!r.declaredComplete && !verifiedSana) || String(e.sectionId)!==r.oneShotKey||s.charaId!==r.baseCharaId ||
       (label!==person(r.jaName)&&label!==person(r.cnName)))return null;
    if(has.call(s,'message') && (typeof s.message!=='string' || (lines(s.message)!==lines(r.ja) && lines(s.message)!==lines(r.cn))))return null;
    return {stableId:r.stableId,name:r.cnName,html:r.cn.split(/\r\n?|\n/).map(esc).join('<br>'),oneShotKey:r.oneShotKey};
  };
}
var source1019=[{"mode":"normal","first":1,"last":5,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C3#speaker1","jaName":"梢　麻友","ja":"どうしよう？どこを探せば…\n莉愛ちゃんが好きそうなところ…\nオシャレで可愛いお店…は違うかぁ","cnName":"梢麻友","cn":"怎么办？该去哪里找呢……\n莉爱会喜欢的地方……\n时髦又可爱的店……好像不对吧。","declaredComplete":true,"oneShotKey":"501901","baseCharaId":3032},{"mode":"normal","first":6,"last":10,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C4#speaker1","jaName":"竜城　明日香","ja":"ところで麻友先輩\n写真の方が行きそうなところに\n心当たりはありますか？","cnName":"龙城明日香","cn":"对了，麻友学姐，\n照片里那位可能会去的地方，\n您有什么头绪吗？","declaredComplete":true,"oneShotKey":"501902","baseCharaId":1013},{"mode":"normal","first":11,"last":15,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C5#speaker1","jaName":"水波　レナ","ja":"あの動き…\nそして、口上のため方…\n間違いなくさゆさゆのファンね！","cnName":"水波玲奈","cn":"那个动作……\n还有喊台词前蓄势的样子……\n肯定是沙优沙优的粉丝！","declaredComplete":true,"oneShotKey":"501903","baseCharaId":1009},{"mode":"normal","first":16,"last":20,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C6#speaker1","jaName":"胡桃　まなか","ja":"一体、梢先輩には阿見先輩が\nどう見えてるんでしょうか？\n女神か何かと勘違いしてるようですが","cnName":"胡桃爱香","cn":"梢学姐到底把阿见学姐\n看成什么样的人呢？\n似乎是把她错当成女神之类的了。","declaredComplete":true,"oneShotKey":"501904","baseCharaId":3009},{"mode":"normal","first":21,"last":25,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C7#speaker1","jaName":"梢　麻友","ja":"莉愛ちゃん、怖い顔して\nどうしちゃったんだろう？\n何かあったのかな…","cnName":"梢麻友","cn":"莉爱的表情好吓人，\n是怎么了呢？\n是不是发生什么事了……","declaredComplete":true,"oneShotKey":"501905","baseCharaId":3032},{"mode":"normal","first":26,"last":30,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C8#speaker1","jaName":"阿見　莉愛","ja":"まったく紛らわしい言い方して！\nともかく！絶対にあれを\n見られる前に取り戻すわよ！","cnName":"阿见莉爱","cn":"真是的，说话那么容易让人误会！\n总之！一定要在那个东西\n被人看到之前拿回来！","declaredComplete":true,"oneShotKey":"501906","baseCharaId":3010},{"mode":"normal","first":31,"last":35,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C9#speaker1","jaName":"竜城　明日香","ja":"秘伝書は見つかりませんでしたが\nまだ希望はあります！\n明日に備えねば！！","cnName":"龙城明日香","cn":"虽然还没找到秘传书，\n但仍然有希望！\n得为明天做好准备！！","declaredComplete":true,"oneShotKey":"501907","baseCharaId":1013},{"mode":"normal","first":36,"last":40,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C10#speaker1","jaName":"梢　麻友","ja":"使い魔はどうして私を狙って…？\n…考えてもわからないから\n私は私にできることをしなきゃ…！","cnName":"梢麻友","cn":"使魔为什么盯上了我……？\n……再怎么想也想不明白，\n还是得先做我能做的事……！","declaredComplete":true,"oneShotKey":"501908","baseCharaId":3032},{"mode":"normal","first":41,"last":45,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C11#speaker1","jaName":"阿見　莉愛","ja":"麻友さん本気なの？\nそれは…それはあなたにとって…","cnName":"阿见莉爱","cn":"麻友小姐，你是认真的吗？\n那个……那个对你来说……","declaredComplete":true,"oneShotKey":"501909","baseCharaId":3010},{"mode":"normal","first":46,"last":50,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C12#speaker1","jaName":"梢　麻友","ja":"いよいよ、魔女と対峙ですね…\nみんなの大切なもの\n絶対に取り戻しましょう！","cnName":"梢麻友","cn":"终于要面对魔女了呢……\n大家珍视的东西，\n一定要拿回来！","declaredComplete":true,"oneShotKey":"501910","baseCharaId":3032},{"mode":"challenge","first":1,"last":5,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E3#speaker1","jaName":"春名　このみ","ja":"お、おばさんにあげようと思って\n育てた花が、消えた！？\n一瞬、目を離しただけなのに…？","cnName":"春名木实","cn":"我、我想送给阿姨，\n才种的那些花，不见了！？\n明明只是稍微移开了一下视线……？","declaredComplete":true,"oneShotKey":"501911","baseCharaId":3030},{"mode":"challenge","first":6,"last":10,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E4#speaker1","jaName":"木崎　衣美里","ja":"なーーい！\nあーしの…あーしの…\nイチオシ勝負服が…なーい！！","cnName":"木崎衣美里","cn":"不——见——了！\n我的……我的……\n我最中意的决胜装……不见啦！！","declaredComplete":true,"oneShotKey":"501912","baseCharaId":3006},{"mode":"challenge","first":11,"last":15,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E5#speaker1","jaName":"五十鈴　れん","ja":"…た、確かに机に置いてあったのに…\nどうしよう…失くしちゃったなんて…\n梨花ちゃんに顔向け出来ない…","cnName":"五十铃怜","cn":"……明、明明就放在桌子上的……\n怎么办……竟然弄丢了……\n我没脸去见梨花了……","declaredComplete":true,"oneShotKey":"501913","baseCharaId":3025},{"mode":"challenge","first":16,"last":20,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E6#speaker1","jaName":"御園　かりん","ja":"ち、違うの！怪盗かりんは卒業したの\n私もマジカルきりん全巻セットを\n盗られた被害者なの…！","cnName":"御园花凛","cn":"不、不是的！我已经不当怪盗花凛了。\n我的《魔法希凛》全套也被偷了，\n我也是受害者呀……！","declaredComplete":true,"oneShotKey":"501914","baseCharaId":1012},{"mode":"challenge","first":21,"last":25,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E7#speaker1","jaName":"志伸　あきら","ja":"いろんな人から\n探し物の依頼をされるんだけど\n…何が起きてるの？","cnName":"志伸晶","cn":"好多人都来\n拜托我帮忙找东西，\n……究竟发生什么事了？","declaredComplete":true,"oneShotKey":"501915","baseCharaId":3008},{"mode":"challenge","first":26,"last":30,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E8#speaker1","jaName":"三栗　あやめ","ja":"うーん、逃げちゃったかな…\nねぇねぇ、ふたりとも\nあちしが捕まえてきた虫知らない？","cnName":"三栗菖蒲","cn":"嗯——，是不是逃走了呢……\n喂喂，你们两个，\n有看到我抓来的虫子吗？","declaredComplete":true,"oneShotKey":"501916","baseCharaId":3028},{"mode":"challenge","first":31,"last":35,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E9#speaker1","jaName":"秋野　かえで","ja":"ドンちゃん、八ちゃん…！\nどこ行ってたの？\nいなくなっちゃったかと思ったよぉ","cnName":"秋野枫","cn":"小冬、小八……！\n你们跑到哪里去了？\n我还以为你们不见了呢。","declaredComplete":true,"oneShotKey":"501917","baseCharaId":1011},{"mode":"challenge","first":36,"last":40,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E10#speaker1","jaName":"空穂　夏希","ja":"ゴーファイ！ウィー…——っ！？\n魔力反応！？…あ、あれ？\n投げたバトンが帰ってこない？","cnName":"空穗夏希","cn":"GO FIGHT！WI……——！？\n魔力反应！？……啊、咦？\n扔出去的指挥棒没掉回来？","declaredComplete":true,"oneShotKey":"501918","baseCharaId":3002},{"mode":"challenge","first":41,"last":45,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E11#speaker1","jaName":"江利　あいみ","ja":"うそ…うそうそうそ！？ない！\nま、また失くしたぁ！？\n隼人くんに見られたら…終わった…","cnName":"江利爱实","cn":"骗人……骗人骗人骗人！？不见了！\n又、又弄丢了！？\n要是被隼人看见……就完了……","declaredComplete":true,"oneShotKey":"501919","baseCharaId":3023},{"mode":"challenge","first":46,"last":50,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E12#speaker1","jaName":"静海　このは","ja":"ふたりのために作ったご飯がない！\nつまみ食い…なわけないか…\nって、そこ喜んでるでしょ！","cnName":"静海木叶","cn":"我为你们两个做的饭不见了！\n偷吃……应该不至于吧……\n等等，你们在高兴吧！","declaredComplete":true,"oneShotKey":"501920","baseCharaId":3026},{"mode":"challenge","first":51,"last":55,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E13#speaker1","jaName":"伊吹　れいら","ja":"みとがくれたハーバリウム…\n絶対ここに置いたのに…\nあ！こんなところにあった！","cnName":"伊吹丽良","cn":"未都送我的浮游花瓶……\n明明就放在这里的……\n啊！原来在这里！","declaredComplete":true,"oneShotKey":"501921","baseCharaId":3013},{"mode":"challenge","first":56,"last":60,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E14#speaker1","jaName":"由比　鶴乃","ja":"お店の看板がなくなってる！？\nま、まさか道場破りならぬ食堂破り！\nって、あれ？戻ってきてる…","cnName":"由比鹤乃","cn":"店里的招牌不见了！？\n难、难道不是来踢道馆，而是来踢饭馆的！\n……咦？怎么又回来了……","declaredComplete":true,"oneShotKey":"501922","baseCharaId":1003},{"mode":"challenge","first":61,"last":65,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E15#speaker1","jaName":"粟根　こころ","ja":"よかったぁ…戻ってきて…\n本当に…よかった\n家族写真ってあまり撮らないから","cnName":"粟根心","cn":"太好了……找回来了……\n真的……太好了。\n毕竟我们很少拍全家福。","declaredComplete":true,"oneShotKey":"501923","baseCharaId":3016},{"mode":"challenge","first":66,"last":70,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E16#speaker1","jaName":"二葉　さな","ja":"…いろはさん、カバン届いているか\n聞いてもらってもいいですか\n“こねこのゴロゴロ”のやつです","cnName":"二叶莎奈","cn":"……彩羽小姐，可以帮我问问，\n有没有收到我的包吗？\n是“小猫咕噜咕噜”的那个。","declaredComplete":false,"verifiedDrawableModel":100401,"oneShotKey":"501924","baseCharaId":1004},{"mode":"challenge","first":71,"last":75,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E17#speaker1","jaName":"都　ひなの","ja":"衣美里、アタシのも届いてるか\nついでに聞いてきて欲しいんだが\n…そ、その…背伸び薬の試作だよ！","cnName":"都雏乃","cn":"衣美里，能顺便帮我问问，\n有没有收到我的东西吗？\n……就、就是……增高药的试制品啦！","declaredComplete":true,"oneShotKey":"501925","baseCharaId":3003},{"mode":"challenge","first":76,"last":80,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E18#speaker1","jaName":"矢宵　かのこ","ja":"母ちゃん、ここに置いておいた\nデッサン用のきのこ…いい匂い…\nえっ！夕飯の具材にしたの！？","cnName":"矢宵鹿乃子","cn":"妈，我放在这里\n用来画素描的蘑菇……好香……\n诶！你拿去做晚饭的食材了！？","declaredComplete":true,"oneShotKey":"501926","baseCharaId":3001},{"mode":"challenge","first":81,"last":85,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E19#speaker1","jaName":"十咎　ももこ","ja":"さゆさゆ仕様のペンライトがない！？\nって焦ったけど家にあったよ\n確かに持ったと思ったんだけどな…","cnName":"十咎桃子","cn":"沙优沙优款的应援棒不见了！？\n我正着急呢，结果在家里找到了。\n可我明明记得已经带上了啊……","declaredComplete":true,"oneShotKey":"501927","baseCharaId":1010},{"mode":"challenge","first":86,"last":90,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E20#speaker1","jaName":"加賀見　まさら","ja":"なんだか、慌ただしいわね\n何かあったのかしら？","cnName":"加贺见真良","cn":"总觉得大家都忙忙乱乱的呢。\n是发生什么事了吗？","declaredComplete":true,"oneShotKey":"501928","baseCharaId":3029},{"mode":"challenge","first":91,"last":95,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E21#speaker1","jaName":"美凪　ささら","ja":"明日香が同じ学校の子と\nこそこそ何かしてたんだよね\nなんだったんだろう？","cnName":"美凪纱纱罗","cn":"明日香之前和同校的同学，\n偷偷摸摸地做着什么呢。\n到底是什么事呢？","declaredComplete":true,"oneShotKey":"501929","baseCharaId":3004},{"mode":"challenge","first":96,"last":100,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E22#speaker1","jaName":"梢　麻友","ja":"警察だけでは持ち主を特定\n出来ないものもちゃんと返せました\nふふっ、よかった","cnName":"梢麻友","cn":"有些东西，光靠警察也查不出失主，\n我们也顺利送还了。\n呵呵，太好了。","declaredComplete":true,"oneShotKey":"501930","baseCharaId":3032},{"mode":"challenge","first":101,"last":105,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E23#speaker1","jaName":"竜城　明日香","ja":"数が数だけに\n簡単ではありませんでしたが\n無事に務めを果たせました！","cnName":"龙城明日香","cn":"毕竟数量实在太多，\n虽然不怎么轻松，\n但还是顺利完成任务了！","declaredComplete":true,"oneShotKey":"501931","baseCharaId":1013},{"mode":"challenge","first":106,"last":110,"stableId":"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E24#speaker1","jaName":"阿見　莉愛","ja":"見つからないように届けるというのは\n中々骨が折れましたわ\nでもそれも美しい者の務め！","cnName":"阿见莉爱","cn":"要在不被发现的情况下送过去，\n可真是费了不少功夫。\n不过，这也是美人的职责！","declaredComplete":true,"oneShotKey":"501932","baseCharaId":3010}],resolve1019=make1019Selection(source1019);
 var args=Array.prototype.slice.call(arguments),ajax=args[3],stock=(function(g, D, b, r, f, E, F, u, G, B, H, I)
{
  var v, w = null,
    x, y, l, h, m, q, t, p = null,
    k, c, z, J = D.View.extend(
    {
      events: function()
      {
        var a = {};
        a[b.cgti + " #helpBtn"] = this.helpPopup;
        a[b.cgti + " .missionBtn"] = this.missionToggle;
        a[b.cgti + " #schedulePopBtn"] = this.rewardPopup;
        return a
      },
      initialize: function(a)
      {
        this.template = g.template(E);
        this.createDom()
      },
      render: function()
      {
        var a = r.getPageJson();
        a.questMode = m;
        a.clearCnt = p;
        a.eventId = c.eventId;
        a.shopId = c.shopId;
        this.$el.html(this.template(a));
        return this
      },
      createDom: function()
      {
        b.setGlobalView();
        b.content.append(this.render().el);
        this.createView()
      },
      createView: function()
      {
        u.prototype.parentView = this;
        u.prototype.template = g.template($("#QuestListParts").text());
        u.prototype.tagName = "div";
        var a = !1,
          d = b.doc.createDocumentFragment(),
          n = null;
        g.each(t, function(e, c)
        {
          e.missionRewardCode = b.itemSet(e.questBattle.missionRewardCode);
          e.chestColor = e.missionRewardCode.chestColor;
          c = new u(
          {
            model: e
          });
          a ? (e.canPlay = !1, b.accomplishDebug && (e.canPlay = !0, b.addClass(c.el, "canPlay"))) : (e.canPlay = !0, b.addClass(c.el, "canPlay"), n = c, a = !0);
          e.questBattle.bossFlag && b.addClass(c.el, "typeBoss");
          c.el.dataset.scrollHash = e.questBattleId;
          d.appendChild(c.render().el)
        });
        b.doc.querySelector("#scrollOuter .scrollInner").appendChild(d);
        b.doc.querySelector("#scrollOuter .quest") ? (b.scrollSet("scrollOuter", "scrollInner"), b.scrollMemory && (b.forceScrollPreset("scrollOuter", "scrollInner", b.scrollMemory, !0), b.scrollMemory = null)) : b.addClass(b.doc.querySelector("#scrollOuter .allClear"), "show");
        var e = p / ("normal" == m ? x : y) * 100;
        b.doc.querySelector("#gauge").style.height = e + "%";
        /* 1019: use only the stock selected row and preserve its actual native key. */
        if(c && c.eventId===1019 && (!n || !n.model || !n.model.questBattle)){
          w=null; f.endL2d(); b.doc.querySelector("#charaName").innerText=""; b.doc.querySelector("#charaSerif").innerHTML=""; b.ready.hide(); return;
        }
        e = 0 < q.length ? g.find(q, function(a)
        {
          return a.sectionId == n.model.questBattle.sectionId
        }) : h[h.length - 1];
        if(c && c.eventId===1019){
          var selected1019=resolve1019(e,n,c,m,p,x,y,k,b.accomplishDebug);
          if(selected1019){
            b.doc.querySelector("#charaName").innerText=selected1019.name;
            b.doc.querySelector("#charaSerif").innerHTML=selected1019.html;
            w=e.sectionId; b.ready.hide(); return;
          }
          // Missing/blank raw source: do not call an actor without a line. Other valid data falls through to stock.
          if(!e || !e.section || typeof e.section.message!=="string" || !e.section.message.trim()){
            w=null; f.endL2d(); b.doc.querySelector("#charaName").innerText=""; b.doc.querySelector("#charaSerif").innerHTML=""; b.ready.hide(); return;
          }
        }
        e.section.message = e.section.message.replace(/＠/g, "<br>");
        b.doc.querySelector("#charaName").innerText = e.section.charaName;
        b.doc.querySelector("#charaSerif").innerHTML = e.section.message;
        w = e.sectionId;
        b.ready.hide()
      },
      missionToggle: function(a)
      {
        a.preventDefault();
        if (!b.isScrolled())
        {
          a = b.doc.querySelector("#scrollOuter .scrollInner");
          var d = b.doc.querySelector("#scrollOuter .scrollInner").className; - 1 !== d.indexOf("first") ? a.className = "second scrollInner" : -1 !== d.indexOf("second") && (a.className = "first scrollInner")
        }
      },
      helpPopup: function(a)
      {
        a.preventDefault();
        b.isScrolled() || b.eventFirstNavi(v, c.eventId, "accomplish", function() {}, !0)
      },
      rewardPopup: function(a)
      {
        a.preventDefault();
        if (!b.isScrolled())
        {
          var d = function()
          {
            setTimeout(function()
            {
              b.scrollSet("popScrollOuter", "popScrollInner");
              b.scrollRefresh(null, null, !0)
            }, 500)
          };
          a = new Image;
          a.src = "/magica/resource/image_web/event/accomplish/" + c.eventId + "/reward_list.png";
          a.onload = function()
          {
            new b.PopupClass(
            {
              popupType: "typeB",
              exClass: "rewardPopup"
            }, $("#ScheduleTemp").text(), d)
          }
        }
      },
      modelSend: function(a)
      {
        var d = a.currentTarget.parentNode.querySelector(".params .sectionId").dataset.sectionid,
          c = a.currentTarget.parentNode.querySelector(".params .questBattleId").dataset.questbattleid;
        a = g.find(q, function(a)
        {
          return a.sectionId == Number(d)
        });
        a.questBattle = g.find(t, function(a)
        {
          return a.questBattleId == Number(c)
        });
        console.log(a.questBattle);
        a.nextPage = "#/EventAccomplishEnemyDetail";
        b.EventAccomplishEnemyDetail = k.questBattlePreviewJsonMap[c];
        return a
      }
    }),
    A = function()
    {
      b.setStyle(F + H);
      k = r.getPageJson();
      z = new J;
      var a = b.storage.userItemList.findWhere(
        {
          itemId: "EVENT_ACCOMPLISH_" + c.eventId + "_EXCHANGE_1"
        }),
        a = a ? a.toJSON().quantity : 0;
      b.doc.querySelector("#itemNum").textContent = a;
      if (b.clearSectionModel && b.clearSectionModel.section.clearReward)
      {
        var d = b.clearSectionModel.section,
          a = I.clearRewardChestColor(d.clearReward),
          n = function()
          {
            C();
            f.getBaseData(b.getNativeObj())
          };
        G.section(d.clearRewardCode, d, a, function()
        {
          console.log("通关小节", m, d);
          console.log("剧情最后", l[l.length - 1]);
          console.log("挑战最后", h[h.length - 1]);
          d.sectionId == l[l.length - 1].sectionId ? B.start("story", n) : d.sectionId == h[h.length - 1].sectionId ? B.start("challenge", n) : n()
        });
        f.getBaseData(b.getNativeObj());
        b.clearSectionModel = null
      }
      else C(), f.getBaseData(b.getNativeObj())
    },
    K = function()
    {
      l = g.filter(k.userSectionList, function(a)
      {
        return "ACCOMPLISHTYPE=NORMAL" == a.section.parameter
      });
      h = g.filter(k.userSectionList, function(a)
      {
        return "ACCOMPLISHTYPE=CHALLENGE" == a.section.parameter
      });
      l.sort(function(a, b)
      {
        return a.sectionId < b.sectionId ? -1 : a.sectionId > b.sectionId ? 1 : 0
      });
      h.sort(function(a, b)
      {
        return a.sectionId < b.sectionId ? -1 : a.sectionId > b.sectionId ? 1 : 0
      });
      console.log("normalSectionList:", l);
      console.log("challengeSectionList:", h)
    },
    L = function()
    {
      m = 0 < g.filter(l, function(a)
      {
        return 0 == a.cleared
      }).length ? "normal" : "challenge";
      b.accomplishDebug && (m = b.accomplishDebug);
      b.eventAccomplishQuestMode = m;
      console.log("questMode:", m)
    },
    M = function()
    {
      var a = k.userQuestBattleList;
      a.sort(function(a, b)
      {
        return a.questBattleId < b.questBattleId ? -1 : a.questBattleId > b.questBattleId ? 1 : 0
      });
      var d = 0,
        n = 0;
      t = g.filter(a, function(a)
      {
        var e = a.questBattle.eventId == c.eventId,
          f = !1;
        if (e && (d++, (!a.cleared || b.accomplishDebug) && n < (b.accomplishDebug ? 999 : 10)))
        {
          n++;
          var h = g.find(q, function(b)
          {
            return a.questBattle.sectionId == b.sectionId
          });
          if (h)
          {
            var k = h.section.parameter.split("=")[1].toLowerCase(),
              f = k == m ? !0 : !1,
              l = "normal" == k ? d : d - x;
            a.questTitle = "战斗 " + l;
            a.accomplishType = k;
            null == p && (p = l - 1);
            a.questType = h.section.questType
          }
        }
        return e && f && 11 > n || b.accomplishDebug && e && f
      });
      null == p && (p = y);
      console.log("pickUpViewQuestBattleList", t)
    },
    N = function()
    {
      var a = [],
        c = 0;
      g.each("normal" == m ? l : h, function(d)
      {
        if (!d.cleared || b.accomplishDebug) a.push(d),
          c++
      });
      console.log("pickUpViewSectionList:", a);
      q = a
    },
    O = function(a, c)
    {
      var d = b.storage.userQuestAdventureList.toJSON(),
        e = !1,
        e = !0;
      g.each(d, function(b)
      {
        a === b.adventureId && (e = !1)
      });
      e ? ($(b.ready.target).off(), $(b.ready.target).on("webkitAnimationEnd", function()
      {
        f.changeBg("web_black.jpg");
        $(b.ready.target).off();
        $(b.ready.target).on("webkitAnimationEnd", function(a)
        {
          "readyFadeOut" == a.originalEvent.animationName && (b.ready.target.className = "")
        });
        r.ajaxPost(b.linkList.userQuestAdventureRegist,
        {
          adventureId: String(a)
        }, c)
      }), b.ready.target.classList.contains("preNativeFadeIn") ? $(b.ready.target).trigger("webkitAnimationEnd") : b.addClass(b.ready.target, "preNativeFadeIn")) : c()
    },
    C = function()
    {
      if (w)
      {
        f.endL2d();
        var a = {};
        a.key = String(w);
        a.type = 1;
        a.id = "0";
        a.x = 246;
        a.y = 1024 === b.displayWidth ? Math.floor(b.doc.getElementsByTagName("body")[0].offsetHeight / 2) : Math.ceil(b.shortSize / 2);
        f.startL2d(a)
      }
    };
  return {
    needModelIdObj: [
    {
      id: "user"
    },
    {
      id: "gameUser"
    },
    {
      id: "pieceList"
    },
    {
      id: "itemList"
    },
    {
      id: "giftList"
    },
    {
      id: "userItemList"
    },
    {
      id: "userGiftList"
    },
    {
      id: "userStatusList"
    },
    {
      id: "userCharaList"
    },
    {
      id: "userCardList"
    },
    {
      id: "userDeckList"
    },
    {
      id: "userDoppelList"
    },
    {
      id: "userLive2dList"
    },
    {
      id: "userFollowList"
    },
    {
      id: "userChapterList"
    },
    {
      id: "userSectionList"
    },
    {
      id: "userQuestBattleList"
    },
    {
      id: "userQuestAdventureList"
    },
    {
      id: "userPatrolList"
    }],
    fetch: function()
    {
      r.pageModelGet(this.needModelIdObj)
    },
    init: function()
    {
      console.log(c);
      b.EventAccomplishEnemyDetail = null;
      v = ["navi_01", "navi_02", "navi_03"];
      x = parseInt(c.viewParameterMap.NORMAL_QUEST_COUNT);
      y = parseInt(c.viewParameterMap.CHALLENGE_QUEST_COUNT);
      if(c.eventId===1019 && (!Number.isInteger(x)||!Number.isInteger(y))){var count1019=infer1019Counts(c,k);if(count1019){x=count1019.normal;y=count1019.challenge;}}
      b.userEventAccomplishQuestBattleList = k.userEventAccomplishQuestBattleList;
      b.userEventAccomplish = k.userEventAccomplish;
      b.userEventAccomplishCharaArr = {};
      g.each(k.userEventAccomplishCharaList, function(a)
      {
        b.userEventAccomplishCharaArr[a.charaId] = a
      });
      K();
      L();
      N();
      M();
      var a = c && c.startStoryId ? c.startStoryId : null,
        d = function(d)
        {
          d ? (b.responseSetStorage(d), $("#commandDiv").on("nativeCallback", function(a, d)
          {
            $("#commandDiv").off();
            f.setWebView(!0);
            b.tapBlock(!1);
            b.androidKeyStop = !1;
            f.changeBg(c.viewParameterMap.BG_IMG + ".ExportJson");
            f.startBgm(c.viewParameterMap.BGM);
            b.ready.target.className = "nativeFadeOut";
            b.eventFirstNavi(v, c.eventId, "accomplish", function()
            {
              A()
            })
          }), setTimeout(function()
          {
            f.setWebView(!1);
            f.startStory(a,
            {
              canAuto: !1,
              canOpenLog: !1
            })
          }, 500)) : (f.changeBg(c.viewParameterMap.BG_IMG + ".ExportJson"), f.startBgm(c.viewParameterMap.BGM), A())
        };
      a && !window.isLocal ? O(a, d) : A()
    },
    startCommand: function()
    {
      k = r.getPageJson();
      c = g.findWhere(k.eventList,
      {
        eventType: "ACCOMPLISH"
      })
    },
    removeCommand: function()
    {
      f.endL2d()
    },
    remove: function(a)
    {
      z && (z.trigger("removeView"), z.remove());
      v = [];
      y = x = w = p = t = q = m = h = l = c = k = null;
      a()
    }
  }
}).apply(null,args), scoped=null, active=stock;
 function historical(){ if(scoped)return scoped;
  var a=args.slice(); a[5]="<style>.normal #questWrapTitle:before{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/title_story.png) left top no-repeat}.normal .quest{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_quest_n.png) left top no-repeat}.challenge #questWrapTitle:before{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/title_challenge.png) left top no-repeat}.challenge .quest{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_quest_c.png) left top no-repeat}.challenge .quest.typeBoss,.normal .quest.typeBoss{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_quest_boss.png) left top no-repeat}.challenge .quest.typeBoss:before,.normal .quest.typeBoss:before{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/icon_boss.png) left top no-repeat}.normal .gauge .cnt{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_current_num_n.png) left top no-repeat}.challenge .gauge .cnt{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_current_num_c.png) left top no-repeat}.normal .cnt .cnt0{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_0.png) left top no-repeat}.normal .cnt .cnt1{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_1.png) left top no-repeat}.normal .cnt .cnt2{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_2.png) left top no-repeat}.normal .cnt .cnt3{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_3.png) left top no-repeat}.normal .cnt .cnt4{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_4.png) left top no-repeat}.normal .cnt .cnt5{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_5.png) left top no-repeat}.normal .cnt .cnt6{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_6.png) left top no-repeat}.normal .cnt .cnt7{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_7.png) left top no-repeat}.normal .cnt .cnt8{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_8.png) left top no-repeat}.normal .cnt .cnt9{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_9.png) left top no-repeat}.challenge .cnt .cnt0{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_0.png) left top no-repeat}.challenge .cnt .cnt1{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_1.png) left top no-repeat}.challenge .cnt .cnt2{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_2.png) left top no-repeat}.challenge .cnt .cnt3{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_3.png) left top no-repeat}.challenge .cnt .cnt4{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_4.png) left top no-repeat}.challenge .cnt .cnt5{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_5.png) left top no-repeat}.challenge .cnt .cnt6{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_6.png) left top no-repeat}.challenge .cnt .cnt7{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_7.png) left top no-repeat}.challenge .cnt .cnt8{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_8.png) left top no-repeat}.challenge .cnt .cnt9{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_9.png) left top no-repeat}.normal .gauge{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_n_t.png) left top no-repeat,url(/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_n_b.png) left bottom no-repeat,url(/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_n_c.png) left top repeat-y}.challenge .gauge{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_c_t.png) left top no-repeat,url(/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_c_b.png) left bottom no-repeat,url(/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_c_c.png) left top repeat-y}#gaugeWrap:before{background:url(/magica/resource/image_web/event/accomplish/<%= eventId %>/icon_complete.png) left top no-repeat}</style> <div id=\"EventAccomplishTop\"><p id=\"accomplishReadOnlyNotice\" style=\"position:absolute;left:20px;right:20px;top:10px;z-index:10;color:white;background:#403747\"><%= offlineAccomplishSelection.message %></p> <div id=\"eventLogo\"> <img src=\"/magica/resource/image_web/event/accomplish/<%= eventId %>/logo.png\" alt=\"\"> </div> <div id=\"recoveryLinkBtn\" class=\"ts_pink TE se_decide offlineAccomplishDisabledLink\" data-unavailable-href=\"#/EventAccomplishRecovery\"></div> <div id=\"helpBtn\" class=\"se_decide TE sb_gold_02\" data-eventid=\"<%= eventId %>\">游玩方法</div> <div id=\"archiveBtn\" class=\"se_decide TE sb_gold_02 offlineAccomplishDisabledLink\" data-unavailable-href=\"#/StoryCollection/<%= eventId %>\">档案</div> <div id=\"eventShopWrap\"> <div class=\"itemNumWrap\"> <img class=\"shopItemImg\" src=\"/magica/resource/image_web/item/event/event_accomplish_<%= eventId %>_exchange_1.png\"> <p class=\"numWrap c_gold\">×<span id=\"itemNum\" class=\"num c_gold\">-</span></p> </div> <div class=\"shopLinkBtn se_decide TE offlineAccomplishDisabledLink\" data-unavailable-href=\"#/ShopTop/<%= shopId %>\"></div> </div> <div id=\"schedulePopBtn\" class=\"TE se_decide\"> </div> <div class=\"charaSerif\"> <span id=\"charaName\" class=\"charaName\"></span> <p id=\"charaSerif\" class=\"serifFont\"></p> </div> <div id=\"gaugeWrap\" class=\"<%= questMode%>\"> <div class=\"gaugeInner\"> <div id=\"gauge\" class=\"gauge\"> <div class=\"cnt\"> <% _.forEach(String(clearCnt).split(''),function(txt){ %> <span class=\"cnt<%= txt %>\"></span> <% }) %> </div> </div> </div> </div> <span class=\"btn sb_gold_01 se_tabs missionBtn TE\"><span class=\"b_screen\"></span>任务</span> <div id=\"questWrap\" class=\"commonFrame2 <%= questMode%>\"> <h2 id=\"questWrapTitle\" class=\"\"></h2> <div id=\"scrollOuter\"> <div class=\"scrollInner first\"> <div class=\"allClear\"></div> </div> </div> </div> </div> <script type=\"text/template\" id=\"ScheduleTemp\"> <div class=\"popupInner\">\n\t\t<span class=\"closeDefault popupCloseBtn se_cancel TE\"></span>\n\t\t<p id=\"popupInfoDetailTitle\" class=\"popupTitle common_title\">段落通关报酬一览</p>\n\t\t<p class='text'>击败每通关5个副本后出现的首领可获得特殊报酬。</p>\n\t\t<p class='c_gold text2'>挑战副本会在剧情副本全部通关后解放。</p>\n\t\t<img src='/magica/resource/image_web/event/accomplish/<%= eventId %>/reward_header.png' />\n\t\t<div id='popScrollOuter'>\n\t\t\t<div class='popScrollInner'>\n\t\t\t\t<img src='/magica/resource/image_web/event/accomplish/<%= eventId %>/reward_list.png' />\n\t\t\t</div>\n\t\t</div>\n\t</div> </script> <script type=\"text/template\" id=\"QuestListParts\"> <%=\"<% var mission1 = (model.missionStatus1 === 'CLEARED') ? 'cleared' : null %\\>\"%> <%=\"<% var mission2 = (model.missionStatus2 === 'CLEARED') ? 'cleared' : null %\\>\"%> <%=\"<% var mission3 = (model.missionStatus3 === 'CLEARED') ? 'cleared' : null %\\>\"%> <%=\"<% var questState = (model.cleared) ? 'clear' : 'new' %\\>\"%> <%=\"<%     questState = (mission1 && mission2 && mission3) ? 'comp' : questState %\\>\"%> <%=\"<% var questConsumeType = model.questBattle.consumeType %\\>\"%> <p class=\"pointFrame apFrame\">\n\t\t消耗AP<span><%=\"<%= model.questBattle.ap %\\>\"%></span>\n\t</p>\n\n\t<p class=\"pointFrame difficultyFrame\">\n\t\t难度 <span><%=\"<%= model.questBattle.difficulty %\\>\"%></span>\n\t</p>\n\n\t<span class='questState <%=\"<%= questState %\\>\"%>'></span>\n\t<div class=\"firstView\">\n\t\t<span class=\"questTitle c_white\"><%=\"<%= model.questTitle %\\>\"%></span>\n\t\t<ul class=\"mission\">\n\t\t\t<li class='<%=\"<%= mission1 %\\>\"%>'></li>\n\t\t\t<li class='<%=\"<%= mission2 %\\>\"%>'></li>\n\t\t\t<li class='<%=\"<%= mission3 %\\>\"%>'></li>\n\t\t</ul>\n\t</div>\n\n\t<ul class=\"secondView\">\n\t\t<li class='<%=\"<%= mission1 %\\>\"%>'><%=\"<%= model.questBattle.missionMaster1.description %\\>\"%></li>\n\t\t<li class='<%=\"<%= mission2 %\\>\"%>'><%=\"<%= model.questBattle.missionMaster2.description %\\>\"%></li>\n\t\t<li class='<%=\"<%= mission3 %\\>\"%>'><%=\"<%= model.questBattle.missionMaster3.description %\\>\"%></li>\n\t</ul>\n\n\t<span class=\"treasure\"> <%=\"<% if(questState === 'comp') { %\\>\"%> <%=\"<% var itemCode = model.missionRewardCode.itemCode.toLowerCase(); %\\>\"%> <div class=\"title clear\"></div> <%=\"<% if(itemCode.indexOf('gift') !== -1) { %\\>\"%> <img data-nativeimgkey='gift_<%=\"<%= itemCode %\\>\"%>' data-src='resource/image_native/gift/item_gift_<%=\"<%= itemCode %\\>\"%>.png' class=\"giftImg\"> <%=\"<% } else if(itemCode.indexOf('event') !== -1) { %\\>\"%> <img class=\"itemImg\" src='/magica/resource/image_web/item/event/<%=\"<%= itemCode %\\>\"%>.png' alt=''> <%=\"<% } else { %\\>\"%> <img class=\"itemImg\" src='/magica/resource/image_web/item/main/<%=\"<%= itemCode %\\>\"%>.png' alt=''> <%=\"<% } %\\>\"%> <%=\"<% } else { %\\>\"%> <div class=\"title\"></div>\n\t\t\t<img class=\"treasureImg\" src='/magica/resource/image_web/common/treasure/<%=\"<%= model.chestColor.toLowerCase() %\\>\"%>.png' alt=''> <%=\"<% } %\\>\"%> </span>\n\n\t<span class=\"touchObj\"></span>\n\n\t<span class=\"params\">\n\t\t<span class=\"sectionId\" data-sectionid='<%=\"<%= model.questBattle.sectionId %\\>\"%>'></span>\n\t\t<span class=\"questType\" data-questtype='<%=\"<%= model.questType %\\>\"%>'></span>\n\t\t<span class=\"questBattleId\" data-questbattleid='<%=\"<%= model.questBattleId %\\>\"%>'></span>\n\t</span> </script> ";a[6]=".rewardPopup .popupInner .text{font-size:21px;line-height:21px;margin:18px 0 0}.rewardPopup .popupInner .text2{font-size:14px;line-height:14px;margin:10px 0 14px}.rewardPopup #popScrollOuter{width:883px;height:344px;overflow:hidden;margin-left:40px}.rewardPopup #popScrollOuter .popScrollInner{width:100%;height:auto;min-height:100%;padding-bottom:10px;padding-top:4px}.rewardPopup #popScrollOuter .popScrollInner img{display:block}#EventAccomplishTop{width:1024px;height:100%;position:relative}#EventAccomplishTop .touch{-webkit-transform:scale(.95) translateZ(0)!important}#EventAccomplishTop #schedulePopBtn{width:116px;height:40px;position:absolute;bottom:138px;left:16px;z-index:1000;background:url(/magica/resource/image_web/event/accomplish/common/btn_reward.png) left top no-repeat}#EventAccomplishTop #eventLogo{position:absolute;top:52px;left:0}#EventAccomplishTop #eventLogo img{display:block}#EventAccomplishTop #helpBtn{width:100px;position:absolute;top:13px;right:276px;z-index:10000}#EventAccomplishTop #archiveBtn{width:120px;position:absolute;top:13px;right:144px;z-index:10000}#EventAccomplishTop #eventShopWrap{position:absolute;bottom:192px;left:16px;z-index:10}#EventAccomplishTop #eventShopWrap .itemNumWrap{width:86px;height:116px;margin:0 0 0 15px;background:url(/magica/resource/image_web/event/accomplish/common/event_item_bg_w.png) left top no-repeat;position:relative}#EventAccomplishTop #eventShopWrap .shopItemImg{width:64px;height:64px;position:absolute;top:11px;left:11px}#EventAccomplishTop #eventShopWrap .numWrap{width:100%;position:absolute;bottom:13px;left:0;line-height:28px;text-align:center}#EventAccomplishTop #eventShopWrap .shopLinkBtn{width:116px;height:40px;margin-top:-1px;background:url(/magica/resource/image_web/page/quest/week/btn_shop.png) left top no-repeat;position:relative}#EventAccomplishTop .charaSerif{width:448px;height:160px;padding:45px 40px 0 50px;background:url(/magica/resource/image_web/page/quest/questBattle/bg_serif.png) left top no-repeat;display:-webkit-flex;display:flex;position:absolute;bottom:7px;left:-3px;font-size:22px;line-height:1.3;-webkit-border-radius:10px;-webkit-flex-wrap:wrap;flex-wrap:wrap;-webkit-align-items:center;align-items:center}#EventAccomplishTop .charaSerif .charaName{width:208px;height:20px;position:absolute;top:29px;left:190px;color:#fff;font-size:14px;line-height:20px;text-align:left}#EventAccomplishTop .charaSerif .serifFont{width:358px;display:block;color:#5a5a5a;font-size:20px;line-height:1.3;white-space:normal;word-wrap:break-word;text-shadow:0 0 0}#EventAccomplishTop #recoveryLinkBtn{width:102px;height:106px;padding-top:45px;background:url(/magica/resource/image_web/event/accomplish/common/btn_cure.png) left top no-repeat;position:absolute;bottom:140px;left:335px;font-size:16px;line-height:1.2;text-align:center;z-index:10}#EventAccomplishTop #gaugeWrap{width:22px;height:410px;background:url(/magica/resource/image_web/event/accomplish/common/bg_progress_gauge_a.png) left top no-repeat;position:absolute;bottom:18px;left:464px;z-index:100;-webkit-transform:translateZ(0);transform:translateZ(0)}#EventAccomplishTop #gaugeWrap:before{width:72px;height:58px;display:block;content:\"\";position:absolute;top:-47px;left:-webkit-calc(50% - 36px)}#EventAccomplishTop #gaugeWrap .gaugeInner{width:12px;height:388px;position:absolute;bottom:11px;left:5px;-webkit-transform:translateZ(0);transform:translateZ(0)}#EventAccomplishTop #gaugeWrap .gaugeInner .gauge{width:12px;height:0%;position:absolute;bottom:0;left:0}#EventAccomplishTop #gaugeWrap .gaugeInner .gauge .cnt{padding-left:12px;width:56px;height:46px;position:absolute;top:-23px;left:5px;-webkit-transform:translateZ(0);transform:translateZ(0);display:-webkit-flex;display:flex;-webkit-justify-content:center;justify-content:center;-webkit-align-items:center;align-items:center}#EventAccomplishTop #gaugeWrap .gaugeInner .gauge .cnt span{width:18px;height:22px;display:block;margin-left:-2px;-webkit-transform:translateZ(0);transform:translateZ(0)}#EventAccomplishTop #gaugeWrap .gaugeInner .gauge .cnt span.cnt1{width:14px}#EventAccomplishTop .missionBtn{width:122px;position:absolute;top:87px;right:22px;z-index:1000}#EventAccomplishTop #questWrap{width:510px;height:-webkit-calc(100% - 65px);padding:46px 10px 0 26px;position:absolute;top:80px;right:8px}#EventAccomplishTop #questWrap #questWrapTitle{width:506px;height:44px;padding:0 20px;background:linear-gradient(45deg,transparent 0,#fff 0),linear-gradient(135deg,transparent 0,#fff 0),linear-gradient(225deg,transparent 9px,#fff 10px),linear-gradient(495deg,transparent 9px,#fff 10px)!important;background-repeat:no-repeat!important;background-position:bottom left,bottom right,top right,top left!important;background-size:52% 52%!important;position:absolute;top:2px;left:2px;font-size:19px;line-height:44px;z-index:1}#EventAccomplishTop #questWrap #questWrapTitle:before{width:354px;height:70px;content:\"\";position:absolute;top:-27px;left:-38px}#EventAccomplishTop #scrollOuter{width:100%;height:-webkit-calc(100% - 15px);overflow:hidden}#EventAccomplishTop #scrollOuter .scrollInner{width:100%;height:auto;min-height:100%;padding-top:14px;padding-bottom:100px}#EventAccomplishTop #scrollOuter .allClear{width:426px;height:236px;background:url(/magica/resource/image_web/event/accomplish/common/quest_complete.png) left top no-repeat;position:absolute;top:-webkit-calc(50% - 118px);left:-webkit-calc(50% - 213px);display:none}#EventAccomplishTop #scrollOuter .allClear.show{display:block}#EventAccomplishTop .firstView,#EventAccomplishTop .secondView{display:none}#EventAccomplishTop .first .firstView{display:block}#EventAccomplishTop .second .secondView{display:block}#EventAccomplishTop .secondView{padding:15px 0 0 50px}#EventAccomplishTop .secondView li{padding-left:25px;position:relative;color:#fff;font-size:13px;line-height:20px}#EventAccomplishTop .secondView li:before{width:20px;height:20px;background:url(/magica/resource/image_web/page/quest/questBattle/mission_star_s_off.png) left top no-repeat;background-size:20px 20px;display:block;position:absolute;top:-1px;left:0;content:\"\"}#EventAccomplishTop .secondView li.cleared:before{background:url(/magica/resource/image_web/page/quest/questBattle/mission_star_s_on.png) left top no-repeat;background-size:20px 20px}#EventAccomplishTop .normal .quest .questTitle,#EventAccomplishTop .normal .quest .secondView{text-shadow:-1px -1px 2px #006a8d,1px -1px 2px #006a8d,-1px 1px 2px #006a8d,1px 1px 2px #006a8d,-1px -1px 2px #006a8d,1px -1px 2px #006a8d,-1px 1px 2px #006a8d,1px 1px 2px #006a8d}#EventAccomplishTop .challenge .quest .questTitle,#EventAccomplishTop .challenge .quest .secondView{text-shadow:-1px -1px 2px #008048,1px -1px 2px #008048,-1px 1px 2px #008048,1px 1px 2px #008048,-1px -1px 2px #008048,1px -1px 2px #008048,-1px 1px 2px #008048,1px 1px 2px #008048}#EventAccomplishTop .challenge .quest.typeBoss .questTitle,#EventAccomplishTop .challenge .quest.typeBoss .secondView,#EventAccomplishTop .normal .quest.typeBoss .questTitle,#EventAccomplishTop .normal .quest.typeBoss .secondView{text-shadow:-1px -1px 2px #b53c47,1px -1px 2px #b53c47,-1px 1px 2px #b53c47,1px 1px 2px #b53c47,-1px -1px 2px #b53c47,1px -1px 2px #b53c47,-1px 1px 2px #b53c47,1px 1px 2px #b53c47}#EventAccomplishTop .quest{width:408px;height:88px;margin:0 0 30px 0;position:relative;-webkit-transform:translateZ(0);transform:translateZ(0);-webkit-filter:saturate(35%) brightness(60%);filter:saturate(35%) brightness(60%)}#EventAccomplishTop .quest.typeBoss:before{width:94px;height:34px;content:\"\";position:absolute;top:-14px;left:18px;z-index:1000;display:block}#EventAccomplishTop .quest.canPlay{-webkit-filter:none;filter:none;pointer-events:auto}#EventAccomplishTop .quest .pointFrame{width:118px;font-size:15px;line-height:24px;position:relative;z-index:100}#EventAccomplishTop .quest .pointFrame.apFrame,#EventAccomplishTop .quest .pointFrame.apItemFrame,#EventAccomplishTop .quest .pointFrame.difficultyFrame{position:absolute;bottom:-12px}#EventAccomplishTop .quest .pointFrame.apFrame,#EventAccomplishTop .quest .pointFrame.apItemFrame{right:54px}#EventAccomplishTop .quest .pointFrame.apItemFrame{padding-left:30px}#EventAccomplishTop .quest .pointFrame.difficultyFrame{right:172px}#EventAccomplishTop .quest .pointFrame span{width:30px;display:inline-block;text-align:right}#EventAccomplishTop .quest .pointFrame .apItemImg{width:30px;height:30px;position:absolute;top:-3px;left:4px}#EventAccomplishTop .quest .questState{position:absolute;top:-8px;left:26px}#EventAccomplishTop .quest .questTitle{margin:29px 0 0 65px;display:inline-block;font-size:20px;position:relative;z-index:100}#EventAccomplishTop .quest .mission{display:-webkit-flex;display:flex;position:absolute;right:65px;bottom:25px;z-index:100}#EventAccomplishTop .quest .mission li{width:38px;height:38px;margin:0 0 0 -5px;background:url(/magica/resource/image_web/page/quest/questBattle/mission_star_l_off.png) left top no-repeat}#EventAccomplishTop .quest .mission li.cleared{background:url(/magica/resource/image_web/page/quest/questBattle/mission_star_l_on.png) left top no-repeat}#EventAccomplishTop .quest .treasure{width:96px;height:96px;background:url(/magica/resource/image_web/page/quest/questBattle/bg_reward.png) left top no-repeat;display:-webkit-flex;display:flex;position:absolute;right:-40px;bottom:-7px;-webkit-justify-content:center;justify-content:center;-webkit-align-items:center;align-items:center}#EventAccomplishTop .quest .treasure .title{width:116px;height:22px;background:url(/magica/resource/image_web/page/quest/questBattle/mission.png) left top no-repeat;position:absolute;top:-4px;left:-10px}#EventAccomplishTop .quest .treasure .title.clear{background:url(/magica/resource/image_web/page/quest/questBattle/complete.png) left top no-repeat}#EventAccomplishTop .quest .treasure .itemImg{width:47px;height:47px}#EventAccomplishTop .quest .treasure .treasureImg{width:60px;height:60px}#EventAccomplishTop .quest .touchObj{position:absolute;left:0;top:0;width:356px;height:88px;z-index:105}\n.offlineAccomplishDisabledLink{opacity:.45;pointer-events:none}.offlineAccomplishDisabledTouch{pointer-events:none}#EventAccomplishSelectionNotice{padding:100px 40px;color:#fff;background:#403747;font-size:20px;line-height:1.5}\n";
  a.push((function() {
  'use strict';
  function fail(code) { throw Error('accomplish_selection_' + code); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  // The same native range has different surviving scripts. Select by the actual JP body,
  // not by similar meaning, a fabricated release date, or random choice.
  var editionRows={"502706":{"section":{"eventId":1027,"sectionId":502706,"questType":"ACCOMPLISH","parameter":"ACCOMPLISHTYPE=NORMAL","charaId":1006,"charaName":"梓 みふゆ","title":"踏破イベント-ストーリー","defaultCardId":10064,"genericIndex":1},"quests":[5027061,5027062,5027063,5027064,5027065],"name":"梓美冬","forms":[["共同体全体の利益を考えるべき…＠それはわかってるんです＠でも、今も傷ついている人が…","我明白，应该考虑整个共同体的利益……\n可是，此时此刻，仍有人正在受伤……","archive"],["共同体全体の利益を考えるべき…＠でも、今も傷ついている人がいて…＠ワタシは…無力ですね…","应该考虑整个共同体的利益……\n可是，现在还有人在受伤……\n我真是……无能为力啊……","workbook"]]},"502709":{"section":{"eventId":1027,"sectionId":502709,"questType":"ACCOMPLISH","parameter":"ACCOMPLISHTYPE=NORMAL","charaId":1006,"charaName":"梓 みふゆ","title":"踏破イベント-ストーリー","defaultCardId":10064,"genericIndex":1},"quests":[5027091,5027092,5027093,5027094,5027095],"name":"梓美冬","forms":[["いやぁ！聞きたくない…！＠ワタシは…ワタシは…やっちゃんを…＠皆を…危険にさらしたりなんて…","不！我不想听……！\n我……我怎么会让小八……\n让大家……陷入危险……","archive"],["早々に片をつけて＠やっちゃんたちを探しに行きましょう＠伝えなければならないことがあります","尽快把事情解决，\n去找小八她们吧。\n有些事必须告诉她们。","workbook"]]},"502712":{"section":{"eventId":1027,"sectionId":502712,"questType":"ACCOMPLISH","parameter":"ACCOMPLISHTYPE=CHALLENGE","charaId":1002,"charaName":"七海 やちよ","title":"踏破イベント-チャレンジ","defaultCardId":10022,"genericIndex":2},"quests":[5027121,5027122,5027123,5027124,5027125],"name":"七海八千代","forms":[["そうね、当時は重要だったわ＠ただ、あれから神浜も変ったから＠今は当時の意味では重要じゃないのよ","是啊，当时确实很重要。\n不过，从那以后，神滨也变了。\n现在，它已经没有当时那样的意义了。","archive"],["当時の鏡の魔女は重要だったけど＠この町に魔女が集まって来てからは＠取り決めも失われて形骸化したわ","当时，镜之魔女还很重要，\n但自从魔女开始聚集到这座城市，\n原先的约定也消失了，只剩下空架子。","workbook"]]},"502717":{"section":{"eventId":1027,"sectionId":502717,"questType":"ACCOMPLISH","parameter":"ACCOMPLISHTYPE=CHALLENGE","charaId":3023,"charaName":"江利 あいみ","title":"踏破イベント-チャレンジ","defaultCardId":30233,"genericIndex":2},"quests":[5027171,5027172,5027173,5027174,5027175],"name":"江利爱实","forms":[["あのさ…１年前、中央区を舞台に＠魔法少女たちが争ったってホント？＠まさら、大丈夫だった？","那个……听说一年前，魔法少女们\n曾在中央区争斗，是真的吗？\n真良，你那时候没事吧？","archive"],["あのさ…１年間、中央区を舞台に＠魔法少女たちが争ったってホント？＠まさら、大丈夫だった？","那个……听说有整整一年，\n魔法少女们都在中央区争斗，是真的吗？\n真良，你那时没事吧？","workbook"]]},"502720":{"section":{"eventId":1027,"sectionId":502720,"questType":"ACCOMPLISH","parameter":"ACCOMPLISHTYPE=CHALLENGE","charaId":3001,"charaName":"矢宵 かのこ","title":"踏破イベント-チャレンジ","defaultCardId":30012,"genericIndex":2},"quests":[5027201,5027202,5027203,5027204,5027205],"name":"矢宵鹿乃子","forms":[["東から西に通ってたから肩身狭かっ…＠「その空気は読めるんだ…？意外？」＠…って失礼な！","我那时候从东边跑去西边上学，挺不自在的……\n“你居然也看得懂这种气氛？真意外。”\n……喂，真没礼貌！","archive"],["家が工匠で、学校が水名だったから＠あの頃は、少し肩身狭かったのよね＠…私だって、空気くらい読めるわよ","因为我家在工匠区，却在水名上学，\n那时候有点抬不起头来呢。\n……我也是会看气氛的好不好。","workbook"]]},"502728":{"section":{"eventId":1027,"sectionId":502728,"questType":"ACCOMPLISH","parameter":"ACCOMPLISHTYPE=CHALLENGE","charaId":3003,"charaName":"都 ひなの","title":"踏破イベント-チャレンジ","defaultCardId":30032,"genericIndex":2},"quests":[5027281,5027282,5027283,5027284,5027285],"name":"都雏乃","forms":[["正直言って、１年前のことは＠触れて欲しくないんだ…＠アタシは何も出来なかったからな…","说实话，我不希望有人再提一年前的事……\n毕竟，那时我什么忙也没帮上……","archive"]]},"502730":{"section":{"eventId":1027,"sectionId":502730,"questType":"ACCOMPLISH","parameter":"ACCOMPLISHTYPE=CHALLENGE","charaId":1006,"charaName":"梓 みふゆ","title":"踏破イベント-チャレンジ","defaultCardId":10064,"genericIndex":2},"quests":[5027301,5027302,5027303,5027304,5027305],"name":"梓美冬","forms":[["１年前のことはよく覚えています＠もう二度とあのようなことが＠起こさないと誓ったのですが…","一年前的事，我记得很清楚。\n我明明发过誓，绝不让那样的事\n再发生第二次……","archive"],["４年前のことはよく覚えています＠あの件は、いろいろな意味でワタシが＠変わるきっかけになりましたから","四年前的事，我记得很清楚。\n因为那件事，在很多方面，\n都成了促使我改变的契机。","workbook"],["１年前のことはよく覚えています＠あの件は、いろいろな意味でワタシが＠変わるきっかけになりましたから","一年前的事，我记得很清楚。\n因为那件事，在很多方面，\n都成了促使我改变的契机。","recorded-exact-B96"]]}};
  function editionDisplay(section,eventId,first,mode,complete,page) {
    var r=editionRows[section.sectionId], q=first && first.model && first.model.questBattle;
    if(!r || eventId!==1027 || !Object.keys(r.section).every(function(k){return section[k]===r.section[k];}) ||
       !(complete===true && !first && mode==='challenge' && section.sectionId===502730) && (!q || q.eventId!==eventId || q.sectionId!==section.sectionId || q.questBattleId!==first.model.questBattleId ||
       first.model.sectionId!==undefined && first.model.sectionId!==section.sectionId ||
       !Number.isInteger(q.sectionIndex) || r.quests[q.sectionIndex-1]!==q.questBattleId) ||
       section.parameter!=='ACCOMPLISHTYPE='+String(mode).toUpperCase() || typeof section.message!=='string')return null;
    function body(t){return t.replace(/\\r\\n?|\\n|＠|@/g,'\\n');}
    function isFilmedB96(){
      if(complete || !q || q.questBattleId!==5027301 || !page || !Array.isArray(page.userQuestBattleList) || !page.gameUser || typeof page.gameUser.userId!=='string')return false;
      var rows=page.userQuestBattleList.filter(function(v){return v && v.questBattle && v.questBattle.eventId===1027;}).sort(function(a,b){return a.questBattleId-b.questBattleId;});
      return rows.length===150 && rows.every(function(v,i){var id=5027011+Math.floor(i/5)*10+i%5;
        return v.userId===page.gameUser.userId && v.questBattleId===id && v.questBattle.questBattleId===id && v.cleared===(i<145);});
    }
    function isFilmedEnd100(){
      if(complete!==true||first||mode!=='challenge'||section.sectionId!==502730||!page||!page.offlineAccomplishSelection||page.offlineAccomplishSelection.eventId!==1027||page.offlineAccomplishSelection.selectionReady!==true||!page.gameUser||typeof page.gameUser.userId!=='string'||!Array.isArray(page.userQuestBattleList))return false;
      var rows=page.userQuestBattleList.filter(function(v){return v&&v.questBattle&&v.questBattle.eventId===1027;}).sort(function(a,b){return a.questBattleId-b.questBattleId;});
      return rows.length===150 && rows.every(function(v,i){var id=5027011+Math.floor(i/5)*10+i%5,s=Math.floor(id/10);
        return v.userId===page.gameUser.userId && v.questBattleId===id && v.questBattle.questBattleId===id && v.questBattle.sectionId===s && (v.sectionId==null||v.sectionId===s) && (v.eventId==null||v.eventId===1027) && v.cleared===true;});
    }
    var line=r.forms.find(function(v){return body(v[0])===body(section.message) && (v[2]!=='recorded-exact-B96' || isFilmedB96() || isFilmedEnd100() || (!complete && q && q.questBattleId>=5027302 && q.questBattleId<=5027305 && page && page.offlineAccomplishSelection &&
       page.offlineAccomplishSelection.eventId===1027 && page.offlineAccomplishSelection.selectionReady===true && page.offlineAccomplishSelection.suppliedLate1027Quest===q.questBattleId));});
    return line?{textCn:line[1],speakerName:r.name,native:{key:String(section.sectionId)}}:null;
  }
  function select(section, eventId, catalog,first,mode,complete,page) {
    if (!catalog || catalog.schema !== 'source-bound-accomplish-selection-v1' || !Array.isArray(catalog.rows)) fail('catalog');
    if (!section || section.questType !== 'ACCOMPLISH' || section.eventId !== eventId) fail('event_scope');
    var matches = catalog.rows.filter(function(row) { return row.eventId === eventId && row.sectionId === section.sectionId; });
    if (!matches.length) return editionDisplay(section,eventId,first,mode,complete,page);
    if (matches.length !== 1) fail('duplicate_section');
    var row=matches[0], source=row.sourceSection, atom=row.atom, n=atom && atom.native;
    ['sectionId','eventId','questType','parameter','charaId','charaName','message'].forEach(function(field) {
      if (section[field] !== source[field]) fail('source_preimage_' + field);
    });
    var repair=row.actorRepair, repairedActor=false;
    if (repair) {
      repairedActor=repair.schema==='workbook-range-original-oneshot-actor-repair/v1' &&
        repair.decision==='EXPLICIT_PROJECT_DISPLAY_REPAIR_FROM_TRANSCRIPT_AND_UNCHANGED_NATIVE_SCRIPT' &&
        repair.eventId===eventId && repair.sectionId===section.sectionId &&
        repair.sourceCharaId===section.charaId && repair.sourceCharaName===section.charaName &&
        n && repair.targetCharaId===n.charaId && repair.modelId===n.modelId &&
        repair.oneShotSha256===n.oneShotSha256 && repair.targetSpeakerNameJa===atom.speakerNameJa &&
        JSON.stringify(repair.sourceIds)===JSON.stringify(atom.sourceIds) &&
        Array.isArray(atom.sourceRecords) && atom.sourceRecords.length===atom.sourceIds.length &&
        atom.sourceRecords.every(function(r){return atom.sourceIds.indexOf(r.stableId)!==-1 && r.textCn===atom.textCn &&
          r.speaker && r.speaker.nameJa===atom.speakerNameJa && r.speaker.nameCn===atom.speakerName;});
      if (!repairedActor) fail('actor_repair');
    }
    if (row.policy !== 'original-current-section-fixed-atom' || !atom ||
        atom.sectionId !== section.sectionId || atom.eventId !== eventId || atom.parameter !== section.parameter ||
        typeof atom.textCn !== 'string' || !atom.textCn || typeof atom.speakerName !== 'string' || !atom.speakerName || !Array.isArray(atom.sourceIds) || !atom.sourceIds.length ||
        !n || n.key !== String(section.sectionId) || n.type !== 1 || n.id !== '0' ||
        (!repairedActor && n.charaId !== section.charaId) || Math.floor(n.modelId / 100) !== n.charaId ||
        n.outfitId !== String(n.modelId % 100).padStart(2,'0') ||
        !n.sourceActor || n.sourceActor.id !== n.modelId || n.sourceActor.motion !== n.motion || n.sourceActor.face !== n.face ||
        !n.resourcesComplete || !n.oneShot || !/^[a-f0-9]{64}$/.test(n.oneShotSha256) || n.oneShot.sha256 !== n.oneShotSha256) fail('atom');
    // Original source selects one current section by progress. Do not invent randomness.
    return copy(atom);
  }
  function validatePage(page, catalog) {
    var events=(page.eventList || []).filter(function(e) { return e.eventId === catalog.eventId && e.eventType === 'ACCOMPLISH'; });
    if (events.length !== 1) fail('event_master');
    var result=[];
    catalog.rows.forEach(function(row) {
      var matches=(page.userSectionList || []).filter(function(s) { return s.sectionId === row.sectionId; });
      if (matches.length !== 1) fail('section_master');
      result.push(select(matches[0].section,catalog.eventId,catalog));
    });
    return result;
  }
  return {select:select, validatePage:validatePage};
})(),"{\"schema\":\"source-bound-accomplish-selection-v1\",\"eventId\":1027,\"rows\":[{\"eventId\":1027,\"sectionId\":502701,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502701,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"charaId\":1006,\"charaName\":\"梓 みふゆ\",\"message\":\"魔女が減って＠一般の人々に被害が＠出ないことはいいことなのですが…\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C25#speaker1\"],\"eventId\":1027,\"sectionId\":502701,\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"textCn\":\"魔女减少了，\\n镇上的人们没有受害，\\n这当然是好事，可是……\",\"speakerName\":\"梓美冬\",\"speakerNameJa\":\"梓　みふゆ\",\"native\":{\"key\":\"502701\",\"id\":\"0\",\"type\":1,\"charaId\":1006,\"modelId\":100602,\"motion\":100,\"face\":\"mtn_ex_040.exp.json\",\"outfitId\":\"02\",\"oneShotSha256\":\"e5c34b2666a44b224069786f52f10e442da39b7293e4b0cd3d29534dcf4bd7ff\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_040.exp.json\",\"id\":100602,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"e5c34b2666a44b224069786f52f10e442da39b7293e4b0cd3d29534dcf4bd7ff\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C25#speaker1\",\"textCn\":\"魔女减少了，\\n镇上的人们没有受害，\\n这当然是好事，可是……\",\"speaker\":{\"id\":null,\"nameCn\":\"梓美冬\",\"nameJa\":\"梓　みふゆ\"}}]}},{\"eventId\":1027,\"sectionId\":502702,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502702,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"charaId\":1002,\"charaName\":\"七海 やちよ\",\"message\":\"十七夜と話し合い、か…＠襲撃の件もあるし有利に＠進められると思うけど、気は抜けないわね\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C26#speaker1\"],\"eventId\":1027,\"sectionId\":502702,\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"textCn\":\"要和十七夜谈一谈啊……\\n有袭击那件事在，我想能占些优势，\\n但还是大意不得呢。\",\"speakerName\":\"七海八千代\",\"speakerNameJa\":\"七海　やちよ\",\"native\":{\"key\":\"502702\",\"id\":\"0\",\"type\":1,\"charaId\":1002,\"modelId\":100204,\"motion\":300,\"face\":\"mtn_ex_010.exp.json\",\"outfitId\":\"04\",\"oneShotSha256\":\"56e9c8d8bb51e3af1864483fbd8871c3ce991ae4e3a23653648af5bdbb445e96\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_010.exp.json\",\"id\":100204,\"motion\":300,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"56e9c8d8bb51e3af1864483fbd8871c3ce991ae4e3a23653648af5bdbb445e96\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C26#speaker1\",\"textCn\":\"要和十七夜谈一谈啊……\\n有袭击那件事在，我想能占些优势，\\n但还是大意不得呢。\",\"speaker\":{\"id\":null,\"nameCn\":\"七海八千代\",\"nameJa\":\"七海　やちよ\"}}]}},{\"eventId\":1027,\"sectionId\":502703,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502703,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"charaId\":1006,\"charaName\":\"梓 みふゆ\",\"message\":\"原因を探るため＠協力出来ると思ったのに…＠いえ、気持ちを切り替えなければ…\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C27#speaker1\"],\"eventId\":1027,\"sectionId\":502703,\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"textCn\":\"原本以为，为了查明原因，\\n大家能合作的……\\n不行，我得调整好心态……\",\"speakerName\":\"梓美冬\",\"speakerNameJa\":\"梓　みふゆ\",\"native\":{\"key\":\"502703\",\"id\":\"0\",\"type\":1,\"charaId\":1006,\"modelId\":100602,\"motion\":1,\"face\":\"mtn_ex_030.exp.json\",\"outfitId\":\"02\",\"oneShotSha256\":\"315bd8112725f0018e5d63f61ab01a609d7561eb49f7d501caa19d4cbfce71d0\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_030.exp.json\",\"id\":100602,\"motion\":1,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"315bd8112725f0018e5d63f61ab01a609d7561eb49f7d501caa19d4cbfce71d0\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C27#speaker1\",\"textCn\":\"原本以为，为了查明原因，\\n大家能合作的……\\n不行，我得调整好心态……\",\"speaker\":{\"id\":null,\"nameCn\":\"梓美冬\",\"nameJa\":\"梓　みふゆ\"}}]}},{\"eventId\":1027,\"sectionId\":502704,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502704,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"charaId\":1010,\"charaName\":\"十咎 ももこ\",\"message\":\"前に来た時より空気が悪いよ…＠やっぱり襲撃のこと＠魔法少女の間で拡がってるんだな\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C28#speaker1\"],\"eventId\":1027,\"sectionId\":502704,\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"textCn\":\"气氛比上次来的时候更差了……\\n果然，袭击的事\\n已经在魔法少女之间传开了啊。\",\"speakerName\":\"十咎桃子\",\"speakerNameJa\":\"十咎　ももこ\",\"native\":{\"key\":\"502704\",\"id\":\"0\",\"type\":1,\"charaId\":1010,\"modelId\":101001,\"motion\":300,\"face\":\"mtn_ex_030.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"eb6748fbf0a1bafe282fb188e0b27628c27b211bf1abc2da259bba67dc0f9e56\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_030.exp.json\",\"id\":101001,\"motion\":300,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"eb6748fbf0a1bafe282fb188e0b27628c27b211bf1abc2da259bba67dc0f9e56\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C28#speaker1\",\"textCn\":\"气氛比上次来的时候更差了……\\n果然，袭击的事\\n已经在魔法少女之间传开了啊。\",\"speaker\":{\"id\":null,\"nameCn\":\"十咎桃子\",\"nameJa\":\"十咎　ももこ\"}}]}},{\"eventId\":1027,\"sectionId\":502705,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502705,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"charaId\":1003,\"charaName\":\"由比 鶴乃\",\"message\":\"収穫はなしかー…＠それにしても変な結界だったね\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C29#speaker1\"],\"eventId\":1027,\"sectionId\":502705,\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"textCn\":\"毫无收获啊……＠不过，那个结界还真奇怪呢\",\"speakerName\":\"由比鹤乃\",\"speakerNameJa\":\"由比　鶴乃\",\"native\":{\"key\":\"502705\",\"id\":\"0\",\"type\":1,\"charaId\":1003,\"modelId\":100301,\"motion\":100,\"face\":\"mtn_ex_040.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"2821c96a25dce2d06011902ead71263cb838b5e8af0071cf09f6ee312529feea\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_040.exp.json\",\"id\":100301,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"2821c96a25dce2d06011902ead71263cb838b5e8af0071cf09f6ee312529feea\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C29#speaker1\",\"textCn\":\"毫无收获啊……＠不过，那个结界还真奇怪呢\",\"speaker\":{\"id\":null,\"nameCn\":\"由比鹤乃\",\"nameJa\":\"由比　鶴乃\"}}]}},{\"eventId\":1027,\"sectionId\":502707,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502707,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"charaId\":1006,\"charaName\":\"梓 みふゆ\",\"message\":\"ひなのさんとの約束＠ウソにはしません＠必ず、争いを終わらせます\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C31#speaker1\"],\"eventId\":1027,\"sectionId\":502707,\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"textCn\":\"和雏乃学姐的约定＠我不会让它成为谎言＠一定会结束这场争斗\",\"speakerName\":\"梓美冬\",\"speakerNameJa\":\"梓　みふゆ\",\"native\":{\"key\":\"502707\",\"id\":\"0\",\"type\":1,\"charaId\":1006,\"modelId\":100602,\"motion\":0,\"face\":\"mtn_ex_001.exp.json\",\"outfitId\":\"02\",\"oneShotSha256\":\"96e69d10cc5bed3aea83be929ddd97f2ffb55cd458c23f969242b1aac8146668\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_001.exp.json\",\"id\":100602,\"motion\":0,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"96e69d10cc5bed3aea83be929ddd97f2ffb55cd458c23f969242b1aac8146668\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C31#speaker1\",\"textCn\":\"和雏乃学姐的约定＠我不会让它成为谎言＠一定会结束这场争斗\",\"speaker\":{\"id\":null,\"nameCn\":\"梓美冬\",\"nameJa\":\"梓　みふゆ\"}}]}},{\"eventId\":1027,\"sectionId\":502708,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502708,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"charaId\":3037,\"charaName\":\"安名 メル\",\"message\":\"さぁ！ここは反撃ですよ！＠ボクに罪を擦り付けたこと＠絶対に後悔させてやりますから！\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C32#speaker1\"],\"eventId\":1027,\"sectionId\":502708,\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"textCn\":\"好！从现在开始反击！\\n把罪名栽到我头上这件事，\\n我一定会让你后悔的！\",\"speakerName\":\"安名梅露\",\"speakerNameJa\":\"安名　メル\",\"native\":{\"key\":\"502708\",\"id\":\"0\",\"type\":1,\"charaId\":3037,\"modelId\":303701,\"motion\":100,\"face\":\"mtn_ex_020.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"d0eb80abe8a1d33723d537ebfc3750fc6cab5f27e62e27a8cb33062faf8a1688\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_020.exp.json\",\"id\":303701,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"d0eb80abe8a1d33723d537ebfc3750fc6cab5f27e62e27a8cb33062faf8a1688\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C32#speaker1\",\"textCn\":\"好！从现在开始反击！\\n把罪名栽到我头上这件事，\\n我一定会让你后悔的！\",\"speaker\":{\"id\":null,\"nameCn\":\"安名梅露\",\"nameJa\":\"安名　メル\"}}]}},{\"eventId\":1027,\"sectionId\":502710,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502710,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"charaId\":1016,\"message\":\"…………\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C34#speaker1\"],\"eventId\":1027,\"sectionId\":502710,\"parameter\":\"ACCOMPLISHTYPE=NORMAL\",\"textCn\":\"…………\",\"speakerName\":\"和泉十七夜\",\"speakerNameJa\":\"和泉　十七夜\",\"native\":{\"key\":\"502710\",\"id\":\"0\",\"type\":1,\"charaId\":1016,\"modelId\":101600,\"motion\":1,\"face\":\"mtn_ex_020.exp.json\",\"outfitId\":\"00\",\"oneShotSha256\":\"482f47cba9aa9833357997246947d86a34dc499afe6fc1c119c39389eb2191b5\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_020.exp.json\",\"id\":101600,\"motion\":1,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"482f47cba9aa9833357997246947d86a34dc499afe6fc1c119c39389eb2191b5\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!C34#speaker1\",\"textCn\":\"…………\",\"speaker\":{\"id\":null,\"nameCn\":\"和泉十七夜\",\"nameJa\":\"和泉　十七夜\"}}]}},{\"eventId\":1027,\"sectionId\":502711,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502711,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1001,\"charaName\":\"環 いろは\",\"message\":\"えっ！鏡の魔女って＠そんな重要な取り決めの＠条件になっていたんですね…\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C26#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E25#speaker1\"],\"eventId\":1027,\"sectionId\":502711,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"咦！镜之魔女＠原来是那么重要的约定＠所附带的条件啊……\",\"speakerName\":\"环彩羽\",\"speakerNameJa\":\"環　いろは\",\"native\":{\"key\":\"502711\",\"id\":\"0\",\"type\":1,\"charaId\":1001,\"modelId\":100101,\"motion\":400,\"face\":\"mtn_ex_050.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"a6e04d1eb309f9ca5374cb63c55ef7e556af106c470f0ac99c9d7d7f746e9ac3\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_050.exp.json\",\"id\":100101,\"motion\":400,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"a6e04d1eb309f9ca5374cb63c55ef7e556af106c470f0ac99c9d7d7f746e9ac3\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C26#speaker1\",\"textCn\":\"咦！镜之魔女＠原来是那么重要的约定＠所附带的条件啊……\",\"speaker\":{\"id\":null,\"nameCn\":\"环彩羽\",\"nameJa\":\"環　いろは\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E25#speaker1\",\"textCn\":\"咦！镜之魔女＠原来是那么重要的约定＠所附带的条件啊……\",\"speaker\":{\"id\":null,\"nameCn\":\"环彩羽\",\"nameJa\":\"環　いろは\"}}]}},{\"eventId\":1027,\"sectionId\":502713,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502713,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1003,\"charaName\":\"由比 鶴乃\",\"message\":\"そっかー、考えてみれば＠１年以上挑み続けてるんだよね＠目指せ！今日こそ完全攻略！\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C28#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E27#speaker1\"],\"eventId\":1027,\"sectionId\":502713,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"这样啊，仔细想想＠我们已经持续挑战一年多了呢＠目标！今天一定要完全攻略！\",\"speakerName\":\"由比鹤乃\",\"speakerNameJa\":\"由比　鶴乃\",\"native\":{\"key\":\"502713\",\"id\":\"0\",\"type\":1,\"charaId\":1003,\"modelId\":100301,\"motion\":201,\"face\":\"mtn_ex_011.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"68fa239216ec1de065dd7832738f7b8c9dbb3ee0cf8c719da462d6c7a1bc2e80\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_011.exp.json\",\"id\":100301,\"motion\":201,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"68fa239216ec1de065dd7832738f7b8c9dbb3ee0cf8c719da462d6c7a1bc2e80\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C28#speaker1\",\"textCn\":\"这样啊，仔细想想＠我们已经持续挑战一年多了呢＠目标！今天一定要完全攻略！\",\"speaker\":{\"id\":null,\"nameCn\":\"由比鹤乃\",\"nameJa\":\"由比　鶴乃\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E27#speaker1\",\"textCn\":\"这样啊，仔细想想＠我们已经持续挑战一年多了呢＠目标！今天一定要完全攻略！\",\"speaker\":{\"id\":null,\"nameCn\":\"由比鹤乃\",\"nameJa\":\"由比　鶴乃\"}}]}},{\"eventId\":1027,\"sectionId\":502714,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502714,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1018,\"charaName\":\"天音 月夜\",\"message\":\"あの頃は辛かったでございます＠月咲ちゃんとは＠会うだけでも大変でございました\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C29#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E28#speaker1\"],\"eventId\":1027,\"sectionId\":502714,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"那时实在很痛苦＠就连和月咲见上一面＠也非常困难\",\"speakerName\":\"天音月夜\",\"speakerNameJa\":\"天音　月夜\",\"native\":{\"key\":\"502714\",\"id\":\"0\",\"type\":1,\"charaId\":1018,\"modelId\":101801,\"motion\":100,\"face\":\"mtn_ex_030.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"e53c8bb6c18973f452fbf6d3b7e6ed4ded7bb7e3708a6abc559b3dad1903af6e\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_030.exp.json\",\"id\":101801,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"e53c8bb6c18973f452fbf6d3b7e6ed4ded7bb7e3708a6abc559b3dad1903af6e\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C29#speaker1\",\"textCn\":\"那时实在很痛苦＠就连和月咲见上一面＠也非常困难\",\"speaker\":{\"id\":null,\"nameCn\":\"天音月夜\",\"nameJa\":\"天音　月夜\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E28#speaker1\",\"textCn\":\"那时实在很痛苦＠就连和月咲见上一面＠也非常困难\",\"speaker\":{\"id\":null,\"nameCn\":\"天音月夜\",\"nameJa\":\"天音　月夜\"}}]}},{\"eventId\":1027,\"sectionId\":502715,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502715,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1019,\"charaName\":\"天音 月咲\",\"message\":\"ねー＠もし、あのままの状況が続いていたら＠ウチら絶望して魔女化してたかもね…\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C30#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E29#speaker1\"],\"eventId\":1027,\"sectionId\":502715,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"你说啊，\\n如果当时那种状况一直持续下去，\\n我们说不定已经魔女化了呢……\",\"speakerName\":\"天音月咲\",\"speakerNameJa\":\"天音　月咲\",\"native\":{\"key\":\"502715\",\"id\":\"0\",\"type\":1,\"charaId\":1019,\"modelId\":101901,\"motion\":100,\"face\":\"mtn_ex_030.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"a2d96f3c4563bbfe3404d828279ac1fb6c8828b4bd14540490e0fc7572e427a3\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_030.exp.json\",\"id\":101901,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"a2d96f3c4563bbfe3404d828279ac1fb6c8828b4bd14540490e0fc7572e427a3\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C30#speaker1\",\"textCn\":\"你说啊，\\n如果当时那种状况一直持续下去，\\n我们说不定已经魔女化了呢……\",\"speaker\":{\"id\":null,\"nameCn\":\"天音月咲\",\"nameJa\":\"天音　月咲\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E29#speaker1\",\"textCn\":\"你说啊，\\n如果当时那种状况一直持续下去，\\n我们说不定已经魔女化了呢……\",\"speaker\":{\"id\":null,\"nameCn\":\"天音月咲\",\"nameJa\":\"天音　月咲\"}}]}},{\"eventId\":1027,\"sectionId\":502716,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502716,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1012,\"charaName\":\"御園 かりん\",\"message\":\"あ、あの頃のわたしは…＠うっ、うぅ…＠ノ、ノーコメントなの！\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C31#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E30#speaker1\"],\"eventId\":1027,\"sectionId\":502716,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"那、那个时候的我……＠呜、呜呜……＠不、不予置评啦！\",\"speakerName\":\"御园花凛\",\"speakerNameJa\":\"御園　かりん\",\"native\":{\"key\":\"502716\",\"id\":\"0\",\"type\":1,\"charaId\":1012,\"modelId\":101201,\"motion\":300,\"face\":\"mtn_ex_030.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"6bd3825c343319cb1611f18cee92834ea8eb27b7c6179615e7bb47315a150b0e\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_030.exp.json\",\"id\":101201,\"motion\":300,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"6bd3825c343319cb1611f18cee92834ea8eb27b7c6179615e7bb47315a150b0e\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C31#speaker1\",\"textCn\":\"那、那个时候的我……＠呜、呜呜……＠不、不予置评啦！\",\"speaker\":{\"id\":null,\"nameCn\":\"御园花凛\",\"nameJa\":\"御園　かりん\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E30#speaker1\",\"textCn\":\"那、那个时候的我……＠呜、呜呜……＠不、不予置评啦！\",\"speaker\":{\"id\":null,\"nameCn\":\"御园花凛\",\"nameJa\":\"御園　かりん\"}}]}},{\"eventId\":1027,\"sectionId\":502718,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502718,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":3029,\"charaName\":\"加賀見 まさら\",\"message\":\"…魔法少女同士の争い？＠あったような気もするけど＠覚えてないわ、興味ないもの\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C33#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E32#speaker1\"],\"eventId\":1027,\"sectionId\":502718,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"……魔法少女之间的争斗？＠好像有过这回事＠但我不记得了，我没兴趣\",\"speakerName\":\"加贺见真良\",\"speakerNameJa\":\"加賀見　まさら\",\"native\":{\"key\":\"502718\",\"id\":\"0\",\"type\":1,\"charaId\":3029,\"modelId\":302901,\"motion\":100,\"face\":\"mtn_ex_000.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"2be9325859be1942a4fbacf94030e20ee2bfd4d87da2e2f407f9a4adaf6d2a30\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_000.exp.json\",\"id\":302901,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"2be9325859be1942a4fbacf94030e20ee2bfd4d87da2e2f407f9a4adaf6d2a30\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C33#speaker1\",\"textCn\":\"……魔法少女之间的争斗？＠好像有过这回事＠但我不记得了，我没兴趣\",\"speaker\":{\"id\":null,\"nameCn\":\"加贺见真良\",\"nameJa\":\"加賀見　まさら\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E32#speaker1\",\"textCn\":\"……魔法少女之间的争斗？＠好像有过这回事＠但我不记得了，我没兴趣\",\"speaker\":{\"id\":null,\"nameCn\":\"加贺见真良\",\"nameJa\":\"加賀見　まさら\"}}]}},{\"eventId\":1027,\"sectionId\":502719,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502719,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":3016,\"charaName\":\"粟根 こころ\",\"message\":\"まさららしいと言えば、らしいけど…＠うーん…まぁ無事だったみたいだし＠よかった、のかなぁ…？\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C34#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E33#speaker1\"],\"eventId\":1027,\"sectionId\":502719,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"倒也确实很有真良的作风……＠嗯……总之你好像平安无事＠这就算是好事吧……？\",\"speakerName\":\"粟根心\",\"speakerNameJa\":\"粟根　こころ\",\"native\":{\"key\":\"502719\",\"id\":\"0\",\"type\":1,\"charaId\":3016,\"modelId\":301601,\"motion\":200,\"face\":\"mtn_ex_030.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"4c6466de702a70f7591320d3e1046f24b707271c09396475e1b7992424eb075a\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_030.exp.json\",\"id\":301601,\"motion\":200,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"4c6466de702a70f7591320d3e1046f24b707271c09396475e1b7992424eb075a\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C34#speaker1\",\"textCn\":\"倒也确实很有真良的作风……＠嗯……总之你好像平安无事＠这就算是好事吧……？\",\"speaker\":{\"id\":null,\"nameCn\":\"粟根心\",\"nameJa\":\"粟根　こころ\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E33#speaker1\",\"textCn\":\"倒也确实很有真良的作风……＠嗯……总之你好像平安无事＠这就算是好事吧……？\",\"speaker\":{\"id\":null,\"nameCn\":\"粟根心\",\"nameJa\":\"粟根　こころ\"}}]}},{\"eventId\":1027,\"sectionId\":502721,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502721,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1010,\"charaName\":\"十咎 ももこ\",\"message\":\"あの襲撃事件の時さ＠実は、固有魔法で他の子の姿になれる＠レナが疑われないか心配してたんだ\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C36#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E35#speaker1\"],\"eventId\":1027,\"sectionId\":502721,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"那次袭击事件发生的时候，\\n玲奈能用固有魔法变成其他人的样子，\\n我真担心她会被怀疑啊。\",\"speakerName\":\"十咎桃子\",\"speakerNameJa\":\"十咎　ももこ\",\"native\":{\"key\":\"502721\",\"id\":\"0\",\"type\":1,\"charaId\":1010,\"modelId\":101001,\"motion\":100,\"face\":\"mtn_ex_030.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"6be32f7a7aea9c9bfbc6f180b34e6fb269fe5505435d0d46e790146b66d60e1d\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_030.exp.json\",\"id\":101001,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"6be32f7a7aea9c9bfbc6f180b34e6fb269fe5505435d0d46e790146b66d60e1d\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C36#speaker1\",\"textCn\":\"那次袭击事件发生的时候，\\n玲奈能用固有魔法变成其他人的样子，\\n我真担心她会被怀疑啊。\",\"speaker\":{\"id\":null,\"nameCn\":\"十咎桃子\",\"nameJa\":\"十咎　ももこ\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E35#speaker1\",\"textCn\":\"那次袭击事件发生的时候，\\n玲奈能用固有魔法变成其他人的样子，\\n我真担心她会被怀疑啊。\",\"speaker\":{\"id\":null,\"nameCn\":\"十咎桃子\",\"nameJa\":\"十咎　ももこ\"}}]}},{\"eventId\":1027,\"sectionId\":502722,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502722,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1009,\"charaName\":\"水波 レナ\",\"message\":\"…ももこったら自分も大変なのに＠レナの心配ばっかりしてたのよ＠ホント、お節介よね！\"},\"actorRepair\":{\"schema\":\"workbook-range-original-oneshot-actor-repair/v1\",\"eventId\":1027,\"sectionId\":502722,\"sourceCharaId\":1009,\"sourceCharaName\":\"水波 レナ\",\"targetCharaId\":1011,\"targetSpeakerNameJa\":\"秋野　かえで\",\"modelId\":101101,\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C37#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E36#speaker1\"],\"oneShotSha256\":\"9488d63dd53ac3b3892fa1f4360463455faca4e541c768c743ee56a208579449\",\"range\":{\"phase\":\"CHALLENGE\",\"first\":56,\"last\":60},\"decision\":\"EXPLICIT_PROJECT_DISPLAY_REPAIR_FROM_TRANSCRIPT_AND_UNCHANGED_NATIVE_SCRIPT\",\"historicalServerVersionConfirmed\":false},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C37#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E36#speaker1\"],\"eventId\":1027,\"sectionId\":502722,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"对了对了，那时的玲奈，\\n因为得到了桃子的信任，\\n可高兴了呢。\",\"speakerName\":\"秋野枫\",\"speakerNameJa\":\"秋野　かえで\",\"native\":{\"key\":\"502722\",\"id\":\"0\",\"type\":1,\"charaId\":1011,\"modelId\":101101,\"motion\":200,\"face\":\"mtn_ex_010.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"9488d63dd53ac3b3892fa1f4360463455faca4e541c768c743ee56a208579449\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_010.exp.json\",\"id\":101101,\"motion\":200,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"9488d63dd53ac3b3892fa1f4360463455faca4e541c768c743ee56a208579449\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C37#speaker1\",\"textCn\":\"对了对了，那时的玲奈，\\n因为得到了桃子的信任，\\n可高兴了呢。\",\"speaker\":{\"id\":null,\"nameCn\":\"秋野枫\",\"nameJa\":\"秋野　かえで\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E36#speaker1\",\"textCn\":\"对了对了，那时的玲奈，\\n因为得到了桃子的信任，\\n可高兴了呢。\",\"speaker\":{\"id\":null,\"nameCn\":\"秋野枫\",\"nameJa\":\"秋野　かえで\"}}]}},{\"eventId\":1027,\"sectionId\":502723,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502723,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1011,\"charaName\":\"秋野 かえで\",\"message\":\"でもね、あの時のレナちゃん＠ももこちゃんに信じてもらえて＠すごく喜んでたんだよ\"},\"actorRepair\":{\"schema\":\"workbook-range-original-oneshot-actor-repair/v1\",\"eventId\":1027,\"sectionId\":502723,\"sourceCharaId\":1011,\"sourceCharaName\":\"秋野 かえで\",\"targetCharaId\":1009,\"targetSpeakerNameJa\":\"水波　レナ\",\"modelId\":100901,\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C38#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E37#speaker1\"],\"oneShotSha256\":\"0321b08936bef37a88747e4829f24a4ca1497dcddf71f554197600f9aeff431a\",\"range\":{\"phase\":\"CHALLENGE\",\"first\":61,\"last\":65},\"decision\":\"EXPLICIT_PROJECT_DISPLAY_REPAIR_FROM_TRANSCRIPT_AND_UNCHANGED_NATIVE_SCRIPT\",\"historicalServerVersionConfirmed\":false},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C38#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E37#speaker1\"],\"eventId\":1027,\"sectionId\":502723,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"哈！？你、你在说什么啊！\\n玲奈才没有高兴呢！\\n再说了，别把以前的事翻出来啊！\",\"speakerName\":\"水波玲奈\",\"speakerNameJa\":\"水波　レナ\",\"native\":{\"key\":\"502723\",\"id\":\"0\",\"type\":1,\"charaId\":1009,\"modelId\":100901,\"motion\":201,\"face\":\"mtn_ex_050.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"0321b08936bef37a88747e4829f24a4ca1497dcddf71f554197600f9aeff431a\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":2,\"eyeClose\":0,\"face\":\"mtn_ex_050.exp.json\",\"id\":100901,\"motion\":201,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"0321b08936bef37a88747e4829f24a4ca1497dcddf71f554197600f9aeff431a\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C38#speaker1\",\"textCn\":\"哈！？你、你在说什么啊！\\n玲奈才没有高兴呢！\\n再说了，别把以前的事翻出来啊！\",\"speaker\":{\"id\":null,\"nameCn\":\"水波玲奈\",\"nameJa\":\"水波　レナ\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E37#speaker1\",\"textCn\":\"哈！？你、你在说什么啊！\\n玲奈才没有高兴呢！\\n再说了，别把以前的事翻出来啊！\",\"speaker\":{\"id\":null,\"nameCn\":\"水波玲奈\",\"nameJa\":\"水波　レナ\"}}]}},{\"eventId\":1027,\"sectionId\":502724,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502724,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":3010,\"charaName\":\"阿見 莉愛\",\"message\":\"他人のテリトリーを荒らすなんて＠美しくないマネしたりしないわよ＠私は、私に出来ることをしていたわ\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C39#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E38#speaker1\"],\"eventId\":1027,\"sectionId\":502724,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"侵扰别人的地盘这种\\n不美的行为，我才不会去做。\\n我当时只是在做自己能做的事。\",\"speakerName\":\"阿见莉爱\",\"speakerNameJa\":\"阿見　莉愛\",\"native\":{\"key\":\"502724\",\"id\":\"0\",\"type\":1,\"charaId\":3010,\"modelId\":301001,\"motion\":100,\"face\":\"mtn_ex_011.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"a00efc070df787b970498b554b7e51c3b3688e421cb4a692032c0e441f58b26b\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_011.exp.json\",\"id\":301001,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"a00efc070df787b970498b554b7e51c3b3688e421cb4a692032c0e441f58b26b\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C39#speaker1\",\"textCn\":\"侵扰别人的地盘这种\\n不美的行为，我才不会去做。\\n我当时只是在做自己能做的事。\",\"speaker\":{\"id\":null,\"nameCn\":\"阿见莉爱\",\"nameJa\":\"阿見　莉愛\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E38#speaker1\",\"textCn\":\"侵扰别人的地盘这种\\n不美的行为，我才不会去做。\\n我当时只是在做自己能做的事。\",\"speaker\":{\"id\":null,\"nameCn\":\"阿见莉爱\",\"nameJa\":\"阿見　莉愛\"}}]}},{\"eventId\":1027,\"sectionId\":502725,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502725,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1013,\"charaName\":\"竜城 明日香\",\"message\":\"私も積極的に＠魔女を融通していました！＠弱者を助けるのも強者の務めですから\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C40#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E39#speaker1\"],\"eventId\":1027,\"sectionId\":502725,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"我也在积极地＠把魔女让给大家！＠帮助弱者也是强者的职责\",\"speakerName\":\"龙城明日香\",\"speakerNameJa\":\"竜城　明日香\",\"native\":{\"key\":\"502725\",\"id\":\"0\",\"type\":1,\"charaId\":1013,\"modelId\":101301,\"motion\":200,\"face\":\"mtn_ex_010.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"628b871a8abf3733a265901b70465a076fd4688af6d4495681b04324f7f60f2d\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_010.exp.json\",\"id\":101301,\"motion\":200,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"628b871a8abf3733a265901b70465a076fd4688af6d4495681b04324f7f60f2d\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C40#speaker1\",\"textCn\":\"我也在积极地＠把魔女让给大家！＠帮助弱者也是强者的职责\",\"speaker\":{\"id\":null,\"nameCn\":\"龙城明日香\",\"nameJa\":\"竜城　明日香\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E39#speaker1\",\"textCn\":\"我也在积极地＠把魔女让给大家！＠帮助弱者也是强者的职责\",\"speaker\":{\"id\":null,\"nameCn\":\"龙城明日香\",\"nameJa\":\"竜城　明日香\"}}]}},{\"eventId\":1027,\"sectionId\":502726,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502726,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":3032,\"charaName\":\"梢 麻友\",\"message\":\"すごいですね！ふたりとも＠私だったら…おろおろするだけで＠何も出来なかったと思います…\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C41#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E40#speaker1\"],\"eventId\":1027,\"sectionId\":502726,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"你们两位真厉害呢！\\n要是我的话……恐怕只会慌里慌张，\\n什么都做不了……\",\"speakerName\":\"梢麻友\",\"speakerNameJa\":\"梢　麻友\",\"native\":{\"key\":\"502726\",\"id\":\"0\",\"type\":1,\"charaId\":3032,\"modelId\":303201,\"motion\":100,\"face\":\"mtn_ex_010.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"aa2f38129ccb664426c7219846ebcb368198492e7a26265748bac1d1939dc77d\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_010.exp.json\",\"id\":303201,\"motion\":100,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"aa2f38129ccb664426c7219846ebcb368198492e7a26265748bac1d1939dc77d\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C41#speaker1\",\"textCn\":\"你们两位真厉害呢！\\n要是我的话……恐怕只会慌里慌张，\\n什么都做不了……\",\"speaker\":{\"id\":null,\"nameCn\":\"梢麻友\",\"nameJa\":\"梢　麻友\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E40#speaker1\",\"textCn\":\"你们两位真厉害呢！\\n要是我的话……恐怕只会慌里慌张，\\n什么都做不了……\",\"speaker\":{\"id\":null,\"nameCn\":\"梢麻友\",\"nameJa\":\"梢　麻友\"}}]}},{\"eventId\":1027,\"sectionId\":502727,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502727,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":3009,\"charaName\":\"胡桃 まなか\",\"message\":\"阿見先輩のは、そんなに＠褒められたものじゃありませんよ＠よくわかってなかっただけです\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C42#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E41#speaker1\"],\"eventId\":1027,\"sectionId\":502727,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"阿见学姐可没有\\n那么值得夸奖哦。\\n她只是没弄清楚情况而已。\",\"speakerName\":\"胡桃爱香\",\"speakerNameJa\":\"胡桃　まなか\",\"native\":{\"key\":\"502727\",\"id\":\"0\",\"type\":1,\"charaId\":3009,\"modelId\":300901,\"motion\":200,\"face\":\"mtn_ex_030.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"0942c46e0a1b93dd41fd14b5f3f0f859fee736333eac6bdb8e968a062a539940\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_030.exp.json\",\"id\":300901,\"motion\":200,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"0942c46e0a1b93dd41fd14b5f3f0f859fee736333eac6bdb8e968a062a539940\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C42#speaker1\",\"textCn\":\"阿见学姐可没有\\n那么值得夸奖哦。\\n她只是没弄清楚情况而已。\",\"speaker\":{\"id\":null,\"nameCn\":\"胡桃爱香\",\"nameJa\":\"胡桃　まなか\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E41#speaker1\",\"textCn\":\"阿见学姐可没有\\n那么值得夸奖哦。\\n她只是没弄清楚情况而已。\",\"speaker\":{\"id\":null,\"nameCn\":\"胡桃爱香\",\"nameJa\":\"胡桃　まなか\"}}]}},{\"eventId\":1027,\"sectionId\":502729,\"policy\":\"original-current-section-fixed-atom\",\"sourceSection\":{\"sectionId\":502729,\"eventId\":1027,\"questType\":\"ACCOMPLISH\",\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"charaId\":1016,\"message\":\"あれから、１年か…＠たった１年だが良くも悪くも＠様々なものが変わってしまったな\"},\"atom\":{\"sourceIds\":[\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C44#speaker1\",\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E43#speaker1\"],\"eventId\":1027,\"sectionId\":502729,\"parameter\":\"ACCOMPLISHTYPE=CHALLENGE\",\"textCn\":\"从那以后已经一年了吗……＠虽然仅仅一年，但无论好坏＠许多事情都已经改变了\",\"speakerName\":\"和泉十七夜\",\"speakerNameJa\":\"和泉　十七夜\",\"native\":{\"key\":\"502729\",\"id\":\"0\",\"type\":1,\"charaId\":1016,\"modelId\":101601,\"motion\":200,\"face\":\"mtn_ex_000.exp.json\",\"outfitId\":\"01\",\"oneShotSha256\":\"6b961b98a7e63180ebf7f3496150509fde7dcc6d2b74e4c4c4d498713f78f775\",\"resourcesComplete\":true,\"sourceActor\":{\"cheek\":0,\"eyeClose\":0,\"face\":\"mtn_ex_000.exp.json\",\"id\":101601,\"motion\":200,\"pos\":1,\"posY\":0,\"soulGem\":1,\"tear\":0},\"oneShot\":{\"sha256\":\"6b961b98a7e63180ebf7f3496150509fde7dcc6d2b74e4c4c4d498713f78f775\"}},\"sourceRecords\":[{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|Sheet3!C44#speaker1\",\"textCn\":\"从那以后已经一年了吗……＠虽然仅仅一年，但无论好坏＠许多事情都已经改变了\",\"speaker\":{\"id\":null,\"nameCn\":\"和泉十七夜\",\"nameJa\":\"和泉　十七夜\"}},{\"stableId\":\"XLSX_SELECTION|quest-serifu-collection|爬塔活动!E43#speaker1\",\"textCn\":\"从那以后已经一年了吗……＠虽然仅仅一年，但无论好坏＠许多事情都已经改变了\",\"speaker\":{\"id\":null,\"nameCn\":\"和泉十七夜\",\"nameJa\":\"和泉　十七夜\"}}]}}]}");
  return scoped=(function(_,Backbone,common,ajaxControl,cmd,pageTemp,css,QuestListPartsView,ClearAnimationView,completeAnimationsView,questCommonCss,questUtil,AccomplishSelectionContract,cnAtomsText){var naviArr,normalQuestNum,challengeQuestNum,normalSectionList,challengeSectionList,questMode,viewSectionList,viewQuestBattleList,pageJson,eventMaster,pageView,currentSectionId=null,currentSelectionAtom=null,cnAccomplishCatalog=JSON.parse(cnAtomsText),clearCnt=null,PageView=Backbone.View.extend({events:function(){var evtObj={};return evtObj[common.cgti+" #helpBtn"]=this.helpPopup,evtObj[common.cgti+" .missionBtn"]=this.missionToggle,evtObj[common.cgti+" #schedulePopBtn"]=this.rewardPopup,evtObj},initialize:function(options){this.template=_.template(pageTemp),this.createDom()},render:function(){var pageModel=ajaxControl.getPageJson();return pageModel.questMode=questMode,pageModel.clearCnt=clearCnt,pageModel.eventId=eventMaster.eventId,pageModel.shopId=eventMaster.shopId,this.$el.html(this.template(pageModel)),this},createDom:function(){common.setGlobalView(),common.content.append(this.render().el),this.createView()},createView:function(){QuestListPartsView.prototype.parentView=this,QuestListPartsView.prototype.template=_.template($("#QuestListParts").text());var filterFlag=!(QuestListPartsView.prototype.tagName="div"),flgmntNode=common.doc.createDocumentFragment(),firstView=null;_.each(viewQuestBattleList,function(model,index){model.missionRewardCode=common.itemSet(model.questBattle.missionRewardCode),model.chestColor=model.missionRewardCode.chestColor;var view=new QuestListPartsView({model:model});filterFlag?(model.canPlay=!1,common.accomplishDebug&&(model.canPlay=!0,common.addClass(view.el,"canPlay"))):(model.canPlay=!0,common.addClass(view.el,"canPlay"),firstView=view,filterFlag=!0),model.questBattle.bossFlag&&common.addClass(view.el,"typeBoss"),view.el.dataset.scrollHash=model.questBattleId,flgmntNode.appendChild(view.render().el)}),common.doc.querySelector("#scrollOuter .scrollInner").appendChild(flgmntNode),common.doc.querySelector("#scrollOuter .quest")?(common.scrollSet("scrollOuter","scrollInner"),common.scrollMemory&&(common.forceScrollPreset("scrollOuter","scrollInner",common.scrollMemory,!0),common.scrollMemory=null)):common.addClass(common.doc.querySelector("#scrollOuter .allClear"),"show");var currentSection,gaugeHeight=clearCnt/("normal"==questMode?normalQuestNum:challengeQuestNum)*100;common.doc.querySelector("#gauge").style.height=gaugeHeight+"%",currentSection=0<viewSectionList.length?_.find(viewSectionList,function(sectionModel){return sectionModel.sectionId==firstView.model.questBattle.sectionId}):challengeSectionList[challengeSectionList.length-1],currentSelectionAtom=AccomplishSelectionContract.select(currentSection.section,eventMaster.eventId,cnAccomplishCatalog,firstView,questMode,!firstView&&!viewSectionList.length&&clearCnt===challengeQuestNum,pageJson),common.doc.querySelector("#charaName").innerText=currentSelectionAtom?currentSelectionAtom.speakerName:currentSection.section.charaName,common.doc.querySelector("#charaSerif").innerHTML=(currentSelectionAtom?currentSelectionAtom.textCn.replace(/\r\n|\r|\n|＠|@/g,"<br>"):currentSection.section.message.replace(/＠|@/g,"<br>")),fitAccomplishFourLines(common.doc.querySelector("#charaSerif")),currentSectionId=currentSection.sectionId,common.ready.hide()},missionToggle:function(e){if(e.preventDefault(),!common.isScrolled()){var target=common.doc.querySelector("#scrollOuter .scrollInner"),targetClass=common.doc.querySelector("#scrollOuter .scrollInner").className;-1!==targetClass.indexOf("first")?target.className="second scrollInner":-1!==targetClass.indexOf("second")&&(target.className="first scrollInner")}},helpPopup:function(e){if(e.preventDefault(),!common.isScrolled()){common.eventFirstNavi(naviArr,eventMaster.eventId,"accomplish",function(){},!0)}},rewardPopup:function(e){if(e.preventDefault(),!common.isScrolled()){var _popTimer=null;preloadImage("image_web/event/accomplish/"+eventMaster.eventId+"/reward_list.png").done(function(){var image=this;new common.PopupClass({popupType:"typeB",exClass:"rewardPopup"},$("#ScheduleTemp").text()).init(function(){_popTimer=setInterval(function(){_popTimer&&clearInterval(_popTimer),_popTimer=null,this.$("#popScrollInner img:first").height(image.height),common.scrollSet("popScrollOuter","popScrollInner"),common.scrollRefresh(null,null,!0)},500)})})}},modelSend:function(e){if(!pageJson.offlineAccomplishSelection.enemyDetail)throw Error("accomplish_selection_read_only");var sectionId=e.currentTarget.parentNode.querySelector(".params .sectionId").dataset.sectionid,questBattleId=e.currentTarget.parentNode.querySelector(".params .questBattleId").dataset.questbattleid,sectionModel=_.find(viewSectionList,function(model){return model.sectionId==Number(sectionId)});return sectionModel.questBattle=_.find(viewQuestBattleList,function(model){return model.questBattleId==Number(questBattleId)}),sectionModel.nextPage="#/EventAccomplishEnemyDetail",common.EventAccomplishEnemyDetail=pageJson.questBattlePreviewJsonMap[questBattleId],sectionModel}}),_init=function(){common.setStyle(css+questCommonCss),pageJson=ajaxControl.getPageJson();if(!pageJson.offlineAccomplishSelection.selectionReady){common.setGlobalView();var notice=common.doc.createElement("div");notice.id="EventAccomplishSelectionNotice",notice.textContent=pageJson.offlineAccomplishSelection.message,common.content.append(notice),common.ready.hide();return}pageView=new PageView;var itemId="EVENT_ACCOMPLISH_"+eventMaster.eventId+"_EXCHANGE_1",itemModel=common.storage.userItemList.findWhere({itemId:itemId}),itemNum=itemModel?itemModel.toJSON().quantity:0;if(common.doc.querySelector("#itemNum").textContent=itemNum,!pageJson.offlineAccomplishSelection.readOnly&&common.clearSectionModel&&common.clearSectionModel.section.clearReward){var clearSectionModel=common.clearSectionModel.section,clearAnim=ClearAnimationView,chestColor=questUtil.clearRewardChestColor(clearSectionModel.clearReward),animeCallback=function(){l2Dshow(),cmd.getBaseData(common.getNativeObj())};return clearAnim.section(clearSectionModel.clearRewardCode,clearSectionModel,chestColor,function(){clearSectionModel.sectionId!=normalSectionList[normalSectionList.length-1].sectionId?clearSectionModel.sectionId!=challengeSectionList[challengeSectionList.length-1].sectionId?animeCallback():completeAnimationsView.start("challenge",animeCallback):completeAnimationsView.start("story",animeCallback)}),cmd.getBaseData(common.getNativeObj()),void(common.clearSectionModel=null)}l2Dshow(),cmd.getBaseData(common.getNativeObj())},l2Dshow=function(){if(currentSectionId){cmd.endL2d();var l2dPrm={};l2dPrm.key=currentSelectionAtom?currentSelectionAtom.native.key:String(currentSectionId),l2dPrm.type=1,l2dPrm.id="0",l2dPrm.x=246,l2dPrm.y=Math.floor(common.doc.getElementsByTagName("body")[0].offsetHeight/2),cmd.startL2d(l2dPrm)}};return{needModelIdObj:[{id:"user"},{id:"gameUser"},{id:"pieceList"},{id:"itemList"},{id:"giftList"},{id:"userItemList"},{id:"userGiftList"},{id:"userStatusList"},{id:"userCharaList"},{id:"userCardList"},{id:"userDeckList"},{id:"userDoppelList"},{id:"userLive2dList"},{id:"userFollowList"},{id:"userChapterList"},{id:"userSectionList"},{id:"userQuestBattleList"},{id:"userQuestAdventureList"}],fetch:function(){ajaxControl.pageModelGet(this.needModelIdObj)},init:function(){if(!pageJson.offlineAccomplishSelection||pageJson.offlineAccomplishSelection.schema!=="accomplish-selection-page/v1")throw Error("accomplish_selection_page_contract");if(!pageJson.offlineAccomplishSelection.selectionReady)return _init();common.EventAccomplishEnemyDetail=null,naviArr=["navi_01","navi_02","navi_03"],normalQuestNum=parseInt(eventMaster.viewParameterMap.NORMAL_QUEST_COUNT),challengeQuestNum=parseInt(eventMaster.viewParameterMap.CHALLENGE_QUEST_COUNT),common.userEventAccomplishQuestBattleList=pageJson.userEventAccomplishQuestBattleList,common.userEventAccomplish=pageJson.userEventAccomplish,common.userEventAccomplishCharaArr={},_.each(pageJson.userEventAccomplishCharaList,function(charaModel){common.userEventAccomplishCharaArr[charaModel.charaId]=charaModel}),normalSectionList=_.filter(pageJson.userSectionList,function(sectionModel){return"ACCOMPLISHTYPE=NORMAL"==sectionModel.section.parameter}),challengeSectionList=_.filter(pageJson.userSectionList,function(sectionModel){return"ACCOMPLISHTYPE=CHALLENGE"==sectionModel.section.parameter}),normalSectionList.sort(function(a,b){return a.sectionId<b.sectionId?-1:a.sectionId>b.sectionId?1:0}),challengeSectionList.sort(function(a,b){return a.sectionId<b.sectionId?-1:a.sectionId>b.sectionId?1:0}),function(){var notClearSectionArr=_.filter(normalSectionList,function(sectionModel){return 0==sectionModel.cleared});questMode=0<notClearSectionArr.length?"normal":"challenge",common.accomplishDebug&&(questMode=common.accomplishDebug),common.eventAccomplishQuestMode=questMode}(),function(){var sectionList="normal"==questMode?normalSectionList:challengeSectionList,_sectionList=[];_.each(sectionList,function(sectionModel){sectionModel.cleared&&!common.accomplishDebug||(_sectionList.push(sectionModel),0)}),viewSectionList=_sectionList}(),function(){var questBattleList=pageJson.userQuestBattleList;questBattleList.sort(function(a,b){return a.questBattleId<b.questBattleId?-1:a.questBattleId>b.questBattleId?1:0});var viewCnt=0,cnt=0;viewQuestBattleList=_.filter(questBattleList,function(model){var eventFlag=model.questBattle.eventId==eventMaster.eventId,modeFlag=!1;if(eventFlag&&(viewCnt++,!model.cleared||common.accomplishDebug)){var pickUpCnt=common.accomplishDebug?999:10;if(cnt<pickUpCnt){cnt++;var sectionModel=_.find(viewSectionList,function(_sectionModel){return model.questBattle.sectionId==_sectionModel.sectionId});if(sectionModel){var sectionMode=sectionModel.section.parameter.split("=")[1].toLowerCase();modeFlag=sectionMode==questMode;var viewBattleCnt="normal"==sectionMode?viewCnt:viewCnt-normalQuestNum;model.questTitle="BATTLE "+viewBattleCnt,model.accomplishType=sectionMode,null==clearCnt&&(clearCnt=viewBattleCnt-1),model.questType=sectionModel.section.questType}}}return eventFlag&&modeFlag&&cnt<11||common.accomplishDebug&&eventFlag&&modeFlag}),null==clearCnt&&(clearCnt=challengeQuestNum)}();var storyId=eventMaster&&eventMaster.startStoryId?eventMaster.startStoryId:null;storyId&&!window.isLocal&&!pageJson.offlineAccomplishSelection.readOnly?function(storyId,callback){var advList=common.storage.userQuestAdventureList.toJSON(),startStoryPlay=!1,startStoryId=storyId;startStoryPlay=!0,_.each(advList,function(model){startStoryId===model.adventureId&&(startStoryPlay=!1)}),startStoryPlay?($(common.ready.target).off(),$(common.ready.target).on("webkitAnimationEnd",function(){cmd.changeBg("web_black.jpg"),$(common.ready.target).off(),$(common.ready.target).on("webkitAnimationEnd",function(e){"readyFadeOut"==e.originalEvent.animationName&&(common.ready.target.className="")});var prm={adventureId:String(startStoryId)};ajaxControl.ajaxPost(common.linkList.userQuestAdventureRegist,prm,callback)}),common.ready.target.classList.contains("preNativeFadeIn")||common.addClass(common.ready.target,"preNativeFadeIn"),$(common.ready.target).trigger("webkitAnimationEnd")):callback()}(storyId,function(res){res?(common.responseSetStorage(res),$("#commandDiv").on("nativeCallback",function(e,res){$("#commandDiv").off(),cmd.setWebView(!0),common.tapBlock(!1),common.androidKeyStop=!1,cmd.changeBg(eventMaster.viewParameterMap.BG_IMG+".ExportJson"),cmd.startBgm(eventMaster.viewParameterMap.BGM);common.ready.target.className="nativeFadeOut",common.eventFirstNavi(naviArr,eventMaster.eventId,"accomplish",function(){_init()})}),setTimeout(function(){cmd.setWebView(!1),cmd.startStory(storyId,{canSkip:!1,canAuto:!1,canOpenLog:!1})},500)):(cmd.changeBg(eventMaster.viewParameterMap.BG_IMG+".ExportJson"),cmd.startBgm(eventMaster.viewParameterMap.BGM),_init())}):_init()},startCommand:function(){pageJson=ajaxControl.getPageJson(),eventMaster=_.findWhere(pageJson.eventList,{eventType:"ACCOMPLISH"})},removeCommand:function(){currentSelectionAtom=null,cmd.endL2d()},remove:function(callback){pageView&&(pageView.trigger("removeView"),pageView.remove()),naviArr=[],challengeQuestNum=normalQuestNum=currentSectionId=clearCnt=viewQuestBattleList=viewSectionList=questMode=challengeSectionList=normalSectionList=eventMaster=pageJson=null,callback()}}}).apply(null,a);
 }
 // Gate the existing formation page's battle button only for the 1027 preparation contract.
 // Use its documented #nextPageBtn/route: other editions and ordinary decks remain unchanged.
 function bindPreparation(common){
  if(typeof window==='undefined'||!window.document||!window.addEventListener||window.__magia1027Prep)return;
  var doc=window.document,attr='data-magia-1027-preparation',style=doc.createElement('style');
  if(!doc.documentElement||!doc.head)return;
  function isDeck(){var m=common.questBattleModel;return window.location.hash.split('?')[0]==='#/EventAccomplishDeck'&&m&&m.questBattle&&m.questBattle.eventId===1027;}
  function sync(){if(isDeck())doc.documentElement.setAttribute(attr,'1');else doc.documentElement.removeAttribute(attr);}
  function stop(e){if(!isDeck())return;var x=e.target;while(x&&x!==doc){if(x.id==='nextPageBtn'||(x.classList&&x.classList.contains('recoveryLink'))){e.preventDefault();e.stopImmediatePropagation();return;}x=x.parentNode;}}
  style.textContent='html['+attr+'] .recoveryLink{display:none!important}html['+attr+'] #nextPageBtn{pointer-events:none!important;opacity:.70}';
  doc.head.appendChild(style);doc.addEventListener('touchend',stop,true);doc.addEventListener('click',stop,true);
  window.addEventListener('hashchange',sync,false);window.__magia1027Prep=true;sync();
 }
 var tri=null; function historicalThree(){if(!tri){var a=args.slice();a[5]="<% if(eventId!==1106){ %><style type='text/css'>\n  .normal #questWrapTitle:before\n  {\n    background: url('/magica/resource/image_web/event/accomplish/<%= eventId %>/title_story.png') left top no-repeat;\n  }\n\n  .normal .quest\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_quest_n.png\") left top no-repeat;\n  }\n\n  .challenge #questWrapTitle:before\n  {\n    background: url('/magica/resource/image_web/event/accomplish/<%= eventId %>/title_challenge.png') left top no-repeat;\n  }\n\n  .challenge .quest\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_quest_c.png\") left top no-repeat;\n  }\n\n  .normal .quest.typeBoss,\n  .challenge .quest.typeBoss\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_quest_boss.png\") left top no-repeat;\n  }\n\n  .normal .quest.typeBoss:before,\n  .challenge .quest.typeBoss:before\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/icon_boss.png\") left top no-repeat;\n  }\n\n  .normal .gauge .cnt\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_current_num_n.png\") left top no-repeat;\n  }\n\n  .challenge .gauge .cnt\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/bg_current_num_c.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt0\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_0.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt1\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_1.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt2\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_2.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt3\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_3.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt4\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_4.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt5\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_5.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt6\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_6.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt7\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_7.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt8\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_8.png\") left top no-repeat;\n  }\n\n  .normal .cnt .cnt9\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_n_9.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt0\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_0.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt1\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_1.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt2\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_2.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt3\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_3.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt4\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_4.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt5\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_5.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt6\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_6.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt7\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_7.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt8\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_8.png\") left top no-repeat;\n  }\n\n  .challenge .cnt .cnt9\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/current_num_c_9.png\") left top no-repeat;\n  }\n\n  .normal .gauge\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_n_t.png\") left top no-repeat,\n      url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_n_b.png\") left bottom no-repeat,\n      url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_n_c.png\") left top repeat-y;\n  }\n\n  .challenge .gauge\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_c_t.png\") left top no-repeat,\n      url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_c_b.png\") left bottom no-repeat,\n      url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/progress_gauge_c_c.png\") left top repeat-y;\n  }\n\n  #gaugeWrap:before\n  {\n    background: url(\"/magica/resource/image_web/event/accomplish/<%= eventId %>/icon_complete.png\") left top no-repeat;\n  }\n\n</style><% }else{ %><style type=\"text/css\">\n #EventAccomplishTop #gaugeWrap{background:rgba(27,36,63,.75);border-radius:4px}\n #EventAccomplishTop #gauge{background-color:#af73d4;border-top:2px solid #fff}\n #EventAccomplishTop .gauge .cnt{background-color:#352644;color:#fff;min-width:35px;text-align:center;border-radius:5px;line-height:25px}\n #EventAccomplishTop .gauge .cnt span{display:inline;color:#fff;font:bold 18px/25px sans-serif}\n #EventAccomplishTop #questWrapTitle,#EventAccomplishTop .quest:not(.clear) .questTitle,#EventAccomplishTop #eventLogo .common_title{color:white;background-color:#403653;border-radius:4px;padding:2px 6px}\n </style><% } %>\n<div id='EventAccomplishTop'>\n  <div id=\"eventLogo\"><% if(eventId!==1106){ %><img src=\"/magica/resource/image_web/event/accomplish/<%= eventId %>/logo.png\" alt=\"\"><% }else{ %><span class=\"common_title\"><%- eventList[0].name %></span><% } %></div>\n  <div id=\"historicalProgress\" role=\"status\" style=\"position:absolute;bottom:173px;left:4%;max-width:36%;font-size:14px;line-height:18px;pointer-events:none\"><%- offlineHistoricalAccomplish.notice %></div>\n  <div class=\"charaSerif\">\n    <span id='charaName' class=\"charaName\"></span>\n    <p id='charaSerif' class=\"serifFont\"></p>\n  </div>\n  <div id='gaugeWrap' class='<%= questMode%>'>\n    <div class='gaugeInner'>\n      <div id='gauge' class='gauge'>\n        <div class='cnt'> <% _.forEach(String(clearCnt).split(''),function(txt){ %> <span class='cnt<%= txt %>'><% if(eventId===1106){ %><%- txt %><% } %></span> <% }) %> </div>\n      </div>\n    </div>\n  </div>\n  <span class=\"btn sb_gold_01 se_tabs missionBtn TE\"><span class=\"b_screen\"></span>任务</span>\n  <div id='questWrap' class='commonFrame2 <%= questMode%>'>\n    <h2 id='questWrapTitle' class=''><% if(eventId===1106){ %><%= questMode==='normal'?'剧情关卡':'挑战关卡' %><% } %></h2>\n    <div id=\"scrollOuter\">\n      <div class=\"scrollInner first\">\n        <div class='allClear'></div>\n      </div>\n    </div>\n  </div>\n</div>\n<!--  -->\n\n<!-- クエストパーツ -->\n<script type=\"text/template\" id=\"QuestListParts\"> <%=\"<% var mission1 = (model.missionStatus1 === 'CLEARED') ? 'cleared' : null %\\>\"%>\n\t<%=\"<% var mission2 = (model.missionStatus2 === 'CLEARED') ? 'cleared' : null %\\>\"%>\n\t<%=\"<% var mission3 = (model.missionStatus3 === 'CLEARED') ? 'cleared' : null %\\>\"%>\n\n\t<%=\"<% var questState = (model.cleared) ? 'clear' : 'new' %\\>\"%>\n\t<%=\"<%     questState = (mission1 && mission2 && mission3) ? 'comp' : questState %\\>\"%>\n\n\t<%=\"<% var questConsumeType = model.questBattle.consumeType %\\>\"%>\n\n\t<p class=\"pointFrame apFrame\">\n\t\t消耗 AP<span><%=\"<%= model.questBattle.ap %\\>\"%></span>\n\t</p>\n\n\t<p class=\"pointFrame difficultyFrame\">\n\t\t难度 <span><%=\"<%= model.questBattle.difficulty %\\>\"%></span>\n\t</p>\n\n\t<span class='questState <%=\"<%= questState %\\>\"%>'></span>\n\t<div class=\"firstView\">\n\t\t<span class=\"questTitle c_white\"><%=\"<%= model.questTitle %\\>\"%></span>\n\t\t<ul class=\"mission\">\n\t\t\t<li class='<%=\"<%= mission1 %\\>\"%>'></li>\n\t\t\t<li class='<%=\"<%= mission2 %\\>\"%>'></li>\n\t\t\t<li class='<%=\"<%= mission3 %\\>\"%>'></li>\n\t\t</ul>\n\t</div>\n\n\t<ul class=\"secondView\">\n\t\t<li class='<%=\"<%= mission1 %\\>\"%>'><%=\"<%= model.questBattle.missionMaster1.description %\\>\"%></li>\n\t\t<li class='<%=\"<%= mission2 %\\>\"%>'><%=\"<%= model.questBattle.missionMaster2.description %\\>\"%></li>\n\t\t<li class='<%=\"<%= mission3 %\\>\"%>'><%=\"<%= model.questBattle.missionMaster3.description %\\>\"%></li>\n\t</ul>\n\n\t<span class=\"treasure\">\n\t\t<%=\"<% if(questState === 'comp') { %\\>\"%>\n\t\t\t<%=\"<% var itemCode = model.missionRewardCode.itemCode.toLowerCase(); %\\>\"%>\n\t\t\t<div class=\"title clear\"></div>\n\t\t\t<%=\"<% if(itemCode.indexOf('gift') !== -1) { %\\>\"%>\n\t\t\t\t<img data-nativeimgkey='<%=\"<%= itemCode %\\>\"%>' data-src='resource/image_native/gift/<%=\"<%= itemCode %\\>\"%>.png' class=\"itemImg\">\n\t\t\t<%=\"<% } else if(itemCode.indexOf('event') !== -1) { %\\>\"%>\n\t\t\t\t<img class=\"itemImg\" src='/magica/resource/image_web/item/event/<%=\"<%= itemCode %\\>\"%>.png' alt=''>\n\t\t\t<%=\"<% } else { %\\>\"%>\n\t\t\t\t<img class=\"itemImg\" src='/magica/resource/image_web/item/main/<%=\"<%= itemCode %\\>\"%>.png' alt=''>\n\n\t\t\t<%=\"<% } %\\>\"%>\n\t\t<%=\"<% } else { %\\>\"%>\n\t\t\t<div class=\"title\"></div>\n\t\t\t<img class=\"treasureImg\" src='/magica/resource/image_web/common/treasure/<%=\"<%= model.chestColor.toLowerCase() %\\>\"%>.png' alt=''>\n\t\t<%=\"<% } %\\>\"%>\n\t</span>\n\n\t<span aria-disabled=\"true\" style=\"pointer-events:none\"></span>\n\n\t<span class=\"params\">\n\t\t<span class=\"sectionId\" data-sectionid='<%=\"<%= model.questBattle.sectionId %\\>\"%>'></span>\n\t\t<span class=\"questType\" data-questtype='<%=\"<%= model.questType %\\>\"%>'></span>\n\t\t<span class=\"questBattleId\" data-questbattleid='<%=\"<%= model.questBattleId %\\>\"%>'></span>\n\t</span>\n</script>\n";tri=(function(g, D, b, r, f, E, F, u, G, B, H, I)
{

  // Original Wings menu: the three photographs identify individual active quests, not whole sections.
  var wings1042Active = {"5042021":[504202,5,1,"504202-1",3007,"保澄 雫",30072,"保澄雫","以羽翼的身份战斗，我已经渐渐习惯了。\n不过，他们给我的这些东西……\n究竟是做什么用的呢？",null],"5042033":[504203,12,3,"504203-3",3046,"観鳥 令",30463,"观鸟令","郁美现在大概和雫在一起吧。\n我也得准备起来了。",null],"5042042":[504204,16,2,null,3007,"保澄 雫",30072,"保澄雫","我满心疑问，看什么都觉得可疑……\n以前从来没这样过。\n明明从来没有，可是……","504204-2"]};
  function wings1042Display(u,first,event,mode,completed){
    if(!u||!u.section||!first||!first.model||!event||event.eventId!==1042||event.eventType!=="ACCOMPLISH"||mode!=="normal")return null;
    var s=u.section,f=first.model,q=f.questBattle,r=wings1042Active[f.questBattleId];
    if(!Array.isArray(r)||!q||f.questBattleId!==q.questBattleId||q.eventId!==1042||q.sectionId!==r[0]||q.sectionIndex!==r[2]||(q.startStory==null?null:q.startStory)!==r[3]||(q.endStory==null?null:q.endStory)!==r[9]||
       q.questBattleType!=="NORMAL"||q.bossFlag!==false||u.sectionId!==r[0]||s.sectionId!==r[0]||s.eventId!==1042||completed!==r[1]||
       u.cleared!==false||f.cleared!==false||f.clearCount!=null&&f.clearCount!==0||f.canPlay!==true||typeof u.userId!=="string"||!u.userId||u.userId!==f.userId||
       f.sectionId!=null&&f.sectionId!==r[0]||f.eventId!=null&&f.eventId!==1042||u.eventId!=null&&u.eventId!==1042||
       s.questType!=="ACCOMPLISH"||s.parameter!=="ACCOMPLISHTYPE=NORMAL"||s.genericIndex!==1||s.title!=="踏破イベント-ストーリー"||
       s.openDate!=="2018/11/12 15:10:00"||s.charaId!==r[4]||s.charaName!==r[5]||s.defaultCardId!==r[6]||Object.prototype.hasOwnProperty.call(s,"message"))return null;
    return {name:r[7],html:r[8].split("\n").join("<br>")};
  }
  // The retained native page keeps the final challenge section after clearing all rows.
  // 1085/1106: registered JP end line. 1042: accept an explicitly surviving last-section JP/CN message only; no inferred text from clears alone.
  function archivedEnd50(page,event,mode,last){
    var id=event&&event.eventId, ends={1042:['2018/11/19 16:00:00','2018/11/26 14:59:59',504230],1085:['2020/01/27 17:00:00','2020/02/07 14:59:59',508520],1106:['2020/07/27 17:00:00','2020/08/07 14:59:59',510620]}, bound=ends[id];
    var wings=id===1042,early=wings&&page.offlineHistoricalAccomplish&&page.offlineHistoricalAccomplish.retainedFirstHalfEnd===504220,normalCount=wings?25:20,challengeCount=wings&&!early?100:50;
    if(early)bound=['2018/11/12 17:00:00','2018/11/19 15:59:59',504220];
    if(!bound||event.eventType!=='ACCOMPLISH'||mode!=='challenge'||!last||!last.section||last.sectionId!==bound[2]||!page.gameUser)return null;
    var cap=page.offlineHistoricalAccomplish,uid=page.gameUser.userId,s=last.section,rule=workbookAccomplishRules[last.sectionId],time=page.currentTime;
    if(typeof uid!=='string'||!uid||last.userId!==uid||typeof time!=='string'||time<bound[0]||time>bound[1]||!cap||cap.eventId!==id||
       cap.schema!=='historical-accomplish-native-display/v1'||cap.ownedProgress!==true||cap.stageBeforeSecondHalf!==(early===true)||
       cap.nextQuestId!==null||cap.clearedNormal!==normalCount||cap.clearedChallenge!==challengeCount||!rule||!Array.isArray(page.userSectionList)||page.userSectionList.length!==(normalCount+challengeCount)/5||
       !Array.isArray(page.userQuestBattleList)||page.userQuestBattleList.length!==normalCount+challengeCount)return null;
    var ss={},qq={},base=bound[2]-(10+challengeCount/5);
    if(page.userSectionList.some(function(r){
      if(!r||!r.section||r.userId!==uid||r.cleared!==true||r.eventId!=null&&r.eventId!==id)return true;
      var v=r.section,i=r.sectionId-base;
      if(!Number.isInteger(i)||!(i>=1&&i<=normalCount/5||i>=11&&i<=10+challengeCount/5)||ss[i]||v.eventId!==id||v.sectionId!==r.sectionId||v.questType!=='ACCOMPLISH'||v.parameter!=='ACCOMPLISHTYPE='+(i<=normalCount/5?'NORMAL':'CHALLENGE'))return true;
      ss[i]=true;return false;
    })||page.userQuestBattleList.some(function(r){
      if(!r||!r.questBattle||r.cleared!==true||r.userId!==uid||r.eventId!=null&&r.eventId!==id)return true;
      var v=r.questBattle,i=v.sectionIndex;
      if(!ss[v.sectionId-base]||r.sectionId!=null&&r.sectionId!==v.sectionId||v.eventId!==id||!Number.isInteger(i)||i<1||i>5||v.questBattleId!==v.sectionId*10+i||r.questBattleId!==v.questBattleId||qq[v.questBattleId])return true;
      qq[v.questBattleId]=true;return false;
    }))return null;
    var member=page.userEventAccomplish;
    if(member&&(member.userId!==uid||member.eventId!==id)||['userEventAccomplishCharaList','userEventAccomplishQuestBattleList'].some(function(k){
      var rows=page[k];return rows!=null&&(!Array.isArray(rows)||rows.some(function(v){
        return !v||v.userId!==uid||v.eventId!==id||k==='userEventAccomplishQuestBattleList'&&!qq[v.questBattleId];
      }));
    }))return null;
    if(s.sectionId!==last.sectionId||s.charaId!==rule[1]||s.charaName!==rule[2]||s.title!==rule[9]||s.defaultCardId!==rule[10]||s.openDate!==rule[11]||s.genericIndex!==2||
       typeof s.message!=='string'||(wings? ![rule[3],rule[4]].some(function(v){return typeof v==='string'&&s.message.replace(/＠|@|\r\n?/g,'\n')===v;}):s.message!==(rule[12]||rule[3].replace(/\n/g,'＠'))))return null;
    return {name:rule[5],html:rule[4].split('\n').join('<br>'),key:last.sectionId};
  }
  function workbookAccomplishDisplay(e, first, event, mode, completed) {
    if (!e || !e.section || !first || !first.model || !event || event.eventType !== "ACCOMPLISH") return null;
    var s=e.section, f=first.model, q=f.questBattle, rule=workbookAccomplishRules[s.sectionId];
    if (!rule || !q || event.eventId !== rule[0] || s.eventId !== rule[0] || q.eventId !== rule[0] ||
        e.sectionId !== s.sectionId || q.sectionId !== s.sectionId || f.questBattleId !== q.questBattleId ||
        s.questType !== "ACCOMPLISH" || s.parameter !== rule[6] || "ACCOMPLISHTYPE="+mode.toUpperCase() !== rule[6] ||
        s.charaId !== rule[1] || s.charaName !== rule[2] || s.title !== rule[9] ||
        s.defaultCardId !== rule[10] || s.openDate !== rule[11]) return null;
    var i=rule[8].indexOf(q.questBattleId);
    if (i < 0 || q.sectionIndex !== i+1 || completed+1 !== rule[7]+i) return null;
    function lines(t) { return t.replace(/\r\n?|\n|＠|@|<br\s*\/?>/ig, ""); }
    if (Object.prototype.hasOwnProperty.call(s,"message") &&
       (typeof s.message !== "string" || (lines(s.message)!==lines(rule[3]) && (typeof rule[12]!=="string" || lines(s.message)!==lines(rule[12]))))) return null;
    return {name:rule[5],html:rule[4].split(/\r\n?|\n/).map(function(t){
      return t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}).join("<br>")};
  }
  var workbookAccomplishRules = {"504201":[1042,3007,"保澄 雫","今がちょうど良い機会\nまた手伝いをしながら探そう\n私が居られるところを…","现在正是个好机会。\n再一边帮忙，一边寻找吧，\n寻找能让我容身的地方……","保澄雫","ACCOMPLISHTYPE=NORMAL",1,[5042011,5042012,5042013,5042014,5042015],"踏破イベント-ストーリー",30072,"2018/11/12 15:10:00"],"504205":[1042,3053,"牧野 郁美","うん、これでいい…\nこれで良かった…\nだってわたし、魔法少女だから…","嗯，这样就好……\n这样就对了……\n因为我，是魔法少女啊……","牧野郁美","ACCOMPLISHTYPE=NORMAL",21,[5042051,5042052,5042053,5042054,5042055],"踏破イベント-ストーリー",30534,"2018/11/12 15:10:00"],"504211":[1042,3053,"牧野 郁美","新入りのみんな、準備はいーい？\n私たち羽根のお約束を\nみんなで復唱するよぉ〜","新来的各位，准备好了吗～？\n我们羽翼要遵守的约定，\n大家一起跟着念哦～","牧野郁美","ACCOMPLISHTYPE=CHALLENGE",1,[5042111,5042112,5042113,5042114,5042115],"踏破イベント-チャレンジ",30534,"2018/11/12 15:10:00"],"504212":[1042,1006,"梓 みふゆ","【マギウスと交わす９の約束】その１\n羽根たちで一致団結して、\n魔法少女にとっての未来の翼になろう","【与玛吉斯定下的九项约定】第一条\n羽翼们要团结一致，\n成为魔法少女迈向未来的羽翼。","梓美冬","ACCOMPLISHTYPE=CHALLENGE",6,[5042121,5042122,5042123,5042124,5042125],"踏破イベント-チャレンジ",10064,"2018/11/12 15:10:00"],"504213":[1042,3046,"観鳥 令","【マギウスと交わす９の約束】その２\n不用意に自分たちがしている事を\n誰かに話さないようにしよう","【与玛吉斯定下的九项约定】第二条\n我们正在做的事，\n不要随随便便就告诉别人。","观鸟令","ACCOMPLISHTYPE=CHALLENGE",11,[5042131,5042132,5042133,5042134,5042135],"踏破イベント-チャレンジ",30463,"2018/11/12 15:10:00"],"504214":[1042,1018,"天音 月夜","【マギウスと交わす９の約束】その３\n勧誘対象は魔女化を知ってる人だけ\n勧誘したい場合は白羽根に相談しよう","【与玛吉斯定下的九项约定】第三条\n只招募已经知道魔女化的人，\n想要招募谁时，先和白羽商量。","天音月夜","ACCOMPLISHTYPE=CHALLENGE",16,[5042141,5042142,5042143,5042144,5042145],"踏破イベント-チャレンジ",10184,"2018/11/12 15:10:00"],"504215":[1042,3053,"牧野 郁美","【マギウスと交わす９の約束】その４\n仲間内でも姿を見られてはいけません\n素性がバレる行動は控えよう","【与玛吉斯定下的九项约定】第四条\n即使是同伴，也不许让对方看到自己的样貌。\n避免做出会暴露身份的行为。","牧野郁美","ACCOMPLISHTYPE=CHALLENGE",21,[5042151,5042152,5042153,5042154,5042155],"踏破イベント-チャレンジ",30534,"2018/11/12 15:10:00"],"504216":[1042,1019,"天音 月咲","【マギウスと交わす９の約束】その５\n私生活に支障を来す場合は\n無理はせずに相談するようにしよう","【与玛吉斯定下的九项约定】第五条\n如果影响到了个人生活，\n不要勉强，要找人商量。","天音月咲","ACCOMPLISHTYPE=CHALLENGE",26,[5042161,5042162,5042163,5042164,5042165],"踏破イベント-チャレンジ",10193,"2018/11/12 15:10:00"],"504217":[1042,3053,"牧野 郁美","【マギウスと交わす９の約束】その６\n割り当てられた仕事は\n２人以上で必ず行うようにしよう","【与玛吉斯定下的九项约定】第六条\n分配下来的工作，\n一定要由两人以上一起完成。","牧野郁美","ACCOMPLISHTYPE=CHALLENGE",31,[5042171,5042172,5042173,5042174,5042175],"踏破イベント-チャレンジ",30534,"2018/11/12 15:10:00"],"504218":[1042,3046,"観鳥 令","【マギウスと交わす９の約束】その７\nグリーフシードはマギウスの翼で回収\n浄化は最低限に留めよう","【与玛吉斯定下的九项约定】第七条\n悲叹之种由玛吉斯之翼回收，\n净化只维持最低限度。","观鸟令","ACCOMPLISHTYPE=CHALLENGE",36,[5042181,5042182,5042183,5042184,5042185],"踏破イベント-チャレンジ",30463,"2018/11/12 15:10:00"],"504219":[1042,1018,"天音 月夜","【マギウスと交わす９の約束】その８\n魔女とウワサは解放への大切な材料\n他の魔法少女に譲らないようにしよう","【与玛吉斯定下的九项约定】第八条\n魔女和谣是通往解放的重要材料，\n不要让给其他魔法少女。","天音月夜","ACCOMPLISHTYPE=CHALLENGE",41,[5042191,5042192,5042193,5042194,5042195],"踏破イベント-チャレンジ",10184,"2018/11/12 15:10:00"],"504220":[1042,1006,"梓 みふゆ","【マギウスと交わす９の約束】その９\n羽根になった時の希望を忘れるな\n2度目の奇跡があると信じ続けよう","【与玛吉斯定下的九项约定】第九条\n不要忘记成为羽翼时怀抱的希望，\n要始终相信还会有第二次奇迹。","梓美冬","ACCOMPLISHTYPE=CHALLENGE",46,[5042201,5042202,5042203,5042204,5042205],"踏破イベント-チャレンジ",10064,"2018/11/12 15:10:00"],"504221":[1042,3046,"観鳥 令","約束の復唱も終わったしアドバイス\nなるべく広報誌やメルマガを読んで\n情報を仕入れておくことを勧めるよ","约定也复述完了，再给大家个建议。\n尽量多看看宣传刊物和电子刊物，\n提前了解些信息，会有帮助哦。","观鸟令","ACCOMPLISHTYPE=CHALLENGE",51,[5042211,5042212,5042213,5042214,5042215],"踏破イベント-チャレンジ",30463,"2018/11/19 15:10:00"],"504222":[1042,3053,"牧野 郁美","人気記事は「今日のネコ日記」だよね\n令ちゃんは学校新聞の使い回しって\n言うけど、くみは好きだなぁ〜","最受欢迎的栏目是《每日一猫》呢。\n小令说那是把校报上的内容拿来再用，\n不过郁美很喜欢哦～","牧野郁美","ACCOMPLISHTYPE=CHALLENGE",56,[5042221,5042222,5042223,5042224,5042225],"踏破イベント-チャレンジ",30534,"2018/11/19 15:10:00"],"504223":[1042,1008,"アリナ・グレイ","役立つレポートは今週のMVPだヨネ\nチーム毎に羽根たちの動きが分かるし\nマギウス的にはスコアを付け易いワケ","有用的报道，还得是《本周MVP》呢。\n各个小队的羽翼们都在做什么，一看就懂，\n玛吉斯打起分来也方便嘛。","阿莉娜·格雷","ACCOMPLISHTYPE=CHALLENGE",61,[5042231,5042232,5042233,5042234,5042235],"踏破イベント-チャレンジ",10084,"2018/11/19 15:10:00"],"504224":[1042,1018,"天音 月夜","みふゆさんのフィットネスメソッドは\n素敵なスタイルを作りたい女の子は\n必読でございますよ！","《美冬健身法》，\n想要塑造好身材的女孩子，\n一定要读一读哦！","天音月夜","ACCOMPLISHTYPE=CHALLENGE",66,[5042241,5042242,5042243,5042244,5042245],"踏破イベント-チャレンジ",10184,"2018/11/19 15:10:00"],"504225":[1042,1019,"天音 月咲","ウチはやっぱりフェザークックかな\nみんなのレシピが分かって面白いし\n実際に役立てる時だってあるんだよ","我还是喜欢《羽翼厨房》吧。\n能看到大家的食谱，很有趣，\n有时候还真能派上用场呢。","天音月咲","ACCOMPLISHTYPE=CHALLENGE",71,[5042251,5042252,5042253,5042254,5042255],"踏破イベント-チャレンジ",10193,"2018/11/19 15:10:00"],"504226":[1042,1006,"梓 みふゆ","羽根の目安箱には目を通してみますよ\n今日は…MVPでマギウスの著書を\nもらっても売るしかない…か…","我也来看看《羽翼意见箱》吧。\n今天是……“就算拿MVP得到玛吉斯的著作，\n也只能卖掉”……吗……","梓美冬","ACCOMPLISHTYPE=CHALLENGE",76,[5042261,5042262,5042263,5042264,5042265],"踏破イベント-チャレンジ",10064,"2018/11/19 15:10:00"],"504227":[1042,1018,"天音 月夜","あ、最新記事はこちらでございますね\n“闇夜に消えた”マギウスAと幹部A\n噂の…この記事は何でございますか！？","啊，最新的报道在这里呢。\n“消失在暗夜里”的玛吉斯A与干部A，\n传闻中的……这篇报道是怎么回事！？","天音月夜","ACCOMPLISHTYPE=CHALLENGE",81,[5042271,5042272,5042273,5042274,5042275],"踏破イベント-チャレンジ",10184,"2018/11/19 15:10:00"],"504228":[1042,1006,"梓 みふゆ","ワタシは闇夜になんて消えてません！\nアリナのモデルになっただけです！\n変な見出しを書いて…もう！令さん！？","我才没有消失在什么暗夜里！\n只是给阿莉娜当了模特而已！\n竟然写这种奇怪的标题……真是的！令小姐！？","梓美冬","ACCOMPLISHTYPE=CHALLENGE",86,[5042281,5042282,5042283,5042284,5042285],"踏破イベント-チャレンジ",10064,"2018/11/19 15:10:00"],"504229":[1042,3046,"観鳥 令","まさか、下書きが見つかって\nあんなに怒られるとは思わなかったよ\nはぁ…冗談でもやるもんじゃないね","真没想到，草稿被发现以后，\n会被骂得那么厉害。\n唉……就算是开玩笑，也不该那么做啊。","观鸟令","ACCOMPLISHTYPE=CHALLENGE",91,[5042291,5042292,5042293,5042294,5042295],"踏破イベント-チャレンジ",30463,"2018/11/19 15:10:00"],"504230":[1042,3053,"牧野 郁美","最後は怒られたけど、くみは\nみんなにいろんな話ができてよかったよ\nこれからよろしくねっ♪","虽然最后被骂了一顿，\n但能和大家聊这么多事，郁美很开心哦。\n以后也请多关照啦♪","牧野郁美","ACCOMPLISHTYPE=CHALLENGE",96,[5042301,5042302,5042303,5042304,5042305],"踏破イベント-チャレンジ",30534,"2018/11/19 15:10:00"],"508501":[1085,3021,"鈴鹿 さくや","夜が…怖い…\nどうせ今日も…あの夢を…","夜晚……好可怕……\n反正今天也会……做那个梦……","铃鹿朔夜","ACCOMPLISHTYPE=NORMAL",1,[5085011,5085012,5085013,5085014,5085015],"踏破イベント-ストーリー",30212,"2020/01/27 15:10:00"],"508511":[1085,3044,"智珠 らんか","さくや、ゲーセン行っても\nレースゲーばっかやるんだよな\n競走好きすぎ","朔夜啊，就算去了游戏厅，\n也只顾着玩赛车游戏。\n也太爱竞速了吧。","智珠兰华","ACCOMPLISHTYPE=CHALLENGE",1,[5085111,5085112,5085113,5085114,5085115],"踏破イベント-チャレンジ",30443,"2020/01/27 15:10:00"],"508512":[1085,3044,"智珠 らんか","最近はすっかり元気だな\nさくやはやっぱ、ああじゃねぇと","最近已经完全恢复精神了啊。\n朔夜嘛，果然还是那样才对。","智珠兰华","ACCOMPLISHTYPE=CHALLENGE",6,[5085121,5085122,5085123,5085124,5085125],"踏破イベント-チャレンジ",30443,"2020/01/27 15:10:00"],"508513":[1085,1022,"煌里 ひかる","さくやさんはすごいっす！\n馬のひかるより速く走れるっす！\n馬の立場危うしっす！","朔夜小姐好厉害啊！\n竟然比身为马的光跑得还快！\n马的地位要不保啦！","煌里光","ACCOMPLISHTYPE=CHALLENGE",11,[5085131,5085132,5085133,5085134,5085135],"踏破イベント-チャレンジ",10224,"2020/01/27 15:10:00"],"508514":[1085,1022,"煌里 ひかる","一時期は元気なかったっすけど\n最近は元気になって\nひかると走ってくれるっす","有一阵子是没什么精神，\n不过最近又有活力了，\n还会陪光一起跑步呢。","煌里光","ACCOMPLISHTYPE=CHALLENGE",16,[5085141,5085142,5085143,5085144,5085145],"踏破イベント-チャレンジ",10224,"2020/01/27 15:10:00"],"508515":[1085,1041,"リヴィア・メディロス","さくやのことは調整屋の力で\nどうにかできたかもしれへんけど\nそれはあの子のためにならへんしね","朔夜的事，靠调整屋的力量，\n或许也有办法处理，\n可那样对那孩子并没有好处呀。","莉薇娅·梅黛洛斯","ACCOMPLISHTYPE=CHALLENGE",21,[5085151,5085152,5085153,5085154,5085155],"踏破イベント-チャレンジ",10414,"2020/01/27 15:10:00"],"508516":[1085,1026,"広江 ちはる","涼子ちゃん、めちゃくちゃだし\n誤解されることもあるけど\nいい子だよっ！だから臭くない！","凉子有时很乱来，\n也会被人误会，\n可她是个好孩子哦！所以一点也不臭！","广江千春","ACCOMPLISHTYPE=CHALLENGE",26,[5085161,5085162,5085163,5085164,5085165],"踏破イベント-チャレンジ",10264,"2020/01/27 15:10:00"],"508517":[1085,1026,"広江 ちはる","今まで学校は皆勤賞だったのに\n助けに行くからって学校\nサボっちゃった！すごいよねっ！","明明之前上学一直是全勤，\n却说要去救人，\n就这么逃课了！好厉害呀！","广江千春","ACCOMPLISHTYPE=CHALLENGE",31,[5085171,5085172,5085173,5085174,5085175],"踏破イベント-チャレンジ",10264,"2020/01/27 15:10:00"],"508518":[1085,1027,"土岐 すなお","涼子さん、協力するためと言って\n転校してくれました\n思い切りの良さ、羨ましいです","凉子小姐说为了帮忙，\n特地转学过来了。\n真羡慕她那份果断。","土岐沙绪","ACCOMPLISHTYPE=CHALLENGE",36,[5085181,5085182,5085183,5085184,5085185],"踏破イベント-チャレンジ",10274,"2020/01/27 15:10:00"],"508519":[1085,1027,"土岐 すなお","一度、ボロボロになって帰ってきた\nことがあったのですが\n大切なものが守れたと嬉しそうでした","有一次，她回来的时候，\n浑身都狼狈不堪，\n但她说保护了重要的东西，看起来很高兴。","土岐沙绪","ACCOMPLISHTYPE=CHALLENGE",41,[5085191,5085192,5085193,5085194,5085195],"踏破イベント-チャレンジ",10274,"2020/01/27 15:10:00"],"508520":[1085,1017,"八雲 みたま","涼子ちゃんはね\nきっと、いつかとんでもないこと\nやってくれるわよ〜","凉子呀，\n总有一天，一定会做出\n什么不得了的事哦～","八云御魂","ACCOMPLISHTYPE=CHALLENGE",46,[5085201,5085202,5085203,5085204,5085205],"踏破イベント-チャレンジ",10174,"2020/01/27 15:10:00","涼子ちゃんはね＠きっと、いつかとんでもないこと＠やってくれるわよ～"],"510611":[1106,2501,"巴 マミ","このウォーターパークで…\n何かが起きているみたいね","这座水上乐园里……\n好像发生了什么事呢。","巴麻美","ACCOMPLISHTYPE=CHALLENGE",1,[5106111,5106112,5106113,5106114,5106115],"踏破イベント-チャレンジ",25014,"2020/07/27 15:10:00"],"510612":[1106,2501,"巴 マミ","まだ、謎は解けていないわ\n少しずつ先へ進みましょう","谜团还没有解开呢。\n我们一点一点往前走吧。","巴麻美","ACCOMPLISHTYPE=CHALLENGE",6,[5106121,5106122,5106123,5106124,5106125],"踏破イベント-チャレンジ",25014,"2020/07/27 15:10:00"],"510613":[1106,2501,"巴 マミ","いったいどこまで行けば\n本当のことがわかるのかしら…","到底还要走到哪里，\n才能知道真相呢……","巴麻美","ACCOMPLISHTYPE=CHALLENGE",11,[5106131,5106132,5106133,5106134,5106135],"踏破イベント-チャレンジ",25014,"2020/07/27 15:10:00"],"510614":[1106,2007,"百江 なぎさ","急ぐのです！\n早くしないと危険が危ないのです！","快点呀！\n再不快点，危险就要危险了！","百江渚","ACCOMPLISHTYPE=CHALLENGE",16,[5106141,5106142,5106143,5106144,5106145],"踏破イベント-チャレンジ",20074,"2020/07/27 15:10:00"],"510615":[1106,2300,"暁美 ほむら","か、鹿目さんは…\nいったいどこに…？","鹿、鹿目同学……\n到底在哪里……？","晓美焰","ACCOMPLISHTYPE=CHALLENGE",21,[5106151,5106152,5106153,5106154,5106155],"踏破イベント-チャレンジ",23004,"2020/07/27 15:10:00"],"510616":[1106,2004,"美樹 さやか","なんでプールに来ただけで\nこんな大騒ぎになってるわけ…？","明明只是来游个泳，\n怎么就闹成这样了……？","美树沙耶香","ACCOMPLISHTYPE=CHALLENGE",26,[5106161,5106162,5106163,5106164,5106165],"踏破イベント-チャレンジ",20044,"2020/07/27 15:10:00"],"510617":[1106,2001,"鹿目 まどか","少しずつだけど先に進んでるみたい\nがんばろうね！","虽然一点一点的，不过好像在往前走呢。\n一起加油吧！","鹿目圆","ACCOMPLISHTYPE=CHALLENGE",31,[5106171,5106172,5106173,5106174,5106175],"踏破イベント-チャレンジ",20014,"2020/07/27 15:10:00"],"510618":[1106,2600,"佐倉 杏子","そろそろ食いモンを補給しないと\n電池が切れちまう…","差不多该补充点吃的了，\n不然可就要没电了……","佐仓杏子","ACCOMPLISHTYPE=CHALLENGE",36,[5106181,5106182,5106183,5106184,5106185],"踏破イベント-チャレンジ",26004,"2020/07/27 15:10:00"],"510619":[1106,2501,"巴 マミ","あとひと息で全プール制覇ね\nみんな、がんばって！","再加把劲，就能玩遍所有泳池了。\n大家，加油！","巴麻美","ACCOMPLISHTYPE=CHALLENGE",41,[5106191,5106192,5106193,5106194,5106195],"踏破イベント-チャレンジ",25014,"2020/07/27 15:10:00"],"510620":[1106,2501,"巴 マミ","ここまで来たんですもの\n最後まで一気に駆け抜けましょう！","都已经走到这里了，\n就一口气冲到最后吧！","巴麻美","ACCOMPLISHTYPE=CHALLENGE",46,[5106201,5106202,5106203,5106204,5106205],"踏破イベント-チャレンジ",25014,"2020/07/27 15:10:00"],"508502":[1085,3058,"南津 涼子","じっとしてらんねぇ！\nなんとかしてぇ！","我坐不住了！\n得想办法才行！","南津凉子","ACCOMPLISHTYPE=NORMAL",6,[5085021,5085022,5085023,5085024,5085025],"踏破イベント-ストーリー",30584,"2020/01/27 15:10:00"],"508503":[1085,3021,"鈴鹿 さくや","これ以上くるようなら…\nその時は…","要是再靠近的话……\n到时候……","铃鹿朔夜","ACCOMPLISHTYPE=NORMAL",11,[5085031,5085032,5085033,5085034,5085035],"踏破イベント-ストーリー",30212,"2020/01/27 15:10:00"],"508504":[1085,3058,"南津 涼子","やっとわかった…\nあたしにできることは…\n証明すること…！","终于明白了……\n我能做的……\n就是证明……！","南津凉子","ACCOMPLISHTYPE=NORMAL",16,[5085041,5085042,5085043,5085044,5085045],"踏破イベント-ストーリー",30584,"2020/01/27 15:10:00"],"510601":[1106,2005,"巴 マミ","最高のプール日和ね！\nみんな、はしゃぎすぎちゃダメよ","今天真是去泳池的好天气呢！\n大家可别玩得太疯了哦。","巴麻美","ACCOMPLISHTYPE=NORMAL",1,[5106011,5106012,5106013,5106014,5106015],"踏破イベント-ストーリー",20054,"2020/07/27 15:10:00"],"510602":[1106,2005,"巴 マミ","なんだか…\n雲行きが怪しくなってきたわね","总觉得……\n情况开始有些不对劲了呢。","巴麻美","ACCOMPLISHTYPE=NORMAL",6,[5106021,5106022,5106023,5106024,5106025],"踏破イベント-ストーリー",20054,"2020/07/27 15:10:00"],"510603":[1106,2005,"巴 マミ","この魔力…いったい…\n何が起きているというの？","这股魔力……究竟……\n到底发生了什么？","巴麻美","ACCOMPLISHTYPE=NORMAL",11,[5106031,5106032,5106033,5106034,5106035],"踏破イベント-ストーリー",20054,"2020/07/27 15:10:00"],"510604":[1106,2005,"巴 マミ","さあ…\n時間が迫ってきたわよ","好了……\n时间快到了哦。","巴麻美","ACCOMPLISHTYPE=NORMAL",16,[5106041,5106042,5106043,5106044,5106045],"踏破イベント-ストーリー",20054,"2020/07/27 15:10:00"]};
  var v, w = null,
    x, y, l, h, m, q, t, p = null,
    k, c, z, J = D.View.extend(
    {
      events: function()
      {
        var a = {};
        a[b.cgti + " #helpBtn"] = this.helpPopup;
        a[b.cgti + " .missionBtn"] = this.missionToggle;
        a[b.cgti + " #schedulePopBtn"] = this.rewardPopup;
        return a
      },
      initialize: function(a)
      {
        this.template = g.template(E);
        this.createDom()
      },
      render: function()
      {
        var a = r.getPageJson();
        a.questMode = m;
        a.clearCnt = p;
        a.eventId = c.eventId;
        a.shopId = c.shopId;
        this.$el.html(this.template(a));
        return this
      },
      createDom: function()
      {
        b.setGlobalView();
        b.content.append(this.render().el);
        this.createView()
      },
      createView: function()
      {
        u.prototype.parentView = this;
        u.prototype.template = g.template($("#QuestListParts").text());
        u.prototype.tagName = "div";
        var a = !1,
          d = b.doc.createDocumentFragment(),
          n = null;
        g.each(t, function(e, c)
        {
          e.missionRewardCode = b.itemSet(e.questBattle.missionRewardCode);
          e.chestColor = e.missionRewardCode.chestColor;
          c = new u(
          {
            model: e
          });
          a ? (e.canPlay = !1, false && (e.canPlay = !0, b.addClass(c.el, "canPlay"))) : (e.canPlay = !0, b.addClass(c.el, "canPlay"), n = c, a = !0);
          e.questBattle.bossFlag && b.addClass(c.el, "typeBoss");
          c.el.dataset.scrollHash = e.questBattleId;
          d.appendChild(c.render().el)
        });
        b.doc.querySelector("#scrollOuter .scrollInner").appendChild(d);
        b.doc.querySelector("#scrollOuter .quest") ? (b.scrollSet("scrollOuter", "scrollInner"), b.scrollMemory && (b.forceScrollPreset("scrollOuter", "scrollInner", b.scrollMemory, !0), b.scrollMemory = null)) : b.addClass(b.doc.querySelector("#scrollOuter .allClear"), "show");
        var e = p / ("normal" == m ? x : y) * 100;
        if(!n)p=("normal"===m?k.offlineHistoricalAccomplish.clearedNormal:k.offlineHistoricalAccomplish.clearedChallenge);
        b.doc.querySelector("#gauge").style.height = ((p/("normal"===m?x:y))*100) + "%";
        if(!n){var end50=archivedEnd50(k,c,m,h[h.length-1]);w=end50?end50.key:null;if(!w)f.endL2d();b.doc.querySelector("#charaName").innerText=end50?end50.name:"";b.doc.querySelector("#charaSerif").innerHTML=end50?end50.html:"";b.ready.hide();return;}
        e = 0 < q.length ? g.find(q, function(a)
        {
          return a.sectionId == n.model.questBattle.sectionId
        }) : h[h.length - 1];
        var wd = workbookAccomplishDisplay(e,n,c,m,p) || wings1042Display(e,n,c,m,p);
        var original=e.section.message,poster=e.sectionId===510601 && n.model.questBattleId===5106011 && e.section.charaId===2005 && e.section.charaName==="巴 マミ" && !Object.prototype.hasOwnProperty.call(e.section,"message");
        var linked=!!wd||poster||typeof original==="string"&&original.trim()!=="";
        b.doc.querySelector("#charaName").innerText=wd?wd.name:poster?"巴麻美":linked?e.section.charaName:"";
        var box=b.doc.querySelector("#charaSerif");
        if(wd)box.innerHTML=wd.html;else if(poster)box.innerHTML="今天真是去泳池的好天气呢！<br>大家可别玩得太疯了哦。";
        else if(linked)box.innerHTML=original.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/＠|@|\r?\n/g,"<br>");
        else {box.innerHTML="";b.doc.querySelector("#historicalProgress").innerText="原始资料未保留本段选关台词。";}
        if(c.eventId===1042||c.eventId===1085)fitAccomplishFourLines(box);
        w=linked?e.sectionId:null;if(!w)f.endL2d();
        b.ready.hide()
      },
      missionToggle: function(a)
      {
        a.preventDefault();
        if (!b.isScrolled())
        {
          a = b.doc.querySelector("#scrollOuter .scrollInner");
          var d = b.doc.querySelector("#scrollOuter .scrollInner").className; - 1 !== d.indexOf("first") ? a.className = "second scrollInner" : -1 !== d.indexOf("second") && (a.className = "first scrollInner")
        }
      },
      helpPopup: function(a)
      {
        a.preventDefault();
        b.isScrolled() || b.eventFirstNavi(v, c.eventId, "accomplish", function() {}, !0)
      },
      rewardPopup: function(a)
      {
        a.preventDefault();
        if (!b.isScrolled())
        {
          var d = function()
          {
            setTimeout(function()
            {
              b.scrollSet("popScrollOuter", "popScrollInner");
              b.scrollRefresh(null, null, !0)
            }, 500)
          };
          a = new Image;
          a.src = "/magica/resource/image_web/event/accomplish/" + c.eventId + "/reward_list.png";
          a.onload = function()
          {
            new b.PopupClass(
            {
              popupType: "typeB",
              exClass: "rewardPopup"
            }, $("#ScheduleTemp").text(), d)
          }
        }
      },
      modelSend: function(a)
      {
        throw Error("historical_accomplish_selection_only");
        var d = a.currentTarget.parentNode.querySelector(".params .sectionId").dataset.sectionid,
          c = a.currentTarget.parentNode.querySelector(".params .questBattleId").dataset.questbattleid;
        a = g.find(q, function(a)
        {
          return a.sectionId == Number(d)
        });
        a.questBattle = g.find(t, function(a)
        {
          return a.questBattleId == Number(c)
        });
        console.log(a.questBattle);
        a.nextPage = "#/EventAccomplishEnemyDetail";
        b.EventAccomplishEnemyDetail = k.questBattlePreviewJsonMap[c];
        return a
      }
    }),
    A = function()
    {
      b.setStyle(F + H);
      k = r.getPageJson();
      z = new J;
      C(); f.getBaseData(b.getNativeObj());
    },
    K = function()
    {
      l = g.filter(k.userSectionList, function(a)
      {
        return "ACCOMPLISHTYPE=NORMAL" == a.section.parameter
      });
      h = g.filter(k.userSectionList, function(a)
      {
        return "ACCOMPLISHTYPE=CHALLENGE" == a.section.parameter
      });
      l.sort(function(a, b)
      {
        return a.sectionId < b.sectionId ? -1 : a.sectionId > b.sectionId ? 1 : 0
      });
      h.sort(function(a, b)
      {
        return a.sectionId < b.sectionId ? -1 : a.sectionId > b.sectionId ? 1 : 0
      });
      console.log("normalSectionList:", l);
      console.log("challengeSectionList:", h)
    },
    L = function()
    {
      m = 0 < g.filter(l, function(a)
      {
        return 0 == a.cleared
      }).length ? "normal" : "challenge";
      // Archived selection mode uses progression, not developer forcing.
      b.eventAccomplishQuestMode = m;
      console.log("questMode:", m)
    },
    M = function()
    {
      var a = k.userQuestBattleList;
      a.sort(function(a, b)
      {
        return a.questBattleId < b.questBattleId ? -1 : a.questBattleId > b.questBattleId ? 1 : 0
      });
      var d = 0,
        n = 0;
      t = g.filter(a, function(a)
      {
        var e = a.questBattle.eventId == c.eventId,
          f = !1;
        if (e && (d++, (!a.cleared || false) && n < (false ? 999 : 10)))
        {
          n++;
          var h = g.find(q, function(b)
          {
            return a.questBattle.sectionId == b.sectionId
          });
          if (h)
          {
            var k = h.section.parameter.split("=")[1].toLowerCase(),
              f = k == m ? !0 : !1,
              l = "normal" == k ? d : d - x;
            a.questTitle = "战斗 " + l;
            a.accomplishType = k;
            null == p && (p = l - 1);
            a.questType = h.section.questType
          }
        }
        return e && f && 11 > n || false && e && f
      });
      null == p && (p = "normal"===m?k.offlineHistoricalAccomplish.clearedNormal:k.offlineHistoricalAccomplish.clearedChallenge);
      console.log("pickUpViewQuestBattleList", t)
    },
    N = function()
    {
      var a = [],
        c = 0;
      g.each("normal" == m ? l : h, function(d)
      {
        if (!d.cleared || false) a.push(d),
          c++
      });
      console.log("pickUpViewSectionList:", a);
      q = a
    },
    O = function(a, c)
    {
      var d = b.storage.userQuestAdventureList.toJSON(),
        e = !1,
        e = !0;
      g.each(d, function(b)
      {
        a === b.adventureId && (e = !1)
      });
      e ? ($(b.ready.target).off(), $(b.ready.target).on("webkitAnimationEnd", function()
      {
        f.changeBg("web_black.jpg");
        $(b.ready.target).off();
        $(b.ready.target).on("webkitAnimationEnd", function(a)
        {
          "readyFadeOut" == a.originalEvent.animationName && (b.ready.target.className = "")
        });
        r.ajaxPost(b.linkList.userQuestAdventureRegist,
        {
          adventureId: String(a)
        }, c)
      }), b.ready.target.classList.contains("preNativeFadeIn") ? $(b.ready.target).trigger("webkitAnimationEnd") : b.addClass(b.ready.target, "preNativeFadeIn")) : c()
    },
    C = function()
    {
      if (w)
      {
        f.endL2d();
        var a = {};
        a.key = String(w);
        a.type = 1;
        a.id = "0";
        a.x = 246;
        a.y = 1024 === b.displayWidth ? Math.floor(b.doc.getElementsByTagName("body")[0].offsetHeight / 2) : Math.ceil(b.shortSize / 2);
        f.startL2d(a)
      }
    };
  return {
    needModelIdObj: [
    {
      id: "user"
    },
    {
      id: "gameUser"
    },
    {
      id: "pieceList"
    },
    {
      id: "itemList"
    },
    {
      id: "giftList"
    },
    {
      id: "userItemList"
    },
    {
      id: "userGiftList"
    },
    {
      id: "userStatusList"
    },
    {
      id: "userCharaList"
    },
    {
      id: "userCardList"
    },
    {
      id: "userDeckList"
    },
    {
      id: "userDoppelList"
    },
    {
      id: "userLive2dList"
    },
    {
      id: "userFollowList"
    },
    {
      id: "userChapterList"
    },
    {
      id: "userSectionList"
    },
    {
      id: "userQuestBattleList"
    },
    {
      id: "userQuestAdventureList"
    },
    {
      id: "userPatrolList"
    }],
    fetch: function()
    {
      r.pageModelGet(this.needModelIdObj)
    },
    init: function()
    {
      console.log(c);
      b.EventAccomplishEnemyDetail = null;
      v = ["navi_01", "navi_02", "navi_03"];
      x = parseInt(c.viewParameterMap.NORMAL_QUEST_COUNT);
      y = parseInt(c.viewParameterMap.CHALLENGE_QUEST_COUNT);
      b.userEventAccomplishQuestBattleList = k.userEventAccomplishQuestBattleList;
      b.userEventAccomplish = k.userEventAccomplish;
      b.userEventAccomplishCharaArr = {};
      g.each(k.userEventAccomplishCharaList, function(a)
      {
        b.userEventAccomplishCharaArr[a.charaId] = a
      });
      K();
      L();
      N();
      M();
      var a = c && c.startStoryId ? c.startStoryId : null,
        d = function(d)
        {
          d ? (b.responseSetStorage(d), $("#commandDiv").on("nativeCallback", function(a, d)
          {
            $("#commandDiv").off();
            f.setWebView(!0);
            b.tapBlock(!1);
            b.androidKeyStop = !1;
            f.changeBg(c.viewParameterMap.BG_IMG + ".ExportJson");
            f.startBgm(c.viewParameterMap.BGM);
            b.ready.target.className = "nativeFadeOut";
            b.eventFirstNavi(v, c.eventId, "accomplish", function()
            {
              A()
            })
          }), setTimeout(function()
          {
            f.setWebView(!1);
            f.startStory(a,
            {
              canAuto: !1,
              canOpenLog: !1
            })
          }, 500)) : (f.changeBg(c.viewParameterMap.BG_IMG + ".ExportJson"), f.startBgm(c.viewParameterMap.BGM), A())
        };
      a && !window.isLocal ? O(a, d) : A()
    },
    startCommand: function()
    {
      k = r.getPageJson();
      c = g.findWhere(k.eventList,
      {
        eventType: "ACCOMPLISH"
      })
    },
    removeCommand: function()
    {
      f.endL2d()
    },
    remove: function(a)
    {
      z && (z.trigger("removeView"), z.remove());
      v = [];
      y = x = w = p = t = q = m = h = l = c = k = null;
      a()
    }
  }
}).apply(null,a);}return tri;}
 // Uses the original game's dialogue bubble, background, music and oneShot native protocol.
 // Review navigation changes the displayed selection only, never the player's save.
 function howahowaView(){
  var common=args[2],cmd=args[4],node=null,host=null,cap=null,header=null,current=null,idx=-1,key=null,review=false,removed=false;
  var art='/magica/resource/image_web/event/accomplish/1019/';
  var style='#EventAccomplishTop.howa1019 .charaSerif #charaSerif{white-space:pre-line;overflow-wrap:anywhere;font-size:20px;line-height:1.22}#EventAccomplishTop.howa1019 .howapanel{position:absolute;right:2.5%;top:13%;bottom:7%;width:45%;padding:14px 20px;display:flex;flex-direction:column;gap:8px;justify-content:center;box-sizing:border-box;color:#4a3840}#EventAccomplishTop.howa1019 .howatitle{width:88%;height:46px;object-fit:contain;align-self:center}#EventAccomplishTop.howa1019 .howaStatus{font-size:17px;line-height:1.35;min-height:44px}#EventAccomplishTop.howa1019 .howaSwitch{display:flex;gap:6px}#EventAccomplishTop.howa1019 button,#EventAccomplishTop.howa1019 select{font:inherit;font-size:18px;padding:5px 10px;color:#593b50;border:1px solid #b5a08a;border-radius:8px;background:#fff7ee;min-height:36px}#EventAccomplishTop.howa1019 button:disabled{opacity:.45}#EventAccomplishTop.howa1019 .howaSelected{background:#f8dce5}#EventAccomplishTop.howa1019 [hidden]{display:none!important}#EventAccomplishTop.howa1019 select{max-width:100%;width:100%;}';
  function by(s){return node.querySelector(s);}
  function rows(){return source1019.filter(function(r){return r.mode==='normal'||r.last<=cap.challenge;});}
  function matches(r){return r&&(r.declaredComplete||r.oneShotKey==='501924'&&r.verifiedDrawableModel===100401);}
  function terminalKey(){
   if(current.kind!=='complete'||!current.completedDisplay)return null;
   var k=current.completedDisplay.oneShotKey;
   return cap.challenge===100&&k==='501930'||cap.challenge===110&&k==='501932'?k:null;
  }
  function halt(){if(key!==null){cmd.endL2d();key=null;}}
  function show(){
   var rs=rows(),r=rs[idx],manual=review,terminal=terminalKey(),saved=current.kind==='saved',usable=matches(r),jp=current.sourceMessage,srcName=current.sourceName,copyName=usable?r.cnName:'',copyText=usable?r.cn:'';
   function norm(s){return typeof s==='string'?s.replace(/[\r\n＠@]|<br\s*\/?>/gi,''):null;}
   function normName(s){return typeof s==='string'?s.replace(/[\s　]+/g,''):null;}
   if(terminal&&!manual){jp=current.completedDisplay.sourceMessage;srcName=current.completedDisplay.sourceName;}
   if((saved||terminal)&&!manual&&usable){
    if(srcName!=null&&[normName(r.jaName),normName(r.cnName)].indexOf(normName(srcName))<0){usable=false;copyName='';copyText='';}
    else if(jp!=null&&[norm(r.ja),norm(r.cn)].indexOf(norm(jp))<0){
     copyText=typeof jp==='string'?jp.replace(/\r\n?|＠|@|<br\s*\/?>/gi,'\n'):'';if(!copyText){usable=false;copyName='';}
    }
   }
   var mode=r?r.mode:'normal';
   by('.howatitle').src=art+(mode==='normal'?'title_story.png':'title_challenge.png');
   by('.howatitle').alt=mode==='normal'?'剧情关卡':'挑战关卡';by('#charaName').textContent=copyName;by('#charaSerif').textContent=copyText;
   var title=current.kind==='phaseOpening'?'前段已通关 · 后段首组选关（挑战第 101 关）':current.kind==='opening'?'初次进入 · 剧情 第 1 关':saved?'当前存档 · '+(current.mode==='normal'?'剧情':'挑战')+' 第 '+current.ordinal+' 关':current.kind==='complete'?'当前存档 · 本期关卡已全部通关':'当前存档的关卡进度不完整';
   by('.howaStatus').textContent=manual?'台词回看 · '+(mode==='normal'?'剧情':'挑战')+' 第 '+r.first+'–'+r.last+' 关':title;
   by('.howaNote').textContent=manual?'只回看选关演出，不解锁关卡。':current.kind==='unresolved'?'保留原存档，可回看已收录的台词。':'选关演出已恢复；此页不启动战斗。';
   by('[data-h="review"]').hidden=manual;by('[data-h="back"]').hidden=!manual;by('[data-h="ranges"]').hidden=!manual;by('.howaSwitch').hidden=!manual;
   by('[data-h="normal"]').className=mode==='normal'?'howaSelected':'';by('[data-h="challenge"]').className=mode==='challenge'?'howaSelected':'';
   if(manual){var select=by('select');select.textContent='';
    rs.forEach(function(x,i){if(x.mode!==mode)return;var o=common.doc.createElement('option');o.value=String(i);o.textContent=x.first+'–'+x.last+' 关　'+x.cnName;select.appendChild(o);});select.value=String(idx);}
   if(!usable){halt();return;}
   if(key!==r.oneShotKey){cmd.endL2d();key=r.oneShotKey;cmd.startL2d({key:key,type:1,id:'0',x:246,y:common.displayWidth===1024?Math.floor(common.doc.getElementsByTagName('body')[0].offsetHeight/2):Math.ceil(common.shortSize/2)});}
  }
  function reset(){review=false;idx=rows().findIndex(function(r){return terminalKey()?r.oneShotKey===terminalKey()&&r.mode==='challenge'&&r.last===cap.challenge:r.mode===current.mode&&r.first<=current.ordinal&&current.ordinal<=r.last;});show();}
  function go(ev){if(removed)return;var v=ev.target.getAttribute('data-h');if(!v)return;
    if(ev.type==='change'){if(v!=='ranges'||!review)return;var n=Number(ev.target.value);if(Number.isInteger(n)&&rows()[n]&&idx>=0&&rows()[n].mode===rows()[idx].mode){idx=n;show();}return;}
    if(v==='back'){reset();return;}
    if(v==='review'){review=true;if(idx<0)idx=0;show();return;}
    if(review&&(v==='normal'||v==='challenge')){idx=rows().findIndex(function(r){return r.mode===v;});show();}
  }
  return {startCommand:function(){var p=ajax.getPageJson();cap=p.offlineHowahowa;header=p.eventList[0];current=cap.current;},init:function(){
    removed=false;common.setStyle(args[6]+args[10]+style);common.setGlobalView();node=common.doc.createElement('div');node.setAttribute('id','EventAccomplishTop');node.className='howa1019';
    node.innerHTML='<div id="eventLogo"><img src="'+art+'logo.png" alt="无忧少女要努力！"></div><div class="charaSerif"><span id="charaName" class="charaName"></span><p id="charaSerif" class="serifFont"></p></div><div class="howapanel commonFrame2"><img class="howatitle" alt=""><strong class="howaStatus"></strong><div class="howaSwitch"><button type="button" data-h="normal">剧情</button><button type="button" data-h="challenge">挑战</button></div><select aria-label="回看的关段" data-h="ranges"></select><small class="howaNote"></small><button type="button" data-h="review">选关台词回看</button><button type="button" data-h="back">返回当前进度</button></div>';
    host=common.doc.createElement('div');host.appendChild(node);common.content.append(host);node.addEventListener('click',go);node.addEventListener('change',go);
    cmd.changeBg(header.viewParameterMap.BG_IMG+'.ExportJson');cmd.startBgm(header.viewParameterMap.BGM);reset();cmd.getBaseData(common.getNativeObj());common.ready.hide();
  },removeCommand:halt,remove:function(done){removed=true;halt();if(node){node.removeEventListener('click',go);node.removeEventListener('change',go);if(host&&host.parentNode)host.parentNode.removeChild(host);}host=null;node=null;if(done)done();}};
 }
 var result=Object.create(stock);
 result.startCommand=function(){var p=ajax.getPageJson(),c=p&&p.offlineAccomplishSelection;
   active=(p&&p.offlineHowahowa&&p.offlineHowahowa.schema==='howahowa-native-display/1'&&p.offlineHowahowa.readOnly===true&&p.offlineHowahowa.eventId===1019&&p.offlineHowahowa.normal===50&&(p.offlineHowahowa.challenge===100||p.offlineHowahowa.challenge===110)&&p.offlineHowahowa.current&&p.eventList&&p.eventList.length===1&&p.eventList[0].eventId===1019&&p.eventList[0].eventType==='ACCOMPLISH')?howahowaView():(c&&c.schema==='accomplish-selection-page/v1'&&c.eventId===1027&&c.readOnly===true&&(p.eventList||[]).some(function(e){return e.eventId===1027&&e.eventType==='ACCOMPLISH';}))?historical():(p&&p.offlineHistoricalAccomplish&&p.offlineHistoricalAccomplish.schema==='historical-accomplish-native-display/v1'&&p.offlineHistoricalAccomplish.selectionOnly===true&&[1042,1085,1106].indexOf(p.offlineHistoricalAccomplish.eventId)!==-1&&(p.eventList||[]).length===1&&p.eventList[0].eventId===p.offlineHistoricalAccomplish.eventId&&p.eventList[0].eventType==='ACCOMPLISH')?historicalThree():stock;
   if(active===scoped&&c&&c.eventId===1027&&c.deck&&c.battleStart===false)bindPreparation(args[2]);
   return active.startCommand.apply(active,arguments);};
 result.init=function(){return active.init.apply(active,arguments);};
 result.removeCommand=function(){return active.removeCommand.apply(active,arguments);};
 result.remove=function(){var last=active;active=stock;return last.remove.apply(last,arguments);};return result;
});
