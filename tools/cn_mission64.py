# SPDX-License-Identifier: GPL-3.0-only
"""Connect event 1006 to CN92 using the Android arena-mission store and pages."""
from cn_web_v17 import once
from cn_result62 import _CONTROLS
from cn_web_v26 import touch_guard483


# The engine validates the original match, request and candy selections before
# issuing a reservation. Keep that exact identity when it becomes a paid fight.
_API = r""" function mission64(p){
   return mirror32(p)&&p.recoveryKind==='ARENA_MISSION'&&p.questBattleId===undefined&&
     !p.scene0StoryOnly&&!p.tutorialPreparation&&!p.eventKind50&&p.arenaBattleType==='EVENT'&&
     typeof p.userQuestBattleResultId==='string'&&p.userQuestBattleResultId.startsWith('offline-arena-mission-')&&
     Number.isSafeInteger(p.stageId)&&catalog.arenaMission.stages.some(x=>x.eventId===1006&&x.stageId===p.stageId)&&
     typeof p.opponentUserId==='string'&&p.opponentUserId.startsWith('offline-am1006-')&&
     typeof p.replayId==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-8[a-f0-9]{3}-[a-f0-9]{12}$/.test(p.replayId)
 }
 function missionReceipt64(body,p,uid){
   const q=body?.userQuestBattleResultList?.[0],a=body?.userArenaBattleResultList?.[0],
     e=body?.userEventArenaMissionBattleResultList?.[0],head=body?.userEventArenaMission
   return !!uid&&body?.resultCode==='success'&&body.userQuestBattleResultList?.length===1&&
     body.userArenaBattleResultList?.length===1&&body.userEventArenaMissionBattleResultList?.length===1&&
     q?.id===p.userQuestBattleResultId&&q.userId===uid&&q.battleType==='ARENA_EVENT'&&q.deckType===22&&
     q.questBattleId===undefined&&q.replayId===p.replayId&&a?.userQuestBattleResultId===q.id&&
     a.userId===uid&&a.replayId===q.replayId&&a.arenaBattleType==='EVENT'&&a.opponentUserId===p.opponentUserId&&
     e?.userQuestBattleResultId===q.id&&e.userId===uid&&e.eventId===1006&&e.stageId===p.stageId&&
     Number.isSafeInteger(e.point)&&e.point>=0&&a.point===e.point&&
     ((q.questBattleStatus==='SUCCESSFUL'&&a.arenaBattleStatus==='WIN')||
      (q.questBattleStatus==='FAILED'&&a.arenaBattleStatus==='LOSE'&&!e.point))&&
     head?.eventId===1006&&head.userId===uid&&body.gameUser?.userId===uid&&
     body.userProfile?.userId===a.opponentUserId&&body.userArenaBattle?.userId===uid&&
     body.userEventArenaMissionStageList?.filter(x=>x.userId===uid&&x.eventId===1006&&x.stageId===e.stageId).length===1
 }
 function readMission64(profile,marker48,uid){
   if(uid!==marker48.uid||marker48.quest!==undefined||profile.battleSession||profile.scene0Session)return null
   // lastScreen also validates stage progress, cancellation history, ownership
   // and agreement between the stored receipt and the last native result.
   const screen=require('./arena-mission').lastScreen(profile,catalog,Date.now())?.cnOfflineMissionResult
   if(!screen||screen.id!==marker48.id||screen.beforeStage.stageId!==marker48.stageId)return null
   const body=profile.arenaMissionLastResult,a=body.userArenaBattleResultList[0]
   const ticket={userQuestBattleResultId:screen.id,stageId:marker48.stageId,
     opponentUserId:a.opponentUserId,replayId:a.replayId}
   if(!missionReceipt64(body,ticket,uid))return null
   return {id:screen.id,kind:marker48.kind,body:JSON.stringify(body),resumed:true}
 }
"""


