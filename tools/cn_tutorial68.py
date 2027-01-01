# SPDX-License-Identifier: GPL-3.0-only
"""Connect CN's opening and TutorialUtil to the selected offline profile."""

from hashlib import sha256
from pathlib import Path


def repair_opening68(raw):
    """Mirror Android's reviewed prologue-repair manifest on the packaged copy.

    The third ally starts at zero until the revive command. Only the five
    first-wave enemies and the second-wave boss need nonzero starting HP.
    """
    if sha256(raw).hexdigest() != '4583da10e3a3b1363c6829a9a6a2be490169770cb16d27bf9c9ac514514c2680':
        return raw
    fixed = raw.replace(b'"hpStart":0,"hp":10000,', b'"hpStart":10000,"hp":10000,')
    fixed = fixed.replace(b'"hpStart":0,"hp":150000,', b'"hpStart":150000,"hp":150000,')
    if sha256(fixed).hexdigest() != '02a34341bb589983c802f76244662cf5f506b680b5743c939e5ebe2ce9f2aa2c':
        raise ValueError('V68 prologue battle 3 did not match the reviewed Android repair')
    return fixed


def _once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('V68 tutorial input changed: ' + old[:80])
    return source.replace(old, new, 1)


# Only admit the five zero-AP first visits. The same quest IDs are ordinary
# encounters for mature profiles. Their controls and recovery stay separate.
_RESERVATION = r"""
      if(pendingTutorial&&path==='/magica/api/quest/native/recovery/check'){
        const a=pending,r=a.record,q=r.questBattleId,uid=pendingOwner.userId;
        const start=a.startResponse?.userQuestBattleResultList,web=a.nativeResponse?.webData;
        const live=web?.userQuestBattleResultList,entry=catalog.battle.tutorialSteps.find(s=>s.clearedQuest===q);
        let req;
        try{req=JSON.parse(a.request)}catch(_){}
        const ready=a.phase==='CREATED'&&prepared;
        const playing=a.phase==='LOTTERY'&&r.battleType==='TUTORIAL'&&r.questBattleStatus==='LOTTERY'&&
          r.usedAp===0&&pendingOwner.userQuestBattleResultId===a.id&&a.nativeResponse?.battleType==='TUTORIAL'&&
          web?.gameUser?.userId===uid&&web.gameUser.userQuestBattleResultId===a.id&&
          live?.length===1&&live[0]?.id===a.id&&live[0].userId===uid&&live[0].deckType===11&&
          live[0].questBattleId===q&&live[0].questBattleStatus==='LOTTERY'&&live[0].battleType==='TUTORIAL';
        if(!entry||(!ready&&!playing)||!uid||a.kind||a.exterminationEventId||a.museumEventId||
           !a.id||a.id!==r.id||r.userId!==uid||r.deckType!==11||a.usedAp!==0||
           req?.questBattleId!==q||req.deckType!==11||a.intent!==JSON.stringify([q,11])||
           a.quest?.questBattleId!==q||start?.length!==1||start[0]?.id!==a.id||start[0].userId!==uid||
           start[0].questBattleId!==q||start[0].deckType!==11||start[0].questBattle?.questBattleId!==q||
           (saved.profile.battleReceipts||[]).some(x=>x.id===a.id))
          return failure('offline_recovery_state_mismatch');
        return ok({resultCode:'success',pendingBattle:{userQuestBattleResultId:a.id,questBattleId:q,
          usedAp:0,preparationOnly:ready,recoveryEpoch:0,tutorialPreparation:true,tutorialResult68:entry.id}});
      }
"""

# Commit the checkpoint with the actual first clear. Closing the app between
# a successful result and QuestResult.init must not re-admit a cleared battle.
_SETTLE = r"""
            const t68=saved.profile.battleSession;
            if(t68?.native?.battleType==='TUTORIAL'&&params.result==='SUCCESSFUL'){
              const q=t68.record.questBattleId,steps=catalog.battle.tutorialSteps;
              const step=steps.find(s=>s.clearedQuest===q),state=settled.profile.state;
              if(!step||!catalog.battle.quests[q]?.tutorialIds?.includes(state.user.tutorialId)||
                 !cleared(state,q))throw Error('tutorial_receipt_mismatch');
              state.user.tutorialId=step.id;
            }
"""

