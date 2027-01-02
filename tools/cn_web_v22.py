"""CN 2.2.1 web compatibility. Apply only to the staged copy."""
from pathlib import Path
import json
import re
from cn_web_v17 import once
from cn_session32 import API, GUARD, MENU
from cn_web_v21 import stage as previous, between, DRAW, MEDIA

DRAW22=r"""/* mg22_draw */
if(cancelDraw551)cancelDraw551();
var page=location.href,payload=a.gachaResultJson,div=$("#commandDiv");
var done=false,sent=false,timer,sample7112,missing=0,unknown=0;
cancelDraw551=cancel;
function clean(){
 done=true;
 clearTimeout(timer);
 clearTimeout(sample7112);
 if(cancelDraw551===cancel)cancelDraw551=null;
 div.off(".mgDraw551");
 window.removeEventListener("hashchange",moved);
 window.removeEventListener("pagehide",cancel);
}
function state(phase){
 try{return Promise.resolve(window.webkit.messageHandlers.magiaPacks.postMessage({
  key:"22",op:"gachaState551",phase:phase
 })).catch(function(){return -1})}catch(_){return Promise.resolve(-1)}
}
function cancel(){
 if(done)return;
 clean();
 if(sent){b.endGachaAnimation();b.setWebView(!0);state(4)}
}
function owns(){
 if(done)return false;
 if(location.href!==page||payload!==a.gachaResultJson){cancel();return false}
 return true;
}
function finish(phase){
 if(!owns())return;
 clean();
 // A real GachaResult callback follows CN's own pop of layer 17.
 // Never pop it twice or let a stale query touch the next draw.
 if(phase===5&&sent)b.endGachaAnimation();
 b.setWebView(!0);
 state(phase);
 if(a.tutorialId)a.tutorialUtil[a.tutorialId]();else location.href="#/GachaResult";
}
function inspect(){
 if(!owns())return;
 var received=false;
 function result(layer){
  if(received||!owns())return;
  received=true;clearTimeout(timer);
  missing=layer===0?missing+1:0;
  unknown=layer===1||layer===2||layer===0?0:unknown+1;
  if(missing>=2)return finish(3);
  if(unknown>=4)return finish(5);
  timer=setTimeout(inspect,missing?3000:unknown?30000:15000);
 }
 timer=setTimeout(function(){result(-1)},5000);
 state(1).then(result);
}
// Some CN keys omit the leading pose digit. Match only exact source lines
// on the native display copy. Keep the pose, voice cue and receipt untouched.
function presentation7111(data){
 var g=data.gachaAnimation;
 if(!g||!g.message)return data;
 var messages=__NATIVE_GACHA_MESSAGES__;
 var exact={
  "あなたのソウルジェム、覗かせて貰うわね":"20001000_1",
  "調整屋さん、ちょっと頑張っちゃおうかなぁ":"10001000_2",
  "さぁリラックスして…深く因果を辿るから…":"30001000_3",
  "深く、広く、果てしなく、あなたの全てを見せて":"00101100_4",
  "ふしぎ、あなたの因果に変化が起きたみたい":"30001000_5",
  "あなたの因果に起きた異変…深く探らせてもらうわ":"00101100_6"
 };
 var key=Object.prototype.hasOwnProperty.call(exact,g.message)&&exact[g.message];
 if(!key||!key.endsWith("_"+g.messageId)||!messages[key])return data;
 return Object.assign({},data,{gachaAnimation:Object.assign({},g,{message:messages[key]})});
}
function start(ready){
 if(!owns())return;
 clearTimeout(timer);
 if(ready!==1&&ready!==true)return finish(6);
 div.on("nativeCallback.mgDraw551",function(_,result){
  if(result==="GachaResult")finish(2);
 });
 b.setWebView(!1);
 try{sent=window.gameCommand("game:231,"+JSON.stringify(presentation7111(payload)))===true}catch(_){}
 // A short draw may finish before the first recovery probe. Sample once
 // for the trace only. The reply must never drive cleanup or navigation.
 if(sent&&!done)sample7112=setTimeout(function(){
  if(!done&&location.href===page&&payload===a.gachaResultJson)state(0);
 },700);
 if(!done)timer=setTimeout(sent?inspect:function(){finish(7)},sent?15000:0);
}
function prepare(){
 if(!owns())return;
 timer=setTimeout(function(){finish(6)},30000);
 var g=payload.gachaAnimation||{},rows=Array.isArray(g.gachaResultList)?g.gachaResultList:[];
 var cards=rows.filter(function(r){return r&&r.type==="CARD"});
 var ids=cards.filter(function(r){return r.isNew===true&&Number.isInteger(r.charaId)&&r.charaId>0})
              .map(function(r){return r.charaId});
 // Count all result types. firstKeep uses the full receipt, before the
 // native scene takes the currently displayed entry out of its queue.
 var newRows=0,firstKeep=0,invalid=0;
 rows.forEach(function(r){
  if(!r||typeof r.isNew!=="boolean"||typeof r.rarity!=="string"||!/^RANK_[1-6]$/.test(r.rarity)){invalid++;return}
  if(r.isNew)newRows++;
  if(r.isNew||r.rarity>="RANK_3")firstKeep++;
 });
 try{
  window.webkit.messageHandlers.magiaPacks.postMessage({key:"22",op:"gacha",
   total:rows.length,cards:cards.length,newIds:ids.slice(0,10),
   newRows:newRows,firstKeep:firstKeep,invalid:invalid,
   costume:g.live2dId||0,cue:g.messageId||0,pose:/^[0-9]{8}$/.test(g.live2dDetail)?1:0,
   first:g.direction1||0,second:g.direction2||0,third:g.direction3||0})
  .then(start,function(){finish(6)})
 }catch(_){finish(6)}
}
function moved(){if(location.href!==page)cancel()}
window.addEventListener("hashchange",moved);
window.addEventListener("pagehide",cancel);
timer=setTimeout(prepare,500);
"""