def _engine(web):
    path = web / 'engine.js'
    s = path.read_text(encoding='utf8')
    anchor = ' function arena59(p){'
    s = once(s, anchor, _API + anchor)
    anchor = '    function arenaTicket59(a){'
    s = once(s, anchor, """    function missionTicket64(a){
      var ar=a.arenaRecord;
      return {arenaBattleType:ar.arenaBattleType,opponentUserId:ar.opponentUserId,replayId:ar.replayId,stageId:a.stageId};
    }
""" + anchor)
    anchor = "userQuestBattleResultId:a.id,recoveryKind:'ARENA_MISSION',preparationOnly:true"
    s = once(s, anchor, '...missionTicket64(a),' + anchor)
    anchor = '...arenaTicket59(a),userQuestBattleResultId:a.id,recoveryKind:a.kind'
    s = once(s, anchor, '...(mission?missionTicket64(a):arenaTicket59(a)),userQuestBattleResultId:a.id,recoveryKind:a.kind')
    anchor = "         !r||r.id!==a.id||r.userId!==owner.userId||r.battleType!=='ARENA_EVENT'||n.battleType!=='ARENA_EVENT'||"
    s = once(s, anchor, anchor + """
         q.deckType!==22||!q.replayId||r.replayId!==q.replayId||r.deckType!==22||r.questBattleStatus!=='LOTTERY'||
         !a.arenaRecord||a.arenaRecord.userQuestBattleResultId!==a.id||a.arenaRecord.userId!==owner.userId||
         a.arenaRecord.arenaBattleType!=='EVENT'||a.arenaRecord.replayId!==q.replayId||
         !a.opponent||a.opponent.userId!==a.arenaRecord.opponentUserId||
         !a.stage||a.stage.stageId!==a.stageId||a.stage.eventId!==1006||
         !n.webData.gameUser||n.webData.gameUser.userQuestBattleResultId!==a.id||n.webData.gameUser.userId!==owner.userId||
         settlement.requestKey([a.arenaRecord])!==settlement.requestKey(n.webData.userArenaBattleResultList)||
         settlement.requestKey([e])!==settlement.requestKey(n.webData.userEventArenaMissionBattleResultList)||""")
    path.write_text(s, encoding='utf8')


def _entry(web):
    # The Android session intentionally clears ArenaTop.eventList. Project
    # only a currently admitted 1006 period, never a second ranking panel.
    engine = web / 'engine.js'
    hook = '          if(mirrorTransaction&&mirrorTransaction.changed)save(id,mirrorTransaction.profile,saved.revision);'
    engine.write_text(once(engine.read_text(encoding='utf8'), hook, """          if(mirrorName==='ArenaTop'&&!mirrorPage.body.eventArenaRanking&&!mirrorPage.body.eventArenaRankMatch&&
             arenaMission.enabled(catalog)&&arena.progress.canEnter(saved.profile.state,catalog,now())){
            var scope64=catalog.activityOverrideScope,ev64=catalog.arenaMission.event;
            if(ev64.eventId===1006&&ev64.cnOfflineArenaMission===true&&
               (scope64.mirrorSelectionId==='auto'||(scope64.mirrorSelectionId==='arena-mission:1006'&&scope64.mirrorEvent===ev64))&&
               scope64.archivalTime>=contentClock.parse(ev64.startAt)&&scope64.archivalTime<=contentClock.parse(ev64.endAt))
              mirrorPage.body.missionEntry64=ev64.shortName||ev64.name;
          }
""" + hook), encoding='utf8')

    view = web / 'js/view/arena/ArenaTopView.js'
    anchor = 'this.noEventModel={};'
    view.write_text(once(view.read_text(encoding='utf8'), anchor,
                         'this.noEventModel={mission64:a.missionEntry64};'), encoding='utf8')
    template = web / 'template/arena/ArenaTop.html'
    anchor = '<div class="enterMirror noEventMirrorBtn TE se_decide">'
    t = once(template.read_text(encoding='utf8'), anchor, """<% if(noEventModel.mission64) { %>
        <div class="enterMirror linkBtn se_decide TE" data-href="#/EventArenaMissionTop"
          style="left:3px;border-radius:50%;background:radial-gradient(#fff9ec 15%,#fbe1f3 55%,#8c508e 70%);text-align:center">
          <span class="b_screen"></span>
          <img src="/magica/resource/image_web/event/arenaMission/1006/logo.png"
            style="width:242px;height:158px;object-fit:contain;margin-top:56px;pointer-events:none">
          <div class="mb_pink" style="width:215px;margin:0 auto;font-size:19px"><%- noEventModel.mission64 %></div>
        </div>
        <% } else { %>""" + anchor)
    template.write_text(once(t, '</div><!-- noEventWrap -->', '<% } %></div><!-- noEventWrap -->'), encoding='utf8')


