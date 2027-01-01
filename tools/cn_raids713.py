# SPDX-License-Identifier: GPL-3.0-only
"""Carry the 1.8.9 raid's newly created section into the iOS deck view."""

from pathlib import Path

from cn_web_v17 import once


# These rows don't exist at SupportSelect time. The edition-specific service
# creates them inside quest/start and supplies its own sliced catalog. Read that
# transaction, not the global master, and never modify the frozen start receipt.
_PROJECT = r"""
    function projectRaid713(tx,source,catalog,phase='CREATED'){
      const p=tx.profile||source,a=p.battleSession;
      if(a?.native?.scenario?.questType!=='SINGLERAID'||a.kind||a.phase!==phase)return;
      const q=a.quest,record=tx.body.userQuestBattleResultList?.[0],st=p.state,owner=st.gameUser.userId;
      if(!q||!owner||!record||record.id!==a.id||record.userId!==owner||
         record.questBattleId!==q.questBattleId||record.questBattle?.sectionId!==q.sectionId||
         record.questBattle.eventId!==q.eventId||!Number.isSafeInteger(q.eventId))return;
      const sections=st.userSectionList.filter(x=>x.sectionId===q.sectionId);
      const quests=st.userQuestBattleList.filter(x=>x.questBattleId===q.questBattleId);
      if(sections.length!==1||quests.length!==1||sections[0].userId!==owner||quests[0].userId!==owner)return;
      const section=catalog.tables.section[q.sectionId],quest=catalog.tables.questBattle[q.questBattleId];
      if(section?.questType!=='SINGLERAID'||section.eventId!==q.eventId||
         quest?.sectionId!==q.sectionId||quest.eventId!==q.eventId)return;
      const section713={userSectionList:hydrate('userSectionList',sections,catalog,owner),
        userQuestBattleList:hydrate('userQuestBattleList',quests,catalog,owner)};
      return Object.assign({},tx.body,{section713});
    }
"""

# Both formation modules dereference the selected section before game:271.
# Use the original Backbone merge and keep the complete pre-battle mission
# status for QuestResult. Ignore a late answer from a previous reservation.
_BIND = r"""
 function bindRaid713(app,reply,resumeEpoch){
   const s=reply?.section713;
   if(!s)return true
   const active=checkPreparation(),model=app.questBattleModel,
     q=resumeEpoch===undefined?model?.questBattle:reply.quest,
     rec=reply.userQuestBattleResultList?.[0],section=s.userSectionList?.[0],
     progress=s.userQuestBattleList?.[0],uid=app.storage.gameUser.get('userId')
   const valid=resumeEpoch===undefined?
     active?.preparationOnly&&model?.questType==='SINGLERAID'&&model.eventId===q?.eventId:
     ordinaryPaid(active)&&active.recoveryEpoch===resumeEpoch
   if(!uid||!rec||!q||!valid||active.userQuestBattleResultId!==rec.id||
      active.questBattleId!==q.questBattleId||rec.userId!==uid||rec.questBattleId!==q.questBattleId||
      rec.questBattle?.eventId!==q.eventId||rec.questBattle.sectionId!==q.sectionId||
      s.userSectionList?.length!==1||s.userQuestBattleList?.length!==1||
      section.userId!==uid||section.sectionId!==q.sectionId||section.section?.questType!=='SINGLERAID'||
      section.section.eventId!==q.eventId||progress.userId!==uid||progress.questBattleId!==q.questBattleId||
      progress.questBattle?.sectionId!==q.sectionId||progress.questBattle.eventId!==q.eventId)return false
   app.responseSetStorage({userSectionList:[section],userQuestBattleList:[progress]})
   return true
 }
"""


def stage_raids713(web):
    root = Path(web)
    def patch(rel, transform):
        file = root / rel
        source = file.read_text(encoding="utf8")
        file.write_text(transform(source), encoding="utf8")

    def engine(source):
        start = "    function nativeBattleDispatch(saved,id,catalog,method,path,params,trialAttempt){"
        source = once(source, start, _PROJECT + start)
        save = "          if (transaction.changed) save(id,transaction.profile,saved.revision);\n          return ok(transaction.body);"
        source = once(source, save, """          const raidReply713=path==='/magica/api/quest/start'&&projectRaid713(transaction,saved.profile,catalog);
          if (transaction.changed) save(id,transaction.profile,saved.revision);
          return ok(raidReply713||transaction.body);""")
        # Cold QuestBackground asks only for user and gameUser. Rehydrate the
        # exact two rows on the committed read, using the same edition catalog
        # as quest/start. Never add display rows to the persisted reservation.
        marker = '      restart.body.offlineRecoveryStartParams=clone(pendingRequest);'
        source = once(source, marker, marker + """
      if(committedRestart && pending.native?.scenario?.questType==='SINGLERAID'){
        const raid=projectRaid713(restart,saved.profile,catalog,'LOTTERY');
        if(!raid)return failure('offline_recovery_state_mismatch');
        restart.body=raid;
      }""")
        source = once(source, 'return {reply,params,quest:record.questBattle}',
                      'return {reply,params,quest:record.questBattle,section713:start.section713,'
                      'userQuestBattleResultList:start.userQuestBattleResultList}')
        target = " window.iosGame={\n   special50,"
        return once(source, target, _BIND + target + "\n   bindRaid713,")

    def formation(source, callback, count):
        target = "a.linkList.questStart,d," + callback + ")"
        if source.count(target) != count:
            raise ValueError("V71.3 unexpected formation quest start")
        return source.replace(target, "a.linkList.questStart,d,function(reply){"
                              "if(!reply?.section713||window.iosGame.bindRaid713(a,reply))"
                              + callback + "(reply)})")

    # A single section can own several ranks. Backbone's default field order
    # would overwrite the first rank when merging the second or third.
    def common(source):
        target = "d=find57(c,f);"
        return once(source, target, '''if(c==="userQuestBattleList"&&b.questBattleId&&b.sectionId&&
 b.questBattle?.questBattleId===b.questBattleId&&b.questBattle.sectionId===b.sectionId&&
 b.questBattle.eventId===b.eventId&&Math.trunc(b.sectionId/100)===4000+b.eventId&&
 [1008,1023,1061,1063,1065,1072,1075,1096,1101,1102,1109,1122,1123,1129,1158].includes(b.eventId))
 f={questBattleId:b.questBattleId};
''' + target)

    patch("engine.js", engine)
    patch("js/formation/FormationQuest.js", lambda s: formation(s, "l", 1))
    patch("js/formation/DeckFormationUtil.js", lambda s: formation(s, "r", 2))
    patch("js/_common/backboneCommon.js", common)