def patch_draw551(text, web):
    messages = json.loads((web / "js/libs/gachaLive2dMessageMap.json").read_bytes())
    draw = once(DRAW22, "__NATIVE_GACHA_MESSAGES__", json.dumps(messages, ensure_ascii=False))
    # Own the 500 ms delay as well as the native command and its callback.
    before='var c,k=function(){a.gachaResultJson.tips={type:2};setTimeout(function(){'+DRAW+'},500);window.isBrowser'
    after='var c,cancelDraw551,k=function(){a.gachaResultJson.tips={type:2};'+draw+'window.isBrowser'
    text=once(text,before,after)
    return once(text,'remove:function(a){c&&','remove:function(a){if(cancelDraw551)cancelDraw551();c&&')


MOVIE=r"""
/* MG22_MEDIA */
let mgMovie54=null
function mgMedia21(c){
 // The native movie scene is shared by regular and transformation movies.
 // Cancel its old watchdog before dispatch, including on explicit pop.
 if(/^game:(231|233|352)(?:,|$)/.test(c)){
   if(!/^game:233(?:,|$)/.test(c))mgMovie54?.()
   return window.__mgDisplay20?.(c)===true
 }
 if(!/^game:(351|353|361),/.test(c))return false
 mgMovie54?.()
 const page=location.href,div=window.jQuery?.('#commandDiv')
 let timer,misses=0,sent=false
 function release(){
   if(mgMovie54!==release)return
   mgMovie54=null
   clearTimeout(timer)
   div?.off('.mgMovie21')
   window.removeEventListener('hashchange',release)
   window.removeEventListener('pagehide',release)
 }
 function current(){
   if(mgMovie54!==release)return false
   // A view may replace #commandDiv's handlers without changing the URL.
   if(location.href===page&&div?.[0]===window.jQuery?.('#commandDiv')?.[0]&&
      div?.triggerHandler('mgMovieOwner54')===release)return true
   release()
   return false
 }
 function recover(){
   if(!current())return
   release()
   // Rejection and an absent layer both leave nothing for game:352 to pop.
   window.gameCommand('game:400,true')
   window.nativeCallback?.({})
   window.iosGame?.notice?.('影片未能播放，请检查本地影片文件')
 }
 async function check(){
   if(!current())return
   let visible
   try{visible=await window.webkit.messageHandlers.magiaPacks.postMessage({key:'22',op:'movie'})}
   catch{visible=-1}
   if(!current())return
   // Layer 21 owns playback. Elapsed time alone must never cut a movie short.
   misses=visible===0?misses+1:0
   if(misses===2)return recover()
   timer=setTimeout(check,misses?3000:60000)
 }
 mgMovie54=release
 div?.on('mgMovieOwner54.mgMovie21',()=>release)
 div?.one('nativeCallback.mgMovie21',release)
 window.addEventListener('hashchange',release)
 window.addEventListener('pagehide',release)
 // CN registers pushSceneMovie (351) but no 353.
 if(c.startsWith('game:353,'))c='game:351,'+c.slice(9)
 const opening=c==='game:351,resource/movie/other/op_movie3.usm'
 try{sent=window.__mgDisplay20?.(c)===true}catch(_){}
 if(mgMovie54===release)timer=sent?setTimeout(check,opening?4000:240000):setTimeout(recover,0)
 return true
}
"""

