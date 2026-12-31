"""Shared CN router and recovery fragments for the staged web bundle."""

HISTORY = r"""function tabGroup32(path){
 var name=(path||"").split(/[/?]/)[0];
 if(/^CharaList(Compose|ComposeMagia|Customize|Equip|ComposeAttribute)$/.test(name))return 1;
 if(/^(MainQuest|SubQuest|CharaQuest|EventQuest|Scene0Top)$/.test(name))return 2;
 return 0
}
var history32=a.historyArr,group32=tabGroup32(b);
while(group32&&history32.length&&tabGroup32(history32[history32.length-1])===group32)history32.pop();
"""

GUARD = """function mgAnswer17(info,method,body){
      // Only local Mirrors has a CN result handoff. Do not reserve a match
      // when the native bridge is missing or for a different scoring mode.
      if(info.kind==='api'&&method==='POST'&&['/magica/api/arena/start','/magica/api/event/arenaMission/start'].includes(info.path.split('?')[0])){
        var arenaRequest59;
        try{arenaRequest59=typeof body==='string'?JSON.parse(body):body}catch(e){}
        if(info.path.split('?')[0]!=='/magica/api/arena/start'||
           !['FREE_RANK','SIMULATE'].includes(arenaRequest59?.arenaBattleType)||
           typeof root==='undefined'||typeof root.__mgNativeQuest482!=='function'||typeof root.iosGame?.arena59!=='function')
          return {status:200,body:{resultCode:'error',errorCode:'offline_arena_unavailable',
            title:'镜界',errorTxt:'当前无法进入此镜界模式，未消耗 BP。'}};
      }"""

API = """function mirror32(p){
   if(!p||!p.userQuestBattleResultId)return false
   const arena=['ARENA','ARENA_MISSION'].includes(p.recoveryKind)
   if(p.preparationOnly===true)return p.usedBp===0&&p.recoveryEpoch===0&&
     (arena||['LOCAL_ARENA_RANKING','ORIGINAL_ARENA_RANKING'].includes(p.recoveryKind))
   return arena&&p.preparationOnly===false&&p.usedBp===1&&p.recoveryEpoch===1&&p.canAbandon===true
 }
 function arena59(p){
   return mirror32(p)&&p.recoveryKind==='ARENA'&&p.questBattleId===undefined&&
     !p.scene0StoryOnly&&!p.tutorialPreparation&&!p.eventKind50&&
     ['FREE_RANK','SIMULATE'].includes(p.arenaBattleType)&&
     typeof p.opponentUserId==='string'&&p.opponentUserId.startsWith('offline-')&&
     typeof p.replayId==='string'&&/^[0-9a-zA-Z]{10}$/.test(p.replayId)
 }
 function arenaReceipt59(body,id,uid){
   const q=body?.userQuestBattleResultList?.[0],a=body?.userArenaBattleResultList?.[0]
   return body?.resultCode==='success'&&body.userQuestBattleResultList?.length===1&&
     body.userArenaBattleResultList?.length===1&&q?.id===id&&q.userId===uid&&
     q.battleType==='ARENA'&&q.deckType===21&&q.questBattleId===undefined&&
     a?.userQuestBattleResultId===id&&a.userId===uid&&a.replayId===q.replayId&&
     ['FREE_RANK','SIMULATE'].includes(a.arenaBattleType)&&
     ((q.questBattleStatus==='SUCCESSFUL'&&a.arenaBattleStatus==='WIN')||
      (q.questBattleStatus==='FAILED'&&a.arenaBattleStatus==='LOSE'))&&
     body.gameUser?.userId===uid&&body.userArenaBattle?.userId===uid&&body.oldArenaBattle?.userId===uid
 }
 // recovery/check validates the deck and owner in the engine. Heart attempts
 // carry a profile revision, including the unpaid CREATED reservation.
 function special50(p){
   if(!p||p.scene0StoryOnly||p.tutorialPreparation||typeof p.userQuestBattleResultId!=='string'||
      !p.userQuestBattleResultId||!Number.isSafeInteger(p.questBattleId)||p.questBattleId<1)return false
   if(p.recoveryKind==='GROUP_BATTLE_EVENT'){
     return Number.isSafeInteger(p.recoveryEpoch)&&p.recoveryEpoch>0&&p.canAbandon===true&&
       p.canRestart===false&&typeof p.attemptCharged==='boolean'&&
       (p.preparationOnly===true?p.canResumeNative===false&&!p.attemptCharged:
        !p.preparationOnly&&p.canResumeNative===true)
   }
   if(p.usedAp!==0)return false
   if(p.preparationOnly===true)return !p.recoveryKind&&p.eventKind50==='EXTERMINATION_EVENT'&&p.recoveryEpoch===0
   return p.recoveryKind==='EXTERMINATION_EVENT'&&p.preparationOnly===false&&p.recoveryEpoch===1&&
      p.canResumeNative===true&&p.canRestart===false&&p.canAbandon===true
 }
 window.iosGame={
   special50,
   exitSpecial50(row,confirm){
     const {userQuestBattleResultId:id,questBattleId:quest,recoveryEpoch:epoch}=row
     const p=requireReservation(id,quest,epoch)
     if(confirm!==true||!special50(p)||!['eventKind50','recoveryKind','preparationOnly','attemptCharged']
        .every(k=>p[k]===row[k]))throw Error('活动战斗记录已变更')
     if(p.eventKind50==='EXTERMINATION_EVENT'&&p.preparationOnly)
       return recovery('cancel',{userQuestBattleResultId:id,recoveryEpoch:0})
     const heart=p.recoveryKind==='GROUP_BATTLE_EVENT'
     const params={userQuestBattleResultId:id,confirm:true}
     if(heart)params.recoveryEpoch=epoch
     const r=recovery('abandon',params).abandonedBattle
     if(r?.id!==id||r.status!=='ABANDONED'||r.questBattleId!==quest||
        (heart?r.kind!==p.recoveryKind||r.recoveryEpoch!==epoch||r.attemptCharged!==p.attemptCharged:
          r.recoveryKind!==p.recoveryKind||r.usedAp!==0))throw Error('无法核对退出记录')
   },
   mirror32,arena59,
   exitMirror32(row,confirm){
     const p=checkPreparation()
     if(confirm!==true||!mirror32(p)||!['userQuestBattleResultId','recoveryKind','preparationOnly','recoveryEpoch',
       'usedBp','opponentUserId','arenaBattleType','replayId']
       .every(k=>p[k]===row[k]))throw Error('镜界记录已变更')
     const userQuestBattleResultId=p.userQuestBattleResultId
     if(p.preparationOnly)return recovery('cancel',{userQuestBattleResultId,recoveryEpoch:0})
     const receipt=recovery('abandon',{userQuestBattleResultId,confirm:true}).abandonedBattle
     if(receipt?.id!==userQuestBattleResultId||receipt.status!=='ABANDONED'||receipt.recoveryKind!==p.recoveryKind||
       receipt.usedBp!==p.usedBp)throw Error('无法核对镜界退出记录')
   },"""