# Methods belong to the selected bank. Use the original session to register
# every checkpoint, never initialise a second account in localStorage.
_API = r"""
 function tutorial68(row){
   const result={1011011:'TU040',1011012:'TU150',1011013:'TU240',1011021:'TU360',1011022:'TU450'}
   return row?.tutorialPreparation===true&&!row.scene0StoryOnly&&!row.recoveryKind&&!row.eventKind50&&
     Number.isSafeInteger(row.questBattleId)&&!!result[row.questBattleId]&&row.tutorialResult68===result[row.questBattleId]&&
     typeof row.preparationOnly==='boolean'&&row.usedAp===0&&row.recoveryEpoch===0&&
     typeof row.userQuestBattleResultId==='string'&&!!row.userQuestBattleResultId
 }
 function tutorialId68(){
   const p=store.load('progress').profile,id=p.state.user.tutorialId
   if(p.nativePrologue?.phase==='opening'&&/^OP(?:0[0-8]0|999)$/.test(id))return id
   if(p.kind==='new'&&id!=='TU997'&&catalog.battle.tutorialSteps.some(s=>s.id===id))return id
   return null
 }
 function openingId68(){
   const id=tutorialId68()
   return id==='OP010'?'OP020':id
 }
 async function register68(tutorialId,skip=false){
   if(blocked||!tutorialId68())throw Error('当前存档不在教学流程中')
   const create=tutorialId==='prologue'
   const params=create?{userName:'？？？？？',offlineSkipOpening68:skip===true}:{tutorialId}
   const reply=session.dispatch('POST','/magica/api/'+(create?'gameUser/create':'prologue/register'),JSON.stringify(params))
   if(reply?.status!==200||!reply.body?.user?.tutorialId||reply.body.resultCode==='error')
     throw Error('教学进度不一致，请从上次保存的位置继续')
   await flush()
   return reply.body
 }
"""

_TOP = r"""
// This offline installation already contains the required web data. Do not
// enter the online downloader or clear global storage for a fresh slot.
async function startTutorial68(){
  const game=window.iosGame,events=$("#commandDiv"),onTop=()=>location.hash==="#/TopPage"&&window.iosGame===game;
  const fail=()=>{
    events.off(".opening68");
    if(!onTop())return;
    b.setWebView(true);a.tapBlock(false);a.ready.hide();
    new a.PopupClass({title:"新手教学",content:"无法继续教学，请检查资源和存档。已保留上次保存的进度。",
      popupType:"typeC",closeBtnText:"重新进入"},null,null,()=>location.reload());
  };
  const resume=data=>{
    if(!onTop())return;
    events.off(".opening68");
    if(data)a.responseSetStorage(data);
    a.tutorialUtil=B;
    a.tutorialId=B.getResumeId();
    if(!a.tutorialId)throw Error("unknown tutorial checkpoint");
    if(data)a.ready.target.className="tutorialStart";
    a.forceTapBlock({isBlock:false});
    b.setWebView(true);
    B.tutorialResume();
  };
  try{
    a.tapBlock(true);
    let id=game.tutorialId68();
    if(!id.startsWith("OP"))return resume();
    if(id==="OP999")return resume(await game.register68("prologue"));
    const choice=await window.webkit.messageHandlers.magiaPacks.postMessage({
      key:"33",op:"menu",title:"新手教学",message:"跳过序章后将从第一章的教学战开始，保留初始角色、自选十连和编队教学。",
      choices:[id==="OP000"?"开始序章":"继续序章","跳过序章"]});
    if(!onTop())return;
    if(choice.index===1)return resume(await game.register68("prologue",true));
    if(id==="OP000")await game.register68("OP010");
    if(!onTop())return;
    let queue=Promise.resolve(),closed=false,failed=false;
    events.off(".opening68").on("nativeCallback.opening68",(_,step)=>{
      if(closed||!onTop()||typeof step!=="string"||!(/^(OP0[1-8]0|OP999|prologue)$/.test(step)))return;
      if(step==="prologue")closed=true;
      queue=queue.then(async()=>{
        if(!onTop())return;
        const data=await game.register68(step);
        if(step==="prologue")resume(data);
      });
      queue.catch(()=>{if(onTop()&&!failed){failed=true;fail()}});
    });
    b.setWebView(false);
    if(!window.__mgDisplay20?.("game:331,"+JSON.stringify({beginningId:game.openingId68()})))fail();
  }catch(_){fail()}
}
"""


def _engine(s):
    s = _once(s, "if(profile.state.user.tutorialId!=='OP080'&&profile.state.user.tutorialId!=='OP999')",
              """if(params?.offlineSkipOpening68===true&&profile.kind==='new'&&
           /^OP0[0-8]0$/.test(profile.state.user.tutorialId)&&!profile.scene0Session&&
           !profile.battleSession&&!profile.state.gameUser.userQuestBattleResultId)marker.skipped=true;
        else if(profile.state.user.tutorialId!=='OP080'&&profile.state.user.tutorialId!=='OP999')""")
    anchor = "if(prepared){var preparationReply={resultCode:'success',pendingBattle:"
    s = _once(s, anchor, _RESERVATION + '        ' + anchor)
    anchor = '            eventAccomplishSelection.story1027.carry(saved.profile,settled,params,now(),threeAccomplish.owns);'
    s = _once(s, anchor, _SETTLE + anchor)
    anchor = ' window.iosGame={\n   special50,'
    s = _once(s, anchor, _API + anchor + '\n   tutorial68,tutorialId68,openingId68,register68,')
    # The reservation remains bound to its initial ID and epoch. Native/get
    # changes CREATED to LOTTERY. Only LOTTERY may send a result.
    s = _once(s, '''     if(p.scene0StoryOnly||p.tutorialPreparation||
        !mirror&&''', '''     const guided68=p.tutorialPreparation===true&&tutorial68(p)&&tutorial68(row)&&p.tutorialResult68===row.tutorialResult68
     if(p.scene0StoryOnly||((p.tutorialPreparation||row.tutorialPreparation)&&(!guided68||sending&&p.preparationOnly))||
        !guided68&&!mirror&&''')
    s = _once(s, '       marker48={id,quest,uid:result.userId,kind:p.recoveryKind||p.page50}',
              '       marker48=guided68?null:{id,quest,uid:result.userId,kind:p.recoveryKind||p.page50}')
    s = _once(s, " if(!location.hash)location.hash='/MyPage'",
              """ if(window.iosGame.tutorialId68())history.replaceState(null,'',location.pathname+location.search+'#/TopPage')
 else if(!location.hash)location.hash='/MyPage'""")
    return s