def _part(s, start, end, replacement):
    # Effect and callback cleanup relies on replacing a whole, unique method.
    if s.count(start) != 1 or s.count(end) != 1:
        raise ValueError('V64 arena mission page changed near ' + start[:50])
    i, j = s.index(start), s.index(end)
    if j <= i:
        raise ValueError('V64 arena mission order changed')
    return s[:i]+replacement+s[j:]


_START = """          if(!current64()||d.accepted64)return;
          var q=a?.userQuestBattleResultList?.[0], r=a?.userArenaBattleResultList?.[0],
              e=a?.userEventArenaMissionBattleResultList?.[0];
          if(!q?.id||q.battleType!=="ARENA_EVENT"||q.questBattleStatus!=="CREATED"||q.deckType!==22||
             !q.replayId||r?.replayId!==q.replayId||r.arenaBattleType!=="EVENT"||r.opponentUserId!==d.model.userId||
             r.userQuestBattleResultId!==q.id||e?.userQuestBattleResultId!==q.id||e.eventId!==1006||
             e.stageId!==b.eventArenaMissionStage.stageId||q.userId!==r.userId||q.userId!==e.userId)return failed64();
          d.accepted64=true;
          b.responseSetStorage(a);
          if(b.acpTimeCure){clearInterval(b.acpTimeCure);b.acpTimeCure=null}
          d.fade64=window.__mgMotion62(b.ready.target,"readyFadeIn",()=>{
            if(!current64())return;
            if(typeof window.__mgNativeQuest482!=="function"||typeof window.gameCommand!=="function")return failed64();
            h.changeBg("web_black.jpg");
            b.globalMenuView?.trigger("removeView");
            h.setWebView(!1);
            $("#commandDiv").on("nativeCallback.mission64",function(evt,reply){
              if(!current64()||(reply?.webData&&window.__mgCallback48?.(reply)===false))return;
              if(reply?.webData)b.responseSetStorage(reply.webData);
              d.removeView();
              location.href="#/QuestBackground";
            });
            try{
              if(h.startArena({questId:q.id,replayId:q.replayId,questLoop:false,
                resultUrl:"/magica/index.html#/EventArenaMissionResult",
                retireUrl:"/magica/index.html#/EventArenaMissionTop",tips:{type:2}})===false)failed64()
            }catch(error){failed64()}
          },()=>b.addClass(b.ready.target,"preNativeFadeIn"));
        })
      }
    },
"""


def _confirm(root):
    path = root / 'view/ArenaPartsView.js'
    s = once(path.read_text(encoding='utf8'), 'b.isScrolled() || (b.doc.getElementById("tapBlock")',
             'b.isScrolled() || b.arenaConfirmView || (b.doc.getElementById("tapBlock")')
    path.write_text(s, encoding='utf8')
    path = root / 'view/ArenaConfirmView.js'
    s = once(path.read_text(encoding='utf8'), '        var d = this;', """        var d=this,route64=location.hash;
        function current64(){return b.arenaConfirmView===d&&location.hash===route64}
        function failed64(){
          if(!current64())return;
          b.ready.target.className="";
          b.battleEnemy=null;
          h.setWebView(true);
          b.tapBlock(false);
          d.removeView();
          window.iosGame?.notice?.("镜界任务未能启动，请在首页核对出击记录。");
          location.replace("#/MyPage")
        }
        if(!current64()||route64.split("?")[0]!=="#/EventArenaMissionStage/"+b.eventArenaMissionStage?.stageId)return;
        if(window.isBrowser||typeof window.__mgNativeQuest482!=="function"||typeof window.gameCommand!=="function"){
          new b.PopupClass({title:"镜界任务",content:"当前无法进入战斗，未消耗 BP 或糖果。",closeBtnText:"确定"});
          return;
        }""")
    s = _part(s, '          b.responseSetStorage(a);', '    removeView: function()', _START)
    s = once(s, '      b.removeClass(b.doc.getElementById("curtain"), "show");',
             """      if(b.arenaConfirmView!==this)return;
      this.fade64?.();
      $("#commandDiv").off(".mission64");
      b.removeClass(b.doc.getElementById("curtain"), "show");""")
    path.write_text(s, encoding='utf8')


