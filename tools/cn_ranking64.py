# SPDX-License-Identifier: GPL-3.0-only
"""Bind the offline ranking transactions to CN92's event-specific ranking views."""

from cn_web_v17 import once


# The ranking engine already owns opponent selection, points and inventory.
# Its old recovery/check only handles CREATED. A paid match must retain the
# original opponent, day and debit even across a clock or period boundary.
_PAID = """    function paidRank64(saved,id,catalog,path,params){
      var p=saved.profile,a=p.battleSession,bid=params.userQuestBattleResultId,
          owner=p.state.gameUser.userId,pre='/magica/api/quest/native/recovery/',
          abandon=path===pre+'abandon',resume=path==='/magica/api/quest/native/resume/check',
          originalKind='ORIGINAL_ARENA_RANKING',localKind='LOCAL_ARENA_RANKING',
          bad=function(){return failure('offline_recovery_state_mismatch');};
      if(!resume&&path!==pre+'check'&&!abandon)return null;
      var history=p.battleRecoveryAbandonments||[],prior=history.filter(function(x){
        return x.id===bid&&(x.recoveryKind===originalKind||x.recoveryKind===localKind);
      });
      var ranked=a&&a.phase==='LOTTERY'&&(a.kind===originalKind||a.kind===localKind);
      if(!ranked&&!(abandon&&prior.length))return null;
      if(abandon){
        if(!bid||params.confirm!==true||Object.keys(params).some(function(k){
          return ['userQuestBattleResultId','confirm','timeStamp'].indexOf(k)<0;
        }))return failure('invalid_recovery_abandon_request',400);
        if(prior.length){
          if(prior.length!==1||prior[0].status!=='ABANDONED'||prior[0].userId!==owner||
             p.state.gameUser.userQuestBattleResultId===bid||a&&a.id===bid||
             originalRanking.handlesResult(p,bid)||localRanking.handlesResult(p,bid))return bad();
          return ok({resultCode:'success',abandonedBattle:clone(prior[0])});
        }
      }
      var original=a.kind===originalKind,amount=original?0:1,
          eventId=original?a.eventId:a.localRankingEventId,
          ledger=original?p.originalArenaRanking:p.localArenaRanking,
          period=ledger&&ledger.periods&&ledger.periods[eventId],
          daily=period&&period.days&&period.days[original?a.quota&&a.quota.key:a.localRankingDay],
          q=a.record,ar=a.arenaRecord,n=a.nativeResponse,w=n&&n.webData,g=w&&w.gameUser,
          one=function(ls){return Array.isArray(ls)&&ls.length===1&&ls[0];},
          row=w&&one(w.userQuestBattleResultList),detail=w&&one(w.userArenaBattleResultList),
          req,sel=a.arenaSelection,match=period&&period.match;
      try{req=JSON.parse(a.request);}catch(ignored){}
      var prefix='offline-'+(original?'original':'local')+'-ranking-'+id+'-';
      if(!owner||p.scene0Session||typeof a.id!=='string'||a.id.indexOf(prefix)!==0||
         !/^(0|[1-9][0-9]*)$/.test(a.id.slice(prefix.length))||p.state.gameUser.userQuestBattleResultId!==a.id||
         !req||settlement.requestKey(req)!==a.request||req.arenaBattleType!=='RANKING'||
         !ledger||ledger.userId!==owner||!period||period.userId!==owner||period.eventId!==eventId||
         !daily||!Number.isSafeInteger(daily.battles)||daily.battles<1||!match||!Array.isArray(match.selections)||
         !g||g.userId!==owner||g.userQuestBattleResultId!==a.id||n.battleType!=='ARENA'||
         !q||q.id!==a.id||q.userId!==owner||q.deckType!==21||q.questBattleId!==undefined||
         q.battleType!=='ARENA'||q.questBattleStatus!=='LOTTERY'||!row||row.id!==q.id||
         row.userId!==owner||row.questBattleStatus!=='LOTTERY'||row.battleType!==q.battleType||
         row.deckType!==21||row.replayId!==q.replayId||!ar||ar.userId!==owner||
         ar.userQuestBattleResultId!==a.id||ar.arenaBattleStatus!=='CREATED'||ar.arenaBattleType!=='RANKING'||
         ar.replayId!==q.replayId||ar.opponentUserId!==req.opponentUserId||
         ar.arenaBattleOpponentTeamType!==req.arenaBattleOpponentTeamType||
         !detail||settlement.requestKey(detail)!==settlement.requestKey(ar)||
         (period.receipts||[]).concat(history,p.state.userQuestBattleResultList||[],p.state.userArenaBattleResultList||[])
           .some(function(x){return x.id===a.id||x.userQuestBattleResultId===a.id;}))return bad();
      if(original){
        if(eventId!==1220||a.userId!==owner||!a.quota||a.quota.key!==match.quotaKey||
           a.remainingAfterDebit!==a.quota.battleLimit-daily.battles||q.replayId!==undefined||
           ar.opponentUserId!=='offline-'+a.templateId||match.selections.indexOf(a.templateId)<0)return bad();
      }else if(ar.cnOfflineRanking!==true||!sel||ar.opponentUserId!=='offline-'+sel.templateId||
               q.replayId!==a.id+'-replay'||!match.selections.some(function(s){
                 return s.templateId===sel.templateId&&s.type===sel.type;
               }))return bad();
      if(resume){
        var reply=params.offlineResumeModels===true?page(p.state,catalog,{value:['user','gameUser',
          'userCardList','userCharaList','userStatusList','userDeckList','userArenaBattle']},false):
          ok({resultCode:'success',offlineResumeHydration:true});
        reply.body.userQuestBattleResultList=[clone(row)];
        reply.body.userArenaBattleResultList=[clone(detail)];return reply;
      }
      if(!abandon)return ok({resultCode:'success',pendingBattle:{userQuestBattleResultId:a.id,
        recoveryKind:a.kind,preparationOnly:false,recoveryEpoch:1,usedBp:amount,canAbandon:true,
        canResumeNative:false,canRestart:false,arenaBattleType:'RANKING',eventId:eventId,
        opponentUserId:ar.opponentUserId,replayId:ar.replayId}});
      if(bid!==a.id)return bad();
      var out=paidExitProfile(p),receipt={id:a.id,userId:owner,recoveryKind:a.kind,
        status:'ABANDONED',usedBp:amount,eventId:eventId,abandonedAt:new Date(now()).toISOString()};
      out.battleRecoveryAbandonments=history.concat([receipt]).slice(-8);
      store.save(id,out,saved.revision);return ok({resultCode:'success',abandonedBattle:clone(receipt)});
    }
"""

