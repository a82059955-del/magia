"use strict";define(["underscore","backbone","backboneCommon","ajaxControl","command","text!css/arena/ArenaResult.css","js/event/arenaranking/view/EventArenaResultView"],function(_,Backbone,common,ajaxControl,cmd,css,PageView){var pageView,nativeJSON;
// Only the identity-bound accepted original1220 Result page may cold-bootstrap.
function restoreOriginalRankingReceipt(body){
  if(!body||!body.cnOriginalRankingReceipt)return;
  var mark=body.cnOriginalRankingReceipt,ranking=body.eventArenaRanking,
      game=body.gameUser,aggregate=body.userArenaBattle,
      quests=body.userQuestBattleResultList,arenas=body.userArenaBattleResultList,
      account=common.storage.gameUser&&common.storage.gameUser.toJSON(),
      quest=quests&&quests.length===1&&quests[0],arena=arenas&&arenas.length===1&&arenas[0],
      profile=body.userProfile,event=body.eventList&&_.findWhere(body.eventList,{eventId:1220}),
      time=Date.parse(body.currentTime),phase=ranking&&ranking.tarm,
      start=ranking&&Date.parse(phase==='prelim'?ranking.preliminaryRoundStartAt:ranking.finalRoundStartAt),
      end=ranking&&Date.parse(phase==='prelim'?ranking.preliminaryRoundEndAt:ranking.finalRoundEndAt),
      limit=ranking&&(phase==='prelim'?ranking.preliminaryRoundBattleCount:ranking.finalRoundBattleCount),
      left=game&&game.remainBattleCountOfRanking;
  if(body.resultCode!=='success'||mark.version!==1||mark.eventId!==1220||
      typeof mark.battleId!=='string'||!mark.battleId||typeof mark.opponentUserId!=='string'||!mark.opponentUserId||
      !game||!account||!game.userId||game.userId!==account.userId||
      !aggregate||aggregate.userId!==game.userId||aggregate.currentEventArenaRankingId!==1220||
      !quest||quest.id!==mark.battleId||quest.userId!==game.userId||
      !arena||arena.userQuestBattleResultId!==mark.battleId||arena.userId!==game.userId||
      arena.arenaBattleType!=='RANKING'||(arena.arenaBattleStatus!=='WIN'&&arena.arenaBattleStatus!=='LOSE')||
      arena.opponentUserId!==mark.opponentUserId||!profile||profile.userId!==mark.opponentUserId||
      !ranking||ranking.eventId!==1220||ranking.cnOfflineRanking||!event||
      (phase!=='prelim'&&phase!=='final')||!(start<=time&&time<end)||
      typeof limit!=='number'||!isFinite(limit)||limit<1||Math.floor(limit)!==limit||
      typeof left!=='number'||!isFinite(left)||left<0||left>limit||Math.floor(left)!==left||
      !Array.isArray(body.playerList)||!body.playerList.length)
    throw new Error('invalid_original1220_result_receipt');
  // Keep the complete pre-battle free-rank snapshot, never synthesize a rank-up.
  if(!common.oldModel)common.oldModel={};
  if(!common.oldModel.userArenaBattle)
    common.oldModel.userArenaBattle=JSON.parse(JSON.stringify(aggregate));
  common.eventArenaRanking=ranking;
  common.questNativeResponse=body;
}
return{needModelIdObj:[{id:"user"},{id:"gameUser"},{id:"userStatusList"},{id:"userCharaList"},{id:"userCardList"},{id:"userDoppelList"},{id:"userDeckList"},{id:"userGiftList"},{id:"pieceList"},{id:"userPieceList"},{id:"userPieceSetList"},{id:"itemList"},{id:"userItemList"},{id:"userFollowList"},{id:"userSectionList"},{id:"userDailyChallengeList"},{id:"userTotalChallengeList"},{id:"userNormalAchievementList"},{id:"userMoneyAchievementList"},{id:"userLimitedChallengeList"},{id:"userArenaBattle"}],fetch:function(){common.oldModel={},common.storage.userArenaBattle&&(common.oldModel.userArenaBattle=common.storage.userArenaBattle.toJSON());var prm={strUserId:common.battleEnemy};common.battleEnemy=null,ajaxControl.pageModelGet(this.needModelIdObj,null,prm)},init:function(){restoreOriginalRankingReceipt(ajaxControl.getPageJson());common.ready.hide(),cmd.startBgm("bgm03_story15"),function(){common.androidKeyStop=!0;var interval=setInterval(function(){(nativeJSON=common.questNativeResponse)&&(clearInterval(interval),common.setStyle(css),pageView=new PageView(nativeJSON),cmd.setWebView())},200)}()},remove:function(callback){common.questNativeResponse=null,common.androidKeyStop=!1,common.oldModel=null,nativeJSON=null,pageView&&pageView.remove(),callback()}}});