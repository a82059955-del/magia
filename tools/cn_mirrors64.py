# SPDX-License-Identifier: GPL-3.0-only
"""Match the CN quest bridge to the offline engine's three Mirrors ledgers."""
from cn_web_v17 import once

_GUARD = """      // A reservation must be consumable by this copy of the native bridge.
      // The offline service checks the actual opponent, stage, period and cost.
      if(info.kind==='api'&&method==='POST'&&['/magica/api/arena/start','/magica/api/event/arenaMission/start'].includes(info.path.split('?')[0])){
        let req
        try{req=typeof body==='string'?JSON.parse(body):body}catch(e){}
        const mode=req?.arenaBattleType
        const route=info.path.split('?')[0]
        const local=typeof req?.opponentUserId==='string'&&req.opponentUserId.startsWith('offline-')
        const check=route==='/magica/api/event/arenaMission/start'?
          (local&&mode===undefined&&req.opponentUserId.startsWith('offline-am1006-')&&
            Number.isSafeInteger(Number(req.stageId))&&Number(req.stageId)>0?'mission64':null):
          ['FREE_RANK','SIMULATE'].includes(mode)?'arena59':
          mode==='RANKING'&&local&&typeof req.arenaBattleOpponentTeamType==='string'?'rank64':null
        if(!check||typeof root==='undefined'||typeof root.__mgNativeQuest482!=='function'||
           typeof root.iosGame?.[check]!=='function')
          return {status:200,body:{resultCode:'error',errorCode:'offline_arena_unavailable',
            title:'镜界',errorTxt:'当前无法进入此镜界模式，未消耗 BP 或挑战次数。'}};
      }"""

_CHECK = """     const ranked=rankingKind64(p.recoveryKind),mission=p.recoveryKind==='ARENA_MISSION'
     const mirror=p.recoveryKind==='ARENA'||ranked||mission
     if(mirror){
       const check=ranked?rank64:mission?mission64:arena59
       if(!check(p)||!check(row)||(sending&&p.preparationOnly)||
          !['recoveryKind','arenaBattleType','opponentUserId','replayId','preparationOnly',
             'usedBp','stageId','eventId'].every(k=>p[k]===row[k]))
         throw Error('invalid arena session')
     }
"""

_RECEIPT = """       if(ranked||mission){
         const validate=ranked?rankReceipt64:missionReceipt64
         if(!validate(reply.body,p,result.userId))throw Error('invalid event arena receipt')
       }else if(mirror){
"""

def stage_mirrors64(web):
    path = web / 'engine.js'
    s = path.read_text(encoding='utf8')
    first = s.index('      // Only local Mirrors has a CN result handoff.')
    last = s.index("      if(info.kind==='api'){", first)
    if 'offline_arena_unavailable' not in s[first:last] or last-first>1300:
        raise ValueError('V64 Mirrors request guard changed')
    s = s[:first]+_GUARD+'\n'+s[last:]
    s = once(s, ' function mirror32(p){', """ function rankingKind64(kind){
   return kind==='LOCAL_ARENA_RANKING'||kind==='ORIGINAL_ARENA_RANKING'
 }
 function mirror32(p){""")
    s = once(s, '   mirror32,arena59,', '   mirror32,arena59,rank64:p=>rank64(p),mission64:p=>mission64(p),')
    s = once(s, "'usedBp','opponentUserId','arenaBattleType','replayId']",
             "'usedBp','opponentUserId','arenaBattleType','replayId','stageId','eventId']")
    s = once(s, "   if(marker48.kind==='ARENA'){", """   if(rankingKind64(marker48.kind))return readRank64(profile,marker48,uid)
   if(marker48.kind==='ARENA_MISSION')return readMission64(profile,marker48,uid)
   if(marker48.kind==='ARENA'){""")
    first = s.index("     const mirror=p.recoveryKind==='ARENA'")
    last = s.index('     const event=(p.recoveryKind||p.eventKind50)',first)
    if "throw Error('invalid arena session')" not in s[first:last] or last-first>460:
        raise ValueError('V64 Mirrors ticket check changed')
    s = s[:first]+_CHECK+s[last:]
    s = once(s, '       if(mirror){\n         const detail=reply.body.userArenaBattleResultList',
             _RECEIPT+'         const detail=reply.body.userArenaBattleResultList')
    s = once(s, '       marker48={id,quest,uid:result.userId,kind:p.recoveryKind||p.page50}',
             '''       marker48={id,quest,uid:result.userId,kind:p.recoveryKind||p.page50}
       if(ranked)marker48.eventId=p.eventId
       if(mission)marker48.stageId=p.stageId''')
    if 'function activityStore64(' not in s:
        raise ValueError('V64 missing activity store')
    s = once(s, ' const session=S.create({store,catalogs:{progress:catalog},',
             ' const session=S.create({store:activityStore64(store,data,catalog),catalogs:{progress:catalog},')
    path.write_text(s, encoding='utf8')