_API = """ function rank64(p){
   if(!p||!rankingKind64(p.recoveryKind)||p.questBattleId!==undefined||p.stageId!==undefined||
      p.scene0StoryOnly||p.tutorialPreparation||p.eventKind50||p.arenaBattleType!=='RANKING'||
      !Number.isSafeInteger(p.eventId)||p.eventId<=0||typeof p.opponentUserId!=='string'||
      !p.opponentUserId.startsWith('offline-')||typeof p.userQuestBattleResultId!=='string')return false
   const original=p.recoveryKind==='ORIGINAL_ARENA_RANKING'
   if(original?(p.eventId!==1220||p.replayId!==undefined||!p.opponentUserId.startsWith('offline-ranking1220-')||
                !/^offline-original-ranking-(new|progress)-[0-9]+$/.test(p.userQuestBattleResultId)):
               (p.eventId===1220||p.replayId!==p.userQuestBattleResultId+'-replay'||
                !/^offline-local-ranking-(new|progress)-[0-9]+$/.test(p.userQuestBattleResultId)))return false
   return p.preparationOnly===true?p.recoveryEpoch===0&&p.usedBp===0:
     p.preparationOnly===false&&p.recoveryEpoch===1&&p.usedBp===(original?0:1)&&p.canAbandon===true
 }
 function rankReceipt64(body,p,uid){
   const q=body?.userQuestBattleResultList?.[0],ar=body?.userArenaBattleResultList?.[0]
   const mark=body?.cnOriginalRankingReceipt,original=p.recoveryKind==='ORIGINAL_ARENA_RANKING'
   return rank64(p)&&!p.preparationOnly&&body?.resultCode==='success'&&
     body.gameUser?.userId===uid&&body.userArenaBattle?.userId===uid&&
     body.eventArenaRanking?.eventId===p.eventId&&body.userQuestBattleResultList?.length===1&&
     body.userArenaBattleResultList?.length===1&&q?.id===p.userQuestBattleResultId&&q.userId===uid&&
     q.battleType==='ARENA'&&q.deckType===21&&q.questBattleId===undefined&&q.replayId===p.replayId&&
     ar?.userId===uid&&ar.userQuestBattleResultId===q.id&&ar.arenaBattleType==='RANKING'&&
     ar.opponentUserId===p.opponentUserId&&ar.replayId===p.replayId&&body.userProfile?.userId===ar.opponentUserId&&
     ((q.questBattleStatus==='SUCCESSFUL'&&ar.arenaBattleStatus==='WIN')||
      (q.questBattleStatus==='FAILED'&&ar.arenaBattleStatus==='LOSE'))&&
     (original?mark?.version===1&&mark.eventId===p.eventId&&mark.battleId===q.id&&mark.opponentUserId===ar.opponentUserId:
       body.cnOfflineRanking===true&&ar.cnOfflineRanking===true)
 }
 function readRank64(profile,marker,uid){
   const {kind,id,eventId}=marker,original=kind==='ORIGINAL_ARENA_RANKING'
   const ledger=original?profile.originalArenaRanking:profile.localArenaRanking
   const period=ledger?.periods?.[eventId],detail=profile.state.userArenaBattleResultList?.[0]
   if(profile.battleSession||profile.scene0Session||marker.uid!==uid||ledger?.userId!==uid||
      period?.userId!==uid||period.eventId!==eventId||period.lastResultId!==id||
      profile.state.userQuestBattleResultList?.[0]?.id!==id||detail?.userQuestBattleResultId!==id||
      detail.userId!==uid||detail.arenaBattleType!=='RANKING')return null
   const row={recoveryKind:kind,userQuestBattleResultId:id,arenaBattleType:'RANKING',eventId,
     opponentUserId:detail.opponentUserId,replayId:detail.replayId,preparationOnly:false,
     usedBp:original?0:1,canAbandon:true,recoveryEpoch:1}
   try{
     const body=original?require('./arena-ranking-original').resultPage(profile,catalog,{strUserId:detail.opponentUserId}):
       require('./arena-ranking-local').restoreRank64(profile,catalog,id)
     if(!rankReceipt64(body,row,uid)||body.userArenaBattleResultList[0].arenaBattleStatus!==detail.arenaBattleStatus)return null
     return {id,kind,body:JSON.stringify(body),resumed:true}
   }catch{return null}
 }
"""