def _top(s):
    s = _once(s, 'var h,e,p=!1,q=!1,z=function()', _TOP + 'var h,e,p=!1,q=!1,z=function()')
    s = _once(s, 'fetch:function(){var c=this;b.setWebView(!1);',
              'fetch:function(){var c=this;if(window.iosGame?.tutorialId68?.())return g.pageModelGet(c.needModelIdObj);b.setWebView(!1);')
    s = _once(s, 'init:function(){e=g.getPageJson();',
              'init:function(){e=g.getPageJson();if(window.iosGame?.tutorialId68?.())return startTutorial68();')
    s = _once(s, 'remove:function(a){h&&h.remove();b.endTop();a()}',
              'remove:function(a){$("#commandDiv").off(".opening68");h&&h.remove();b.endTop();a()}')
    # Legacy initialisation must also leave other slots' preferences intact.
    return _once(s, 'localStorage.clear(),d=a.consentRulesFunctions', 'd=a.consentRulesFunctions')


def _util(s):
    # Wait for the durable checkpoint before starting a story or battle.
    # A cold restart reuses the original /quest/start intent and frozen team.
    s = _once(s, '''F(e,d);c.tutorialIdRegist(b.questStartTutorialId)});c.tutorialIdRegist(b.startStoryTutorialId);setTimeout(function(){d.setWebView(!1);d.startStory(g)},500)''',
              '''saveStep68(b.questStartTutorialId,()=>F(e,d))});saveStep68(b.startStoryTutorialId,()=>{
  d.setWebView(!1);d.startStory(g)
})''')
    s = _once(s, 'function m(b){$(a.ready.target)', '''
async function saveStep68(id,done){
  const route=location.hash,game=window.iosGame;
  try{
    const data=await game.register68(id);
    if(route!==location.hash||game!==window.iosGame)return;
    a.responseSetStorage(data);
    done()
  }catch(_){
    if(route!==location.hash||game!==window.iosGame)return;
    $("#commandDiv").off(".tutorial68");
    d.setWebView(true);
    game.notice("教学进度保存失败，请重新进入");
    location.replace("#/TopPage");
  }
}
function m(b){$(a.ready.target)''')
    first, last = s.index('function m(b){$(a.ready.target)'), s.index('function F(b,c){')
    fight = s[first:last]
    if fight.count('$("#commandDiv").on("nativeCallback",') != 2 or fight.count('$("#commandDiv").off()') != 2:
        raise ValueError('V68 tutorial scene callbacks changed')
    fight = fight.replace('$("#commandDiv").on("nativeCallback",',
                          '$("#commandDiv").on("nativeCallback.tutorial68",')
    fight = fight.replace('$("#commandDiv").off()', '$("#commandDiv").off(".tutorial68")')
    s = s[:first] + fight + s[last:]
    # Preserve the guided quest destination, but release the input mask only
    # once the real deck (including the selected character) has been accepted.
    return _once(s, 'c.tutorialEnd=function(b,c){c||(c="#/MainQuest");this.tutorialIdRegist(b);',
                 '''c.tutorialEnd=function(b,c){
  c||(c="#/MainQuest");
  if(b==="TU997"&&window.iosGame?.tutorialId68?.()){
    if(this.saving68)return;
    this.saving68=true;
    saveStep68(b,()=>this.tutorialEnd(b,c)).finally(()=>{this.saving68=false});
    return;
  }
  this.saving68=false;
  this.tutorialIdRegist(b);''')


def _result(s):
    # Some builds deliver a failed TU result through QuestResult instead of
    # the retire route. Never register its success checkpoint or end story.
    anchor = 'init:function(){if(f)if(a.tutorialId=f,a.tutorialUtil)'
    return _once(s, anchor, '''init:function(){
  if(f&&window.iosGame?.tutorialId68?.()&&
     a.questNativeResponse?.userQuestBattleResultList?.[0]?.questBattleStatus==="FAILED"){
    return window.__mgResultHome46()
  }
  if(f)if(a.tutorialId=f,a.tutorialUtil)''')


def stage_tutorial68(web):
    web = Path(web)
    for filename, patch in [('engine.js', _engine), ('js/top/TopPage.js', _top),
                            ('js/util/TutorialUtil.js', _util), ('js/quest/QuestResult.js', _result)]:
        path = web / filename
        path.write_text(patch(path.read_text(encoding='utf8')), encoding='utf8')
    print('V68 CN opening, tutorial quest handoff and save checkpoints')