def native_engine482(text):
    """Remove the optional web combat bundle, retaining the transactional server."""
    start='async function setupGame(P,S,catalog,acceptBattleRuntime){'
    if start in text:
        end='return Object.freeze({preview,open});\n}'
        a=text.index(start)
        b=text.index(end,a)+len(end)
        bundle=text[a:b]
        # Do not remove unrelated setup code if the packaging input changes.
        if not all(k in bundle for k in ('function resolveNativeBattle(', 'function createQuestRunner(',
                'function createBattleUI(', 'function createQuestRuntime(', 'Object.freeze({preview,open})')):
            raise ValueError('Unrecognized setupGame combat bundle')
        text=once(text,bundle,'async function setupGame(P,S,catalog){\n')
        left=' if (acceptBattleRuntime) acceptBattleRuntime(createQuestRuntime({'
        right='\n }))'
        pos=text.index(left)
        text=once(text,text[pos:text.index(right,pos)+len(right)],'')
        text=once(text,'setupGame(P,S,catalog,function(runtime){window.mgQuestRuntime=runtime})',
                  'setupGame(P,S,catalog)')
    return isolate_engine484(text)


def isolate_engine484(s):
    # engine.js runs before document.write loads CN jQuery. Its JSON.parse
    # translates even private clone() calls, including the save codec.
    start='(function(){const factories={}, cache={};'
    s=once(s,start,start+r"""
const JSON={parse:globalThis.JSON.parse,stringify:globalThis.JSON.stringify};
// A V48.3 save may already contain CN labels. Accept only an exact projection
// of this same master, never fields copied from the untrusted saved value.
function localized484(master,key){
  if(!master||typeof window==='undefined'||typeof window.__MAGIACN_TRANSLATE__!=='function')return null;
  const copy=JSON.parse(JSON.stringify(master));
  window.__MAGIACN_TRANSLATE__(copy,key);
  return copy;
}
function matchesQuest485(saved,current,canonical){
  if(!saved||!current)return false;
  const old=canonical(saved);
  return old===canonical(current)||old===canonical(localized484(current,'questBattle'));
}
""")
    # Legacy activity and witch snapshots passed through the same parser.
    # Match the complete master; retain the existing session and reward checks.
    s=once(s,'var old=canonical(saved);if(old===canonical(current))return true;',
        "if(matchesQuest485(saved,current,canonical))return true;var old=canonical(saved);")
    for left,right in [('a.quest','c.tables.questBattle[String(r.questBattleId)]'),
                       ('a.quest','q'),('started[0].questBattle','q'),('rows[0].questBattle','q')]:
        s=once(s,f'canonical({left})===canonical({right})',f'matchesQuest485({left},{right},canonical)')
    s=once(s,"    check(JSON.stringify(ch.emotionSkillList||[])===JSON.stringify(sum.emotionSkillList),'spirit_skill_definition_mismatch');",
        """    var actual484=JSON.stringify(ch.emotionSkillList||[]);
    check(actual484===JSON.stringify(sum.emotionSkillList)||
          actual484===JSON.stringify(localized484(sum.emotionSkillList,'emotionSkillList')),
          'spirit_skill_definition_mismatch');""")
    # A paid ordinary battle owns a frozen roster, not the live AP inventory.
    # Keep the original inventory transaction and all other session locks.
    a=s.index('    function useApItem(saved,id,catalog,params) {')
    b=s.index('    function compose(saved, id, catalog, params)',a)
    return s[:a]+once(s[a:b],"if(saved.profile.battleSession)throw Error('battle_in_progress');",
        """var active484=saved.profile.battleSession;
      if(active484){
        var game484=saved.profile.state.gameUser,record484=active484.record;
        if(active484.kind||active484.phase!=='LOTTERY'||saved.profile.scene0Session||
           active484.museumEventId||active484.exterminationEventId||!record484||
           record484.questBattleStatus!=='LOTTERY'||record484.userId!==game484.userId||
           !active484.id||record484.id!==active484.id||game484.userQuestBattleResultId!==active484.id||
           !['QUEST','NO_CONTINUE'].includes(record484.battleType))throw Error('battle_in_progress');
      }""")+s[b:]


