# SPDX-License-Identifier: GPL-3.0-only
"""Persist Mirrors recordings in the selected CN slot using the Android library."""

from cn_web_v17 import once


# A replay lives in a separate namespace. It leaves both the gameplay head
# and the result marker unchanged. Let the codec verify its proposed bytes
# synchronously, then expose them to readers only after the slot commit.
_STORE = """   return P.createStore({memo39,get:k=>{
     if(live&&staged60?.key===k)return staged60.value
     return map.get(k)??null
   },set(k,v){
     if(memo39&&k.startsWith('off3_replay_')){
       if(blocked||staged60||writing60)throw Error('replay_save_in_progress')
       staged60={key:k,value:v}
       return true
     }
     if(memo39){memo39.entry=null;writes57++}
     map.set(k,v);return true
"""

_FLUSH = """ const snapshot=(records=data,cursor=reading,result=marker48)=>JSON.stringify({
   format:1,at:Date.now(),records:[...records],reading:cursor,result48:result})
 function flush(){
   const head=data.get('off3_progress_head'),change=staged60
   if(blocked||(!change&&last===head&&lastReading===reading&&lastMarker48===marker48))return pending
   last=head;lastReading=reading;lastMarker48=marker48
   // A normal save queued during a replay write must keep its own gameplay
   // snapshot, with exactly the replay bytes that actually committed.
   const prior=writing60?.key,rows=prior?new Map(data):null,cursor=reading,result=marker48
   if(change){staged60=null;writing60=change}
   let raw=prior?null:snapshot(change?new Map(data).set(change.key,change.value):data)
   pending=pending.catch(()=>{}).then(async()=>{
     try{
       if(rows){
         if(data.has(prior))rows.set(prior,data.get(prior))
         raw=snapshot(rows,cursor,result)
       }
       await io('write','auto',raw)
       if(change){
         if(await io('read','auto')!==raw)throw Error('replay_write_readback_failed')
         data.set(change.key,change.value)
       }
     }finally{if(change)writing60=null}
   }).then(()=>window.mg97.saved()).catch(e=>{
     last='';window.mg97.failed();notice('未保存，请检查可用空间');throw e
   })
   return pending
 }
"""

_API = r""" function replayError60(code){
   const messages={
     bridge_size_limit:'本存档的回放库已满，未覆盖已有回放。',
     replay_too_large:'本场回放超出保存大小限制。',
     invalid_native_replay:'回放数据或版本格式无效。',
     replay_identity_mismatch:'回放与原镜界结算记录不一致。',
     conflicting_native_replay:'本场已保存了不同的回放数据。',
     unknown_completed_arena_replay:'找不到对应的镜界结算记录。',
     native_replay_expired:'本场回放已过期。',
     missing_or_expired_native_replay:'当前存档中没有此回放，或回放已过期。',
     replay_slot_changed:'存档已切换，请重新进入镜界。',
     replay_write_failed:'回放写入失败，请检查可用空间后重试。'
   }
   return Object.assign(Error(messages[code]||'无法核对当前存档的回放记录。'),{code})
 }
 function replayBody60(path,params){
   if(blocked||window.iosGame?.saveReplay60!==saveReplay60)throw replayError60('replay_slot_changed')
   const result=session.dispatch('POST','/magica/api/'+path,JSON.stringify(params))
   if(result.status!==200||result.body?.resultCode!=='success')
     throw replayError60(result.body?.errorCode||'invalid_native_replay')
   return result.body
 }
 function checkReplay60(record){
   const {userQuestBattleResultId:id,replayId,replayVersion,replayData}=record||{}
   if(typeof replayData==='string'&&replayData.length>=512*1024)throw replayError60('replay_too_large')
   if(typeof id!=='string'||!id||id.length>180||typeof replayId!=='string'||!/^[a-zA-Z0-9]{10}$/.test(replayId)||
      typeof replayVersion!=='string'||!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(replayVersion)||
      typeof replayData!=='string'||!replayData.length||replayData.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(replayData))
     throw replayError60('invalid_native_replay')
   return {userQuestBattleResultId:id,replayId,replayVersion,replayData}
 }
 let replayTail60=Promise.resolve()
 async function saveReplay60(record){
   // Freeze caller fields before waiting on another tap or a native write.
   const params=checkReplay60(record)
   const request=replayTail60.then(async()=>{
     if(writing60)await pending.catch(()=>{})
     const body=replayBody60('quest/native/save/replay',params)
     try{await flush()}catch{throw replayError60('replay_write_failed')}
     return body
   })
   replayTail60=request.catch(()=>{})
   return request
 }
 async function loadReplay60(replayId){
   if(typeof replayId!=='string'||!/^[a-zA-Z0-9]{10}$/.test(replayId))throw replayError60('invalid_native_replay')
   await replayTail60
   if(writing60)await pending.catch(()=>{})
   const record=replayBody60('quest/getReplayData',{replayId}).replayData
   if(record?.replayId!==replayId)throw replayError60('invalid_native_replay')
   const {createdAt,arenaBattleStatus,arenaBattleType,opponentUserId,userId}=record
   return {...checkReplay60(record),createdAt,arenaBattleStatus,arenaBattleType,opponentUserId,userId}
 }
"""