MENU = """ function recoveryMenu32(row,mirror){
   const game=window.iosGame,id=row.userQuestBattleResultId,prepared=row.preparationOnly
   const event=game.special50?.(row),heart=event&&row.recoveryKind==='GROUP_BATTLE_EVENT'
   const cost=mirror?row.usedBp+' BP':row.usedAp+' AP'
   const description=event?(prepared?'本次出击尚未开始。':heart?
     (row.attemptCharged?'已消耗的挑战次数不会返还。':'本次模拟战未消耗挑战次数。'):
     '放弃本场战斗会保留本轮歼灭战的进度。'):
     prepared?'尚未扣除 '+(mirror?'BP':'AP')+'。':'已消耗 '+cost+'，退出不会返还消耗或发放奖励。'
   let busy=false,committed=false
   function show(confirm=false,error=''){
     if(page()!=='MyPage'){active=false;return}
     let app
     try{if(!window.require?.defined||window.require.defined('backboneCommon'))app=window.require('backboneCommon')}catch{}
     if(app?.g_popup_instance?.popupModel?.get?.('popupId')==='offlineBattleRecovery'){
       active=false
       return
     }
     if(!app?.PopupClass||!document.getElementById('popupTemp')||!document.getElementById('popupArea')||
        !document.getElementById('popupCurtain')||app.g_popup_instance){
       setTimeout(()=>show(confirm,error),150)
       return
     }
     const resume=!mirror&&!confirm&&!committed
     const exit=prepared?'取消准备':'放弃战斗'
     const original=resume&&!prepared
     const message=original&&event?'是否继续上次的战斗？<br>'+description:
       original?'重新开始进行中的副本吗？<br> 如果不重新开始，只会消耗AP。<br> 若使用其他设备进行过战斗操作，请选择放弃战斗。':
       committed?'请重新保存战斗记录。':confirm?'确定要'+exit+'吗？<br>'+description:
       mirror?description:'是否继续准备出击？'
     // PopupClass owns the visible dialog. It may replace it without a close callback.
     active=false
     const popup=new app.PopupClass({
       popupId:'offlineBattleRecovery',popupType:'typeC',
       title:original&&event?(heart?'心魔战':'歼灭战'):original?'重新开始副本':confirm?exit:mirror?'镜界战斗':'出击准备',
       content:error+message,
       decideBtnText:committed?'重试保存':resume?'继续战斗':'确认'+exit,
       closeBtnText:committed?'稍后重试':resume?exit:confirm?'返回':'保留记录',
       decideBtnEvent:async click=>{
         click?.preventDefault()
         if(busy||app.isScrolled()||page()!=='MyPage'||app.g_popup_instance!==popup)return
         busy=true
         popup.remove()
         active=false
         try{
           if(!committed){
             const current=game.checkPreparation()
             if(!current||!['userQuestBattleResultId','questBattleId','recoveryKind','recoveryEpoch','preparationOnly']
               .every(k=>current[k]===row[k]))return present(null,true)
             if(resume){
               if(window.__mgResumeQuest32?.(id))return
               throw Error('无法进入战斗')
             }
             if(mirror)game.exitMirror32(row,true)
             else if(event)game.exitSpecial50(row,true)
             else if(prepared)game.cancelPreparation(id)
             else game.abandonPaid(id,row.questBattleId,row.recoveryEpoch,true)
             committed=true
           }
           active=true
           await game.flush()
           active=false
           if(page()!=='MyPage')return
           const user=app.storage?.gameUser
           if(user?.get?.('userQuestBattleResultId')===id)user.unset?.('userQuestBattleResultId')
           app.androidKeyStop=false
           if(!app.g_popup_instance)app.tapBlock?.(false)
         }catch{
           busy=false;active=true
           show(confirm,committed?'保存失败，请重试。<br>':'操作未完成，请重试。<br>')
         }
       }
     },null,null,()=>{
       if(busy)return
       active=false
       if(resume)setTimeout(()=>show(true),0)
       else if(confirm&&!mirror&&!committed)setTimeout(()=>show(false),0)
     })
   }
   const failed=window.__mgFailedRestart484===id
   window.__mgFailedRestart484=null
   show(false,failed?'未能重新开始副本，战斗记录已保留。<br>':'')
 }
"""