def native_entry482(s):
    """Handle both web inputs. Preserve the Scene 0 story and save recovery UI."""
    s=once(s,' function present(request,home=false){',
        ' /* MG22_RECOVERY */\n'+MENU+' function present(request,home=false){')
    s=once(s,"   if(home&&(!row||page()!=='MyPage'))return",
        """   if(home&&!row&&!issue&&page()==='MyPage'&&window.__mgOfferResult48?.())return
   if(home&&((!row&&!issue)||page()!=='MyPage'))return""")
    paid='const paid=match&&window.iosGame.ordinaryPaid?.(row)'
    panel="const panel=document.createElement('section')\n   panel.id='questPreparation'"
    a=s.index(paid)+len(paid)
    b=s.index(panel,a)
    old=s[a:b].strip()
    if old!='active=true' and not (old.startswith('if(!issue&&row&&!row.scene0StoryOnly') and
        'window.mgQuestRuntime.open(' in old and old.endswith('active=true')):
        raise ValueError('Unrecognized quest launch path')
    s=s[:a]+"""
   const mirror=window.iosGame.mirror32?.(row)
   if(home&&!issue&&!scene&&(cancel||paid||mirror||window.iosGame.special50?.(row)))
     return recoveryMenu32(row,mirror)
   if(!home){
     window.gameCommand('game:400,true')
     window.__mgStory18?.('failed','271_unavailable482',Number(row?.questBattleId)||0)
     location.replace('#/MyPage')
     return
   }
   if(!scene)return window.iosGame.notice?.('无法读取战斗记录，请重新进入游戏。')
   active=true
   """+s[b:]
    if ' function showBlocked(message){' in s:
        s=between(s,' function showBlocked(message){',' function command(c){','')
    s=once(s,"   if(!c.startsWith('game:271,'))return false",
        """   if(!c.startsWith('game:271,'))return false
   if(window.__mgNativeQuest482?.(c))return true""")
    # Only the separate Scene 0 ticket flow still needs this panel.
    s=between(s,'   msg.textContent=cancel?', '   if(scene)msg.textContent=', '')
    s=between(s,'   if(paid)msg.textContent=', '   let busy=false,committed=false', '')
    s=between(s,'   const keep=button(home?', "   if(scene)button('继续剧情'",
              "   button('暂时保留',close)\n")
    s=between(s,'   if(paid){\n     let armed=', '   if(cancel)button(scene?', '')
    return s


def costume_view484(src):
    # Filter only the view copy. Both the character and costume tabs assume
    # each saved row still resolves to a section or quest in this client.
    src=once(src,'e=z.getPageJson();u=a.doc.createDocumentFragment();',
        '''e=z.getPageJson();e=Object.assign({},e,{
          userSectionList:(e.userSectionList||[]).filter(function(row){return row&&row.section}),
          userQuestBattleList:(e.userQuestBattleList||[]).filter(function(row){return row&&row.questBattle})
        });u=a.doc.createDocumentFragment();''')
    return once(src,'d=a.storage.userLive2dList.findWhere({charaId:l,live2dId:d});c.section.live2d=d.toJSON();',
            '''var outfit484=a.storage.userLive2dList.findWhere({charaId:l,live2dId:d})||
              a.storage.userLive2dList.find(function(row){return String(row.get("charaId"))===String(l)&&
                String(row.get("live2dId")).padStart(2,"0")===d});
            if(!outfit484)return;
            c.section.live2d=outfit484.toJSON();''')


def strip_browser_quests482(base):
    """Drop the separate browser-only QuestStub branches, keeping the CN AJAX paths."""
    index=base/'index.html'
    if index.is_file():
        source=index.read_text(encoding='utf8')
        index.write_text(re.sub(r'<body[^>]*>正在加载离线数据…','<body>',source),encoding='utf8')
    # The original costume view assumes every saved section has a current
    # outfit. Keep the section in storage, and match padded Live2D ids.
    costume=base/'js/quest/CharaQuest.js'
    if costume.is_file():
        src=costume.read_text(encoding='utf8')
        costume.write_text(costume_view484(src),encoding='utf8')
    rules={
        'formation/FormationQuest':r'if\(window\.isBrowser\)[^;{}]+?\.sendCommand\("QuestStub"\);else',
        'formation/DeckFormationUtil':r'if\(window\.isBrowser\)[^;{}]+?\.sendCommand\("QuestStub"\);else ',
        'event/accomplish/EventAccomplishDeck':r'if\s*\(window\.isBrowser\)\s*\w+\.stubQuest[^;]+?\.sendCommand\("QuestStub"\);\s*else\s*',
        'event/dungeon/EventDungeonMap':r'window\.isBrowser\s*\?\s*\(\w+\.stubQuest[^;]+?\.sendCommand\("QuestStub"\)\)\s*:\s*',
        'util/TutorialUtil':r'window\.isBrowser\?\s*\(\w+\.stubQuest[^;]+?\.sendCommand\("QuestStub"\)\):',
        'view/quest/QuestResultView':r'window\.isBrowser\?\(\w+\.questBattleModel\.isLoop=!0,\w+\.sendCommand\("QuestStub"\)\):',
        'view/quest/PreQuestPopupView':r'window\.isBrowser\s*&&\s*\([^;]*?"QuestStub,"[^;]*?;',
        '_common/isBrowser':r'if\(-1!=a\.indexOf\("QuestStub"\)\)[^;]*?;else ',
        '_common/backdoorRoutes':r'QuestStub:\{url:"QuestStub[^;]+?;a\.fetch\(\)\}\)\}\},',
        'system/replacement':r'"(?:js|css|template)/test/QuestStub\.(?:js|css|html)":"[^"]+",?'
    }
    for name,pattern in rules.items():
        path=base/'js'/(name+'.js')
        if not path.is_file():continue
        src=path.read_text(encoding='utf8')
        if 'QuestStub' not in src:continue
        out=re.sub(pattern,'',src)
        if 'QuestStub' in out:
            raise ValueError('Review browser quest stub in '+name)
        if name=='view/quest/PreQuestPopupView':
            out=re.sub(r'(\w+)\.userQuestBattleResult\[0\]\.id',
                       r'(\1.userQuestBattleResultList||\1.userQuestBattleResult)[0].id',out)
        path.write_text(out,encoding='utf8')
    for asset in ('js/test/QuestStub.js','css/test/QuestStub.css','template/test/QuestStub.html'):
        (base/asset).unlink(missing_ok=True)