_INIT = """      window.__mgBeforeView47?.(a);
      l=a.questNativeResponse;
      const page=h.getPageJson(),screen=page?.cnOfflineMissionResult,
        record=l?.userQuestBattleResultList?.[0],match=l?.userArenaBattleResultList?.[0],
        event=l?.userEventArenaMissionBattleResultList?.[0],uid=a.storage.gameUser.toJSON().userId;
      a.ready.hide({afterContent62:()=>k?.revealed62()});
      if(!record?.id||record.userId!==uid||record.battleType!=="ARENA_EVENT"||record.deckType!==22||
         match?.userQuestBattleResultId!==record.id||match.arenaBattleType!=="EVENT"||
         event?.userQuestBattleResultId!==record.id||event.eventId!==1006||event.userId!==uid||
         page?.userQuestBattleResultList?.[0]?.id!==record.id||page.userProfile?.userId!==match.opponentUserId||
         !page.userProfile?.userDeck||!page.userProfile?.leaderUserCard||
         !page.eventList?.some(x=>x.eventId===1006&&x.eventType==="ARENAMISSION")||
         screen?.id!==record.id||screen.beforeStage?.stageId!==event.stageId||
         screen.beforeStage.userId!==uid||screen.beforeHeader?.userId!==uid){
        f.setWebView();window.__mgResultHome46?.();return
      }
      a.eventArenaMissionStage=screen.beforeStage;
      a.userEventArenaMission=screen.beforeHeader;
      f.startBgm("bgm03_story09");
      a.androidKeyStop=true;
      a.setStyle(n+p);
      k=new t(l)
    },
"""


# A tap fast-forwards just the current animation. The next page can only
# follow a user action and the result's own fade. No delayed navigation.
_TAPS = """toggles:function(b){
  b.preventDefault();
  if(!this.live62()||this.leaving59||a.g_popup_instance||
     (b.currentTarget?.id==="touchScreen"?this.claimScrolled35(b):a.isScrolled()))return;
  if(this.fastForward62)return this.fastForward62();
  if(!this.tapFlag)return;
  if(this.tapStep==="first")return this.introDone62(true);
  if(this.clearAnim||this.model.playedStageModel.rewardDone||!this.model.userArenaBattleResultList[0].point)
    return this.storyCheck(this.backLink);
  this.tapFlag=false;
  const count=a.doc.getElementById("leftCount"),from=this.model.eventPointObj.firstViewPoint,
    to=this.model.eventPointObj.secondPoint;
  let last=from,begin;
  const finish=()=>{
    if(this.fastForward62!==finish||!this.live62())return;
    this.fastForward62=null;
    if(count)count.textContent=to;
    if(!this.model.nowCleared)return this.storyCheck(this.backLink);
    for(const id of ["enemyBtn","mainWrap"])a.addClass(a.doc.getElementById(id),"fadeOut");
    const panel=a.doc.getElementById("stageClearWrap");
    a.addClass(a.doc.getElementById("stageClearBg"),"anim");
    a.addClass(panel,"anim");
    this.clearAnim=true;
    f.startSe(1703);
    const ready=()=>{
      if(this.fastForward62!==ready||!this.live62())return;
      this.rank62?.();
      this.fastForward62=null;
      this.tapFlag=true;
      a.addClass(a.doc.querySelector("#stageClearWrap .touch_screen"),"show");
    };
    this.fastForward62=ready;
    this.rank62=window.__mgMotion62(panel.querySelector(".textWrap"),"simpleFadeIn",ready)
  };
  const frame=now=>{
    if(this.fastForward62!==finish||!this.live62())return;
    if(begin===undefined)begin=now;
    const value=Math.max(to,from-Math.floor((now-begin)/20));
    if(last!==value){last=value;count.textContent=value;f.startSe(1007)}
    if(value===to)return finish();
    window.requestAnimationFrame(frame)
  };
  this.fastForward62=finish;
  if(!count||!window.requestAnimationFrame||from<=to)finish();
  else window.requestAnimationFrame(frame)
},"""


