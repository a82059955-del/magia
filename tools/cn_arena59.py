# SPDX-License-Identifier: GPL-3.0-only
"""Connect the validated local Mirrors reservation to the staged CN quest API."""

from cn_web_v17 import once


# Both transitions have already checked the owner, frozen opponent and start
# rows. Preserve the engine's identity instead of assigning a dummy quest ID.
_TICKET = """    function arenaTicket59(a){
      var ar=a.arenaRecord;
      // Older records can still be cancelled or abandoned through mirror32.
      if(a.kind!=='ARENA'||!ar.replayId||ar.replayId!==a.record.replayId||a.record.deckType!==21)
        return {};
      return {arenaBattleType:ar.arenaBattleType,opponentUserId:ar.opponentUserId,replayId:ar.replayId};
    }
"""

# Use the already committed Mirrors receipt; opening the result must not run
# settlement or pick new opponents, even when the user reopened the app.
_READ = """   if(marker48.kind==='ARENA'){
     const receipts=profile.arenaReceipts,receipt=receipts?.[receipts.length-1]
     if(profile.battleSession||profile.scene0Session||uid!==marker48.uid||
        !receipt||receipt.id!==marker48.id||!arenaReceipt59(receipt.body,receipt.id,uid)||
        receipt.body.userArenaBattleResultList[0].opponentUserId!=='offline-'+profile.arenaLastOpponent?.templateId)
       return null
     const body=require('./arena').restoreResult59(receipt.body,catalog,Date.now())
     return {id:receipt.id,kind:'ARENA',body:JSON.stringify(body),resumed:true}
   }
"""

_CHECK = """     const mirror=p.recoveryKind==='ARENA'
     if(mirror&&(!arena59(p)||!arena59(row)||(sending&&p.preparationOnly)||
        !['arenaBattleType','opponentUserId','replayId','preparationOnly'].every(k=>p[k]===row[k])))
       throw Error('invalid arena session')
"""

_RECEIPT = """       if(mirror){
         const detail=reply.body.userArenaBattleResultList?.[0]
         if(!arenaReceipt59(reply.body,id,result.userId)||detail.replayId!==p.replayId||
            detail.arenaBattleType!==p.arenaBattleType||detail.opponentUserId!==p.opponentUserId)
           throw Error('invalid arena receipt')
       }
"""


def patch_arena59(base):
    path = base / 'engine.js'
    source = path.read_text(encoding='utf8')

    def before(anchor, added):
        nonlocal source
        source = once(source, anchor, added+anchor)

    before('    function paidArenaRecovery(', _TICKET)
    for anchor in ("userQuestBattleResultId:a.id,recoveryKind:'ARENA',preparationOnly:true,usedBp:0",
                   "userQuestBattleResultId:a.id,recoveryKind:a.kind,preparationOnly:false,usedBp:1"):
        before(anchor, '...arenaTicket59(a),')

    # The native page compares old and new rank. Keep the pre-settlement
    # progress with the receipt, restoring both sets of classes from master.
    before('    if(practice)s.userStatusList=refundPracticeBp(',
           '    body.oldArenaBattle=progress.project(s,c,now);\n')
    source = once(source, "var b=clone(body);if(b.userArenaBattle)['currentFreeRankClass','previousFreeRankClass','nextFreeRankClass'].forEach(function(k){delete b.userArenaBattle[k];});",
                  """var b=clone(body);
    ['userArenaBattle','oldArenaBattle'].forEach(function(key){
      if(b[key])['currentFreeRankClass','previousFreeRankClass','nextFreeRankClass'].forEach(function(k){delete b[key][k];});
    });""")
    source = once(source, 'var b=clone(body);if(b.userArenaBattle)b.userArenaBattle=progress.project({gameUser:b.gameUser,userArenaBattle:b.userArenaBattle},c,now);',
                  """var b=clone(body);
    ['userArenaBattle','oldArenaBattle'].forEach(function(key){
      if(b[key])b[key]=progress.project({gameUser:b.gameUser,userArenaBattle:b[key]},c,now);
    });""")
    before('recoveryState:recoveryState,handlesResult:handlesResult,progress:progress,saveReplay:saveReplay,',
           'restoreResult59:restoreBody,')
    before("   if(marker48.kind==='GROUP_BATTLE_EVENT'){", _READ)

    # Keep ordinary and event session checks unchanged for their own types.
    before('     const event=(p.recoveryKind||p.eventKind50)?special50(p):false', _CHECK)
    source = once(source, '        (event?p.recoveryKind!==row.recoveryKind',
                  '        !mirror&&(event?p.recoveryKind!==row.recoveryKind')
    before("       if(event&&p.recoveryKind==='GROUP_BATTLE_EVENT'){", _RECEIPT)
    path.write_text(source, encoding='utf8')