def verify_native482(entry,engine):
    for symbol in ('mgQuestRuntime','mgQuestRunner','resolveNativeBattle','createQuestRuntime',
                   'mgBattleUI','createBattleUI','createQuestRunner','acceptBattleRuntime','window.mgCombat'):
        if symbol in entry or symbol in engine:
            raise ValueError('Unexpected JS combat implementation: '+symbol)
    if 'window.__mgNativeQuest482?.(c)' not in entry or 'async questAPI(' not in engine:
        raise ValueError('Native quest handoff or offline quest service missing')


def stage(root):
    previous(root)
    base=Path(root)/'www'/'magica'
    def patch(path,old,new):
        p=base/path
        p.write_text(once(p.read_text(encoding='utf8'),old,new),encoding='utf8')
    p=base/'js/gacha/GachaAnimation.js'
    p.write_text(patch_draw551(p.read_text(encoding='utf8'),base),encoding='utf8')
    p=base/'entry.js'
    s=once(p.read_text(encoding='utf8'),MEDIA,MOVIE)
    p.write_text(s,encoding='utf8')
    # MAIN and SUB auto-open the current chapter with its heading hidden.
    # In WKWebView a cancelled/paused entrance left all rows transparent but
    # tappable. Keep the slide, make visibility independent of its timeline
    # and leave both the closed chapter and individual .off rows alone.
    for css in ('css/quest/MainQuest.css', 'css/quest/SubQuest.css'):
        patch(css,'.chapter.open .sectionList{opacity:0;-webkit-animation:.2s alternate forwards quest_list_show;display:block}',
              '.chapter.open .sectionList{opacity:1;-webkit-animation:.2s quest_list_show;display:block}')
        patch(css,'@-webkit-keyframes quest_list_show{0%{opacity:0;',
              '@-webkit-keyframes quest_list_show{0%{')
    patch('talk/talk.js','function show(line){','function show(line,key22){')
    patch('talk/talk.js','if(pref.sub)show(phrase)','if(pref.sub)show(phrase,k)')
    patch('talk/talk.js',' timer=setTimeout(()=>el.remove(),duration)',""" const started=performance.now()
 const home=!gallery&&key22&&window.mgVoice?.inspect?.().current===key22
 timer=setTimeout(()=>el.remove(),home?Math.max(9500,line.length*265):duration)
 if(home)Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage(
   {key:'22',op:'duration',cue:key22})).then(ms=>{
   if(!el.isConnected||cue?.voice!==key22||!(ms>0&&ms<=180000))return
   clearTimeout(timer)
   timer=setTimeout(()=>el.remove(),Math.max(0,Math.max(duration,ms+650)-(performance.now()-started)))
 }).catch(()=>{})""")
    # Never advance CREATED to LOTTERY merely because the app relaunched.
    # Keep session validation and the original cancellation/abandon transactions.
    p=base/'entry.js'
    strip_browser_quests482(base)
    s=native_entry482(p.read_text(encoding='utf8'))
    s=once(s,"   const check=()=>{if(page()==='MyPage')present(null,true)}",
        """   const check=()=>{
     if(page()!=='MyPage')return
     if(document.readyState==='loading'||!document.body){
       document.addEventListener('DOMContentLoaded',check,{once:true})
       return
     }
     present(null,true)
   }""")
    s=once(s,"   if(cancel)button(scene?'取消剧情准备':'取消出击准备',async()=>{",
           "   if(cancel)button(scene?'取消剧情准备':'放弃准备',async()=>{")
    p.write_text(s,encoding='utf8')
    patch('engine.js','document.close();window.mg97.bind();window.mgQuest101.bind()',
          'document.close();window.mgQuest101.bind();window.mg97.bind()')

    patch('engine.js','function mgAnswer17(info,method,body){',GUARD)
    # Android names its banks by template. MagiaSlots.seed/read instead
    # isolate each iOS slot in a separate store named "progress". Include
    # existing CREATED and LOTTERY rows without rewriting any battle IDs.
    # Keep the original owner, group, receipt and revision checks below.
    patch('engine.js',
          "check(/^(new|progress|half|full)$/.test(profileId)&&p.kind===({new:'new',progress:'imported-progress',half:'halfway',full:'full-unlock'})[profileId]);",
          """check(profileId==='progress'?
      ['imported-progress','halfway','new','full-unlock'].indexOf(p.kind)>=0:
      /^(new|half|full)$/.test(profileId)&&p.kind===({new:'new',half:'halfway',full:'full-unlock'})[profileId]);""")
    # Derive page hints from the validated, frozen reservation. Never accept
    # an arbitrary return URL from a save or a display command.
    patch('engine.js','function pendingRecovery(saved,id,catalog,path,params,durableCancel,committedRestart) {',
          """function pageForBattle50(a,c){
      var q=a&&a.quest,kind=a&&a.native&&a.native.scenario&&a.native.scenario.questType;
      if(!q||!a.record||a.record.questBattleId!==q.questBattleId)return;
      if(kind==='REG_ACC'&&a.museumEventId&&museumRecoveryIdentity(a))return kind;
      if(kind==='ACCOMPLISH'&&q.eventId)return kind;
      var section=c.tables.section[String(q.sectionId)];
      if(!section||section.questType!==kind)return;
      if(kind==='RAID'||kind==='SECONDPARTLAST')return kind;
      if(kind==='PUELLA_RAID'&&q.eventId===section.eventId&&
          (q.eventId===1198&&q.sectionId===519810||q.eventId===1217&&q.sectionId===521710)&&
          q.sectionIndex>=1&&q.sectionIndex<=4&&q.questBattleId===q.sectionId*10+q.sectionIndex)return kind;
    }
    function pendingRecovery(saved,id,catalog,path,params,durableCancel,committedRestart) {""")
    patch('engine.js','usedAp:pending.usedAp,canAbandon:true,recoveryEpoch:nativeContinue.recoveryEpoch(pending)',
          'usedAp:pending.usedAp,canAbandon:true,recoveryEpoch:nativeContinue.recoveryEpoch(pending),page50:pageForBattle50(pending,catalog)')
    # Server-side abandonRecovery independently revalidates the museum's
    # original zero-cost reservation. Do not reset its carry or event progress.
    patch('engine.js','battle.kind||battle.museumEventId||',
          "battle.kind||(battle.museumEventId&&p.page50!=='REG_ACC')||")
    # The original five-team CREATED check has the ordinary cancellation
    # contract. Mark just that already validated cell for its result page.
    patch('engine.js','if(pendingTutorial)preparationReply.pendingBattle.tutorialPreparation=true;',
          "preparationReply.pendingBattle.page50=pageForBattle50(pending,catalog);"+
          "if(exPrepared)preparationReply.pendingBattle.eventKind50='EXTERMINATION_EVENT';"+
          'if(pendingTutorial)preparationReply.pendingBattle.tutorialPreparation=true;')
    patch('engine.js','return {paidWallet:heartMissions.paidWallet,',
          'return {restoreResult50:restore,paidWallet:heartMissions.paidWallet,')
    # These event pages call endQuest before fetching their own models.
    # Bind a matching durable receipt before that pop and acknowledge the
    # handoff only once the CN view has consumed the response.
    for view,app,cmd,holder in (
        ('regularEvent/groupBattle/RegularEventGroupBattleTop','a','m','H'),
        ('regularEvent/extermination/RegularEventExterminationBattleSelect','b','g','nativeJson'),
        ('regularEvent/accomplish/RegularEventAccomplishTop','b','f','nativeJson'),
        ('quest/secondPartLast/Router','c','f','nativeJson')):
        target='js/'+view+'.js'
        before=cmd+'.endQuest();'+cmd+'.setWebView(!0);'+app+'.questNativeResponse&&'
        patch(target,before,'window.__mgEventResult50?.('+app+');'+before)
        tail=holder+'='+app+'.questNativeResponse);'
        patch(target,tail,holder+'='+app+'.questNativeResponse,window.__mgShown47?.('+holder+'));')
    page='js/event/raid/EventRaidTop.js'
    patch(page,'if (b.questNativeResponse)','window.__mgEventResult50?.(b);if (b.questNativeResponse)')
    patch(page,'b.responseSetStorage(b.questNativeResponse);',
          'b.responseSetStorage(b.questNativeResponse);window.__mgShown47?.(b.questNativeResponse);')
    for directory in ('event/EventWalpurgis','quest/puellaHistoria/lastBattle'):
        for suffix,cmd,holder in (('MainBoss','c','d'),('SubBoss','d','g')):
            target='js/'+directory+'/QuestResult'+suffix+'.js'
            binding=holder+(' = ' if directory.startswith('quest/') else '=')+'a.questNativeResponse;'
            patch(target,binding,'window.__mgEventResult50?.(a);'+binding)
            patch(target,cmd+'.setWebView()',cmd+'.setWebView();window.__mgShown47?.('+holder+')')
            if suffix=='SubBoss':
                # A restored battle has a frozen team but no live raid picker.
                # Both retry buttons dereference this object to update beforeDP.
                puella=directory.startswith('quest/')
                param='PuellaHistoriaLastBattleGroupRaidPrm' if puella else 'EventWalpurgisRaidPrm'
                patch(target,'isRetry: c,' if puella else 'isRetry:c,',
                      'isRetry:!!a.'+param+'&&c,')
    engine=base/'engine.js'
    engine.write_text(native_engine482(engine.read_text(encoding='utf8')),encoding='utf8')
    # Persist only a pointer next to the same save's records. Hydrate via the
    # engine's existing read-only receipt codec, never dispatch result/send again.
    patch('engine.js','cacheResponse:cacheResponse,requestKey:requestKey,makePlan:',
          'restoreResponse48:restoreResponse,cacheResponse:cacheResponse,requestKey:requestKey,makePlan:')
    patch('engine.js',' let reading=saved?JSON.parse(saved).reading||null:null',
          ' let marker48=null,reading=null\n if(saved){const meta=JSON.parse(saved);reading=meta.reading||null;marker48=meta.result48||null}')
    patch('engine.js',' let lastReading=reading',r""" let lastReading=reading
 let lastMarker48=marker48
 let retry48=null,dispatch48=false
 function readResult48(){
   if(!marker48||blocked)return null
   const profile=store.load('progress').profile,rows=profile.battleReceipts
   const last=rows?.[rows.length-1],uid=profile.state.gameUser.userId
   if(marker48.kind==='GROUP_BATTLE_EVENT'){
     const g=profile.groupBattle,receipt=g?.receipts?.[g.receipts.length-1]
     const row=receipt?.body?.userQuestBattleResultList?.[0]
     const detail=receipt?.body?.UserRegularEventGroupBattleResultList?.[0]
     if(profile.battleSession||profile.scene0Session||uid!==marker48.uid||uid!==g?.userId||
        !receipt||receipt.id!==marker48.id||row?.id!==receipt.id||row.userId!==uid||
        row.questBattleId!==marker48.quest||detail?.userQuestBattleResultId!==receipt.id||
        detail.userId!==uid||detail.regularEventId!==g.eventId||
        !['SUCCESSFUL','FAILED'].includes(row.questBattleStatus))return null
     const body=require('./group-battle').restoreResult50(receipt.body,catalog)
     return {id:receipt.id,quest:row.questBattleId,kind:marker48.kind,body:JSON.stringify(body),resumed:true}
   }
   if(profile.battleSession||profile.scene0Session||!last||last.id!==marker48.id||
      uid!==marker48.uid||last.responseVersion!==2)return null
   const row=last.response?.userQuestBattleResultList?.[0]
   if(row?.id!==last.id||row.userId!==uid||row.questBattleId!==marker48.quest||
      !['SUCCESSFUL','FAILED'].includes(row.questBattleStatus))return null
   const body=require('./settlement').restoreResponse48(last,catalog,uid)
   const kind=last.exterminationEventId?'EXTERMINATION_EVENT':last.museumEventId?'REG_ACC':
     ['PUELLA_RAID','SECONDPARTLAST','RAID'].includes(marker48.kind)?marker48.kind:undefined
   return {id:last.id,quest:row.questBattleId,kind,body:JSON.stringify(body),resumed:true}
 }""")
    patch('engine.js','records:[...data],reading}', 'records:[...data],reading,result48:marker48}')
    patch('engine.js','last===head&&lastReading===reading','last===head&&lastReading===reading&&lastMarker48===marker48')
    patch('engine.js','last=head;lastReading=reading','last=head;lastReading=reading;lastMarker48=marker48')
    # questAPI controls the first flush so the reward and marker land together.
    patch('engine.js','flush().catch(()=>{})\n   return result',
          'if(!dispatch48)flush().catch(()=>{})\n   return result')
    patch('engine.js','window.iosGame={',API+r"""
   readResult48,
   async ackResult48(id){
     if(blocked||!marker48||marker48.id!==id)return
     const old=marker48
     marker48=null
     try{await flush()}catch(e){if(!marker48)marker48=old;throw e}
   },
   async restartQuest483(row){
     const {userQuestBattleResultId:id,questBattleId:quest,recoveryEpoch:epoch}=row
     if(!ordinaryPaid(requireReservation(id,quest,epoch)))throw Error('invalid restart')
     const start=recovery('restart',{userQuestBattleResultId:id,recoveryEpoch:epoch})
     const current=requireReservation(id,quest,epoch+1)
     const record=start.userQuestBattleResultList?.[0],params=start.offlineRecoveryStartParams
     if(!ordinaryPaid(current)||record?.id!==id||record.questBattle?.questBattleId!==quest||
        params?.questBattleId!==quest)throw Error('restart mismatch')
     // Read the engine's frozen LOTTERY response before pushing Qb. Never start
     // a second reservation or replay the caller's stale native request fields.
     const reply=session.dispatch('POST','/magica/api/quest/native/get',JSON.stringify({userQuestBattleResultId:id}))
     if(reply.status!==200||reply.body?.resultCode==='error'){
       const code=String(reply.body?.errorCode||'error').replace(/[^a-zA-Z0-9_]/g,'').slice(0,27)
       window.__mgStory18?.('failed','271_fetch_'+code,reply.status)
       throw Error('restart read failed')
     }
     const web=reply.body?.webData,paid=web?.userQuestBattleResultList?.[0]
     if(web?.gameUser?.userQuestBattleResultId!==id||
        web.userQuestBattleResultList?.length!==1||paid?.id!==id||paid.userId!==record.userId||
        paid.questBattleStatus!=='LOTTERY'||paid.questBattle?.questBattleId!==quest)
       throw Error('restart data unavailable')
     await flush()
     requireReservation(id,quest,epoch+1)
     return {reply,params,quest:record.questBattle}
   },
   async questAPI(path,body,row){
     if(!['/magica/api/quest/native/get','/magica/api/quest/native/result/send'].includes(path))
       throw Error('invalid quest path')
     const {userQuestBattleResultId:id,questBattleId:quest,recoveryEpoch:epoch}=row
     const sending=path.endsWith('/result/send')
     if(blocked)throw Error('正在恢复存档')
     if(sending&&retry48?.id===id){
       const prior=retry48
       if(prior.body!==body||prior.epoch!==epoch||prior.quest!==quest)throw Error('conflicting quest retry')
       await flush()
       if(retry48===prior)retry48=null
       return prior.reply
     }
     const p=requireReservation(id,quest,epoch)
     const event=(p.recoveryKind||p.eventKind50)?special50(p):false
     if(p.scene0StoryOnly||p.tutorialPreparation||
        (event?p.recoveryKind!==row.recoveryKind||p.eventKind50!==row.eventKind50||
           (sending&&p.preparationOnly):p.recoveryKind||p.eventKind50||!(canCancelPreparation(p)||ordinaryPaid(p))))
       throw Error('invalid quest session')
     const data=JSON.parse(body)
     if(data.userQuestBattleResultId!==id)throw Error('quest mismatch')
     let reply
     dispatch48=sending
     try{reply=session.dispatch('POST',path,body)}finally{dispatch48=false}
     if(sending&&reply.status===200&&reply.body?.resultCode==='success'){
       const result=reply.body.userQuestBattleResultList?.[0]
       if(reply.body.userQuestBattleResultList?.length!==1||result?.id!==id||result.questBattleId!==quest||
          !['SUCCESSFUL','FAILED'].includes(result.questBattleStatus))throw Error('invalid quest receipt')
       if(event&&p.recoveryKind==='GROUP_BATTLE_EVENT'){
         const detail=reply.body.UserRegularEventGroupBattleResultList?.[0]
         if(detail?.userQuestBattleResultId!==id||detail.userId!==result.userId||
           (detail.groupBattleStatus==='SIMULATE')===p.attemptCharged)throw Error('invalid heart receipt')
       }
       marker48={id,quest,uid:result.userId,kind:p.recoveryKind||p.page50}
       retry48={id,quest,epoch,body,reply}
     }
     await flush()
     if(retry48?.reply===reply)retry48=null
     return reply
   },""")

    patch('engine.js','async function connectStorage(){',
          'async function connectStorage(){\n if(window.__mgIO33)return window.__mgIO33')
    source=(Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaSlots.js').read_text(encoding='utf8')
    patch('engine.js','async function run(){',source+'\nasync function run(){')
    # Prefer the existing 32-part raw bank for large full profiles. Preserve
    # mandatory cleared-history encoding and all CAS/readback checks.
    engine=base/'engine.js'
    text=engine.read_text(encoding='utf8')
    if 'var prepared = typeof nativeJson' in text:
        text=once(text,'var prepared = typeof nativeJson', "var prepared = profile.kind!=='full-unlock' && typeof nativeJson")
    text=once(text,'split(raw,LEGACY_PARTS)',"split(raw,profile.kind==='full-unlock'?MAX_PARTS:LEGACY_PARTS)")
    call='const session=await setupGame(P,S,catalog)'
    text=once(text,call,'await launchSlots33(P,catalog)\n '+call+'\n bindSession33(session)')
    engine.write_text(text,encoding='utf8')
    patch('engine.js','document.close();window.mgQuest101.bind();window.mg97.bind()',
          'document.close();window.mgQuest101.bind();window.mg97.bind();slotEntry33()')