def _result(root):
    path = root / 'EventArenaMissionResult.js'
    s = path.read_text(encoding='utf8')
    s = once(s, '      a.oldModel = {};', '      window.__mgEventResult50?.(a);\n      a.oldModel = {};')
    s = once(s, 'strUserId: a.battleEnemy', 'strUserId:a.questNativeResponse?.userArenaBattleResultList?.[0]?.opponentUserId||a.battleEnemy')
    s = _part(s, '      a.ready.hide();', '    remove: function(b)', _INIT)
    s = once(s, '      k && k.remove();', '      if(k){const old=k;old.dispose62();old.remove()}')
    s = once(s, '      this.model = b;', '      k=this;this.model = b;')
    s = once(s, '        f.startSe(b);', '        if(c.live62()&&!c.leaving59)f.startSe(b);')
    s = once(s, '      f.setWebView()\n    },', """      f.setWebView();
      window.__mgShown47?.(this.model);
      this.inputs62()
    },""")
    s = once(s, '      this.backLink = this.model.nowCleared ? "#/EventArenaMissionTop" : "#/EventArenaMissionStage/" + this.model.playedStageModel.stageId',
             """      const route64=this.newestModel.cnOfflineMissionResult.route;
      this.backLink=route64==="home"?"#/MyPage":
        this.model.nowCleared||route64==="event"?"#/EventArenaMissionTop":"#/EventArenaMissionStage/"+this.model.playedStageModel.stageId""")
    s = _part(s, '    events: function()', '    initialize: function(b)',
              '''    events:function(){var b={};
      b[a.cgti+" #enemyClip"]=this.enemyPopup;
      b[a.cgti+" #touchScreen"]=this.toggles;
      return b
    },
''')
    controls = _CONTROLS.replace('===h', '===k').replace('if(h===this)h=null', 'if(k===this)k=null')
    controls = controls.replace('#/ArenaResult', '#/EventArenaMissionResult')
    controls = controls.replace('"resultDate","resultMirror"', '"missionWrap"').replace(',"replayBtn"]', ']')
    s = _part(s, '    toggles: function(b)', '    enemyBtnActive: function(b)', _TAPS + controls)
    s = touch_guard483(s, 'b', 'a', '#touchScreen', 'toggles:function(b)')
    path.write_text(s, encoding='utf8')


def _points(root):
    # Offline 1006 caps wins at the current stage's remaining points and
    # grants no turn, streak or difficulty multiplier.
    path = root / 'EventArenaMissionConfirm.html'
    s = _part(path.read_text(encoding='utf8'), '<% var diffBonusArr', '<div class="diffMark',
              '<div class="confirmBonus">胜利最多 100 Pt</div>\n    ')
    path.write_text(s, encoding='utf8')
    path = root / 'EventArenaMissionStage.html'
    s = _part(path.read_text(encoding='utf8'), 'userEventArenaMission.consecutiveWins > 0 &&',
              ') { %> <div class="consectiveWrap">', 'userEventArenaMission.consecutiveWins > 0')
    s = _part(s, '/7连胜</p>', '\n    </div> <% } %> <div class="userNextPointInfo">',
              '连胜</p>')
    path.write_text(s, encoding='utf8')
    path = root / 'EventArenaMissionResult.html'
    s = _part(path.read_text(encoding='utf8'), '// ボーナス関連', '%> <div id="EventArenaMissionResult"', '')
    s = once(s, 'this.model.getPoint', 'result.point')
    s = _part(s, '<ul class="resultPointTitle">', '\n      </div>\n      <div class="touch_screen">',
              '''<ul class="resultPointTitle"><li>本场获得</li></ul>
        <ul class="resultPointNums"><li><%= result.point %>Pt</li></ul>''')
    path.write_text(s, encoding='utf8')


def stage_mission64(web):
    _engine(web)
    _entry(web)
    root = web / 'js/event/arenaMission'
    _confirm(root)
    _result(root)
    _points(web / 'template/event/arenaMission')
