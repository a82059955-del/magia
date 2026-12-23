// Inside setupGame. Only accept a current, validated ordinary battle or a Scene 0 story.
 function ordinaryPaid(p){
   return !!(p&&p.canAbandon===true&&!p.preparationOnly&&!p.recoveryKind&&!p.scene0StoryOnly&&
     !p.tutorialPreparation&&Number.isSafeInteger(p.usedAp)&&p.usedAp>=0&&
     Number.isSafeInteger(p.questBattleId)&&p.questBattleId>0&&Number.isSafeInteger(p.recoveryEpoch)&&
     typeof p.userQuestBattleResultId==='string'&&p.userQuestBattleResultId)
 }
 function requireReservation(id,quest,epoch){
   const p=checkPreparation()
   if(!p||p.userQuestBattleResultId!==id||p.questBattleId!==quest||p.recoveryEpoch!==epoch)
     throw Error('出击记录已变更，请重新进入主页')
   return p
 }
 function abandonPaid(id,quest,epoch,confirm){
   const p=requireReservation(id,quest,epoch)
   if(confirm!==true||!ordinaryPaid(p))throw Error('不能退出这场战斗')
   const saved=store.load('progress').profile
   const battle=saved.battleSession
   if(!battle||battle.id!==id||battle.phase!=='LOTTERY'||battle.kind||battle.museumEventId||
      battle.exterminationEventId||saved.scene0Session||saved.state.gameUser.userQuestBattleResultId!==id||
      !['QUEST','NO_CONTINUE'].includes(battle.record?.battleType))throw Error('战斗类型无法核对')
   const {abandonedBattle:r}=recovery('abandon',{userQuestBattleResultId:id,confirm:true})
   if(r?.status!=='ABANDONED'||r.id!==id||r.questBattleId!==quest||r.usedAp!==p.usedAp)
     throw Error('未能核对退出记录')
 }
 function resumeScene(id,quest,prepared){
   const p=requireReservation(id,quest,0)
   if(p.scene0StoryOnly!==true||p.preparationOnly!==prepared||p.recoveryKind)throw Error('剧情状态已变更')
   const reply=recovery('restart',{userQuestBattleResultId:id,recoveryEpoch:0})
   const row=reply.userQuestBattleResultList?.[0],info=reply.offlineScene0Recovery
   if(!info||info.settled!==false||info.userQuestBattleResultId!==id||info.questBattleId!==quest||
      row?.id!==id||row.questBattleId!==quest||row.battleType!=='NONE'||row.questBattle?.questBattleType!=='NONE'||
      row.questBattle.questBattleId!==quest||!row.questBattle.sceneZeroStoryIds)
     throw Error('无法核对 Scene 0 剧情')
   return reply
 }