def patch_replay60(source):
    # The untrusted recorder bytes cannot supply their own match metadata.
    # Use the completed result saved alongside the replay, even after the
    # rolling list of recent battles has changed.
    anchor = '    var data=clone(rows[0].data);data.replayId=publicReplayId(data.replayId);'
    source = once(source, anchor, """    var entry=rows[0],r=entry.result,data=clone(entry.data);
    if(!r||!entry.opponent||typeof entry.opponent.templateId!=='string'||!entry.opponent.templateId||
       r.userId!==library.userId||r.replayId!==data.replayId||r.userQuestBattleResultId!==data.userQuestBattleResultId||
       r.opponentUserId!=='offline-'+entry.opponent.templateId||
       !['FREE_RANK','SIMULATE'].includes(r.arenaBattleType)||!['WIN','LOSE'].includes(r.arenaBattleStatus))
      throw Error('replay_identity_mismatch');
    data.replayId=publicReplayId(data.replayId);
    data.arenaBattleStatus=r.arenaBattleStatus;data.arenaBattleType=r.arenaBattleType;
    data.opponentUserId=r.opponentUserId;data.userId=r.userId;""")
    # Return the exact retention deadline, including on a retry. Never start
    # a new 30-day period for a previously saved match.
    expiry = "      if(now>=replayExpiry(prior[0]))throw Error('native_replay_expired');\n"
    source = once(source, expiry + "      return {changed:false,body:{resultCode:'success'}};",
                  expiry + "      return {changed:false,body:{resultCode:'success',expiresAt:replayExpiry(prior[0])}};")
    source = once(source, "    return {library:next,changed:true,body:{resultCode:'success'}};",
                  "    return {library:next,changed:true,body:{resultCode:'success',expiresAt:entry.expiresAt}};")
    source = once(source, """   return P.createStore({memo39,get:k=>map.get(k)??null,set(k,v){
     if(memo39){memo39.entry=null;writes57++}
     map.set(k,v);return true
""", _STORE)
    # Opening the bank can perform a read before the first flush.
    anchor = ' let marker48=null,reading=null\n'
    source = once(source, anchor, anchor + ' var staged60,writing60\n')
    start = source.index(' const snapshot=()=>JSON.stringify({format:1,at:Date.now(),records:[...data],reading,result48:marker48})')
    end = source.index(' function notice(text){', start)
    if 'last===head&&lastReading===reading&&lastMarker48===marker48' not in source[start:end]:
        raise ValueError('V60 slot persistence changed')
    source = source[:start] + _FLUSH + source[end:]
    anchor = ' function recovery(action,params){'
    source = once(source, anchor, _API + anchor)
    anchor = '   flush,notice,state,'
    return once(source, anchor, '   saveReplay60,loadReplay60,\n' + anchor)


def stage_replay60(web):
    path = web / 'engine.js'
    path.write_text(patch_replay60(path.read_text(encoding='utf8')), encoding='utf8')