def _engine(web):
    path = web / 'engine.js'
    s = path.read_text(encoding='utf8')
    s = once(s, "    function rankingPreparationRecovery(", _PAID + "    function rankingPreparationRecovery(")
    s = once(s, "return rankingPreparationRecovery(saved,id,catalog,path,params)||missionPreparationRecovery",
             "return paidRank64(saved,id,catalog,path,params)||rankingPreparationRecovery(saved,id,catalog,path,params)||missionPreparationRecovery")
    s = once(s, "pendingBattle:{userQuestBattleResultId:a.id,recoveryKind:a.kind,preparationOnly:true,usedBp:0,recoveryEpoch:0}",
             """pendingBattle:{userQuestBattleResultId:a.id,recoveryKind:a.kind,preparationOnly:true,usedBp:0,recoveryEpoch:0,
          arenaBattleType:'RANKING',eventId:eventId,opponentUserId:ar.opponentUserId,replayId:ar.replayId}""")
    # A committed local result can be displayed after the historical clock
    # crossed an event boundary. Resolve by the last exact opponent, not by date.
    s = once(s, "var lrBody=localRanking.resultPage(saved.profile,catalog,now()),lrResultState=",
             """var latest64=saved.profile.state.userArenaBattleResultList&&saved.profile.state.userArenaBattleResultList[0];
          var lrBody=latest64&&latest64.arenaBattleType==='RANKING'&&latest64.cnOfflineRanking===true&&
            latest64.opponentUserId===params.strUserId?
              localRanking.restoreRank64(saved.profile,catalog,latest64.userQuestBattleResultId):
              localRanking.resultPage(saved.profile,catalog,now()),lrResultState=""")
    # Compute the return route from the live clock without changing the
    # accepted result's frozen phase, opponent, quota or point breakdown.
    s = once(s, 'resultState.userArenaBattle=clone(resultBody.userArenaBattle);',
             """resultState.userArenaBattle=clone(resultBody.userArenaBattle);
        var live64=orActive&&originalRanking.projected(p,catalog,orActive,now());
        resultBody.cnCanRematch64=!!(live64&&['prelim','final'].indexOf(live64.eventArenaRanking.tarm)>=0&&
          live64.gameUser.remainBattleCountOfRanking>0);""")
    s = once(s, 'lrResultState.userArenaBattle=clone(lrBody.userArenaBattle);',
             """lrResultState.userArenaBattle=clone(lrBody.userArenaBattle);
          var local64=localRanking.active(saved.profile,catalog,now());
          lrBody.cnCanRematch64=!!(local64&&local64.eventId===lrBody.eventArenaRanking.eventId&&
            localRanking.projected(saved.profile,catalog,local64,now()).gameUser.remainBattleCountOfRanking>0);""")
    s = once(s, "return {enabled:enabled,active:active,current:current,projected:projected,matching:matching,start:start,get:get,result:result,handlesResult:handles,resultPage:resultPage};",
             """function restoreRank64(p,c,id){
   var held=receipt(p,id);
   if(!held||held.body.userArenaBattleResultList[0].userQuestBattleResultId!==id)throw Error('local_ranking_result_missing');
   return unpack(held.body,c);
 }
 return {enabled:enabled,active:active,current:current,projected:projected,matching:matching,start:start,get:get,result:result,handlesResult:handles,resultPage:resultPage,restoreRank64:restoreRank64};""")
    s = once(s, ' function mirror32(p){', ' function mirror32(p){\n   if(rankingKind64(p?.recoveryKind))return rank64(p)')
    s = once(s, ' function arena59(p){', _API + ' function arena59(p){')
    path.write_text(s, encoding='utf8')
    path = web / 'entry.js'
    s = once(path.read_text(encoding='utf8'), "   const description=event?(prepared?", """   const description=game.rank64?.(row)?(prepared?'本场尚未消耗排名战次数或 BP。':
     '本场已消耗 1 次排名战机会'+(row.usedBp?'和 1 BP':'')+'，放弃后不返还，也不发放奖励。'):event?(prepared?""")
    path.write_text(s, encoding='utf8')


def _section(s, first, last, replacement):
    if s.count(first) != 1 or s.count(last) != 1:
        raise ValueError("V64 ranking view changed near " + first)
    start = s.index(first)
    return s[:start] + replacement + s[s.index(last, start + len(first)):]


_START = r'''var e=this,route=location.hash;
function current64(){return route===location.hash&&a.arenaConfirmView===e}
function failed64(){
  if(!current64())return;
  if(typeof window.gameCommand==="function")d.setWebView(true);
  a.ready.target.className="";a.battleEnemy=null;
  e.removeView();a.tapBlock(false);
  window.iosGame?.notice?.("排名战未能启动，请在首页核对出击记录。");
  location.replace("#/MyPage");
}
if(!current64()||window.isBrowser||typeof window.iosGame?.rank64!=="function"||
   typeof window.__mgNativeQuest482!=="function"||typeof window.gameCommand!=="function")
  return failed64();
if(a.eventArenaRanking.cnOfflineRanking&&!(a.storage.userStatusList.findWhere({statusId:"BTP"})?.toJSON().point>=1)){
  new a.PopupClass({title:"镜界排名",content:"BP 不足。请先回复 BP。",closeBtnText:"确定"});
  return;
}
'''

_LAUNCH = r'''h.ajaxPost(a.linkList.arenaStart,this.startJson,function(b){
 if(!current64()||e.accepted64)return;
 var q=b?.userQuestBattleResultList?.[0],r=b?.userArenaBattleResultList?.[0];
 if(!q?.id||q.battleType!=="ARENA"||q.questBattleStatus!=="CREATED"||q.deckType!==21||
    r?.userQuestBattleResultId!==q.id||r.opponentUserId!==e.model.userId||
    r.arenaBattleType!=="RANKING"||r.replayId!==q.replayId||
    r.arenaBattleOpponentTeamType!==e.model.arenaBattleOpponentTeamType)return failed64();
 e.accepted64=true;
 if(a.acpTimeCure){clearInterval(a.acpTimeCure);a.acpTimeCure=null}
 var ready=a.ready.target;
 e.cancel64=window.__mgMotion62(ready,"readyFadeIn",function(){
   if(!current64()||e.launching64)return;
   e.launching64=true;
   d.changeBg("web_black.jpg");
   var c={questId:q.id,replayId:q.replayId,questLoop:false,tips:{type:2},
     resultUrl:"/magica/index.html#/EventArenaRankingResult",retireUrl:"/magica/index.html#/EventArenaRankingTop"};
   if(a.globalMenuView)a.globalMenuView.trigger("removeView");
   d.setWebView(false);
   $("#commandDiv").on("nativeCallback.rank64",function(b,c){
     if(!current64()||(c?.webData&&window.__mgCallback48?.(c)===false))return;
     $("#commandDiv").off(".rank64");
     if(c?.webData)a.responseSetStorage(c.webData);
     location.href="#/QuestBackground";e.removeView();
   });
   try{if(d.startArena(c)===false)failed64()}catch(error){failed64()}
 },()=>a.addClass(ready,"preNativeFadeIn"));
}))}},'''

_PAGE = r'''window.__mgEventResult50?.(common);
var ar=common.questNativeResponse?.userArenaBattleResultList?.[0];
var prm={strUserId:ar?.opponentUserId||common.battleEnemy};
common.battleEnemy=null;
ajaxControl.pageModelGet(this.needModelIdObj,null,prm)
},init:function(){
 var page=ajaxControl.getPageJson();
 window.__mgBeforeView47?.(common);
 if(!common.questNativeResponse)restoreOriginalRankingReceipt(page);
 nativeJSON=common.questNativeResponse;
 var row=nativeJSON?.userArenaBattleResultList?.[0],q=nativeJSON?.userQuestBattleResultList?.[0];
 common.ready.hide({afterContent62:()=>pageView?.revealed62()});
 if(!q?.id||q.userId!==common.storage.gameUser.toJSON().userId||row?.userQuestBattleResultId!==q.id||
    row.arenaBattleType!=="RANKING"||page?.userQuestBattleResultList?.[0]?.id!==q.id||
    page?.userProfile?.userId!==row.opponentUserId||!page.userProfile.userDeck||!page.userProfile.leaderUserCard||
    !nativeJSON.eventArenaRanking||page.eventArenaRanking?.eventId!==nativeJSON.eventArenaRanking.eventId){
   cmd.setWebView();window.__mgResultHome46?.();return;
 }
 common.oldModel=common.oldModel||{};
 // Ranking does not advance the free floor. Use the bound result's projection
 // when entering from a cold save, including after the original event ended.
 common.oldModel.userArenaBattle=nativeJSON.userArenaBattle;
 common.eventArenaRanking=nativeJSON.eventArenaRanking;
 cmd.startBgm("bgm03_story15");common.androidKeyStop=true;common.setStyle(css);
 pageView=new PageView(nativeJSON)
},'''


def _ui(web):
    from cn_result62 import _CONTROLS
    from cn_web_v26 import touch_guard483
    pages = web / 'js/event/arenaranking'
    views = pages / 'view'
    path = web / 'css/arena/ArenaCommon.css'
    s = once(path.read_text(encoding='utf8'), 'arenaranking/common/confrm/enemy_bonus_team_bg.png',
             'arenaranking/common/confirm/enemy_bonus_team_bg.png')
    path.write_text(s, encoding='utf8')
    path = views / 'EventArenaRankingView.js'
    s = path.read_text(encoding='utf8')
    # Only original 1220 has a four-page guide. The local period IDs are
    # synthetic and do not use the competitive multipliers or award currency.
    guide = 'a.eventFirstNavi(["navi_01","navi_02","navi_03","navi_04"],a.eventArenaRanking.eventId,"arenaranking",function(){},!0)'
    if s.count(guide) != 2:
        raise ValueError("V64 ranking help changed")
    s = once(s.replace(guide, 'guide64()'), 'return m.View.extend({', '''function guide64(){
 var r=a.eventArenaRanking;
 if(!r.cnOfflineRanking)return ''' + guide + ''';
 new a.PopupClass({title:"历史镜界排名",closeBtnText:"确定",content:
   "每天最多挑战 "+r.preliminaryRoundBattleCount+" 次，每战消耗 1 BP。<br>"+
   "胜利获得 "+r.winPoint+" Pt，失败获得 "+r.losePoint+" Pt。<br>"+
   "对手倍率固定为 ×1，战斗表现和场次不影响得分。<br>仅记录本地积分，不发放镜币或奖章。"});
}
return m.View.extend({''')
    s = once(s, 'if(a.storage.userArenaBattle.toJSON().currentRankingTotalBattleCount)',
             'if(!a.eventArenaRanking.cnOfflineRanking&&a.storage.userArenaBattle.toJSON().currentRankingTotalBattleCount)')
    # Historical matches pay a fixed score. Their API still needs type A.
    s = once(s, 'c=h.sortBy(c,function(a){return-1*a.difficult});',
             'if(a.eventArenaRanking.cnOfflineRanking)c.forEach(x=>x.difficult=1);c=h.sortBy(c,function(a){return-1*a.difficult});')
    s = once(s, 'a.storage.userQuestAdventureList.findWhere({adventureId:b.startStoryId})?',
             '!b.startStoryId||a.storage.userQuestAdventureList.findWhere({adventureId:b.startStoryId})?')
    s = once(s, 'if(!c.remainReloadCountOfRanking||1>c.remainReloadCountOfRanking){',
             '''if(!c.remainReloadCountOfRanking||1>c.remainReloadCountOfRanking){
if(a.eventArenaRanking.cnOfflineRanking){
  new a.PopupClass({title:"镜界排名",content:"今日的免费更换次数已用完。",closeBtnText:"确定"});return;
}''')
    path.write_text(s, encoding='utf8')
    path = views / 'EventArenaPartsView.js'
    s = once(path.read_text(encoding='utf8'), 'if(e.preventDefault(),!common.isScrolled()){',
             'if(e.preventDefault(),!common.isScrolled()&&!common.arenaConfirmView){')
    path.write_text(s, encoding='utf8')
    path = views / 'EventArenaConfirmView.js'
    s = once(path.read_text(encoding='utf8'), 'var e=this;b=(Math.floor', _START+'b=(Math.floor')
    s = _section(s, 'window.isBrowser?(a.arenaJson=', 'removeView:function(){', _LAUNCH)
    s = once(s, 'removeView:function(){a.removeClass(', '''removeView:function(){
this.cancel64?.();
if(a.arenaConfirmView!==this)return;
$("#commandDiv").off(".rank64");
a.removeClass(''')
    path.write_text(s, encoding='utf8')

    path = pages / 'EventArenaRankingResult.js'
    s = _section(path.read_text(encoding='utf8'), 'var prm={strUserId:common.battleEnemy};',
                 'remove:function(callback){', _PAGE)
    s = once(s, 'pageView&&pageView.remove(),callback()', 'pageView?.dispose62(),pageView?.remove(),pageView=null,callback()')
    path.write_text(s, encoding='utf8')

    # Keep the event's own scores, currency and opponent display. Reuse the
    # V62 tap and animation lifecycle; the free-floor gauge never applies here.
    path = views / 'EventArenaResultView.js'
    s = path.read_text(encoding='utf8')
    s = _section(s, 'b[a.cgti+" .replayBtn"]', 'return b},initialize:',
                 'b[a.cgti+" #touchScreen"]=this.toggles;')
    s = _section(s, 'b=k.findWhere(this.newestModel.eventList', 'battleDataMake:function(){',
                 '''l=this;this.tapFlag=false;this.tapStep="first";
a.responseSetStorage(this.model);this.allInitialized();this.battleDataMake();
this.template=k.template(r);this.checkEnemy()
},''')
    s = once(s, 'this.battleData.rewards={};', '''if(this.model.cnOfflineRanking){
 this.battleData.rankResult.battleBonus=this.battleData.rankResult.powerBonus=this.battleData.rankResult.breakBonus="-";
}
this.battleData.rewards={};''')
    s = _section(s, 'this.resultSe=setTimeout(', 'toggleTapBlock:function(a){', '''this.resultSe=setTimeout(()=>{
 if(this.live62())e.startSe(b);
 this.resultSe=null
},2666);
e.setWebView();window.__mgShown47?.(this.model);this.inputs62()
},''')
    s = _section(s, 'this.model.rankup=!1;this.model.oldArenaBattle.currentFreeRankClassType', 'enemyPopup:function(b){',
                 '''this.model.rankup=false;
a.historyArray=["MyPage","ArenaTop"];this.backLink=this.newestModel.cnCanRematch64?"#/EventArenaRankingTop":"#/ArenaTop"
},''')
    controls = _CONTROLS.replace('===h', '===l').replace('if(h===this)h=null', 'if(l===this)l=null')
    controls = controls.replace('f.endArena()', 'e.endArena()').replace('#/ArenaResult', '#/EventArenaRankingResult')
    controls = controls.replace(',"replayBtn"]', ']')
    s = _section(s, 'toggles:function(b){', 'enemyBtnActive:function(b){', '''toggles:function(b){
 b.preventDefault();
 if(!this.live62()||!this.tapFlag||this.leaving59||a.g_popup_instance||
    (b.currentTarget?.id==="touchScreen"?this.claimScrolled35(b):a.isScrolled()))return;
 if(this.tapStep==="first")return this.introDone62(true);
 this.storyCheck(this.backLink)
},''' + controls)
    s = once(s, 'removeView:function(){l=null;', 'removeView:function(){this.dispose62();')
    s = touch_guard483(s, 'b', 'a', '#touchScreen', 'toggles:function(b)')
    path.write_text(s, encoding='utf8')

    # The ranking service stores accepted scores but no playable replay.
    # Preserve replay controls and normal rewards in FREE_RANK and SIMULATE.
    path = web / 'template/arena/ArenaResult.html'
    button = '<div id="replayBtn" class="replayBtn se_decide TE"></div>'
    s = once(path.read_text(encoding='utf8'), button, '<% if(!battleData.isRanking){ %>'+button+'<% } %>')
    s = once(s, '<div class="getRankingReward">', '<% if(!model.cnOfflineRanking){ %><div class="getRankingReward">')
    s = once(s, '<% }else if(!battleData.isSimulate){ %>', '<% } %><% }else if(!battleData.isSimulate){ %>')
    path.write_text(s, encoding='utf8')


def stage_ranking64(web):
    _engine(web)
    _ui(web)
