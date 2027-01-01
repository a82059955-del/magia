# SPDX-License-Identifier: GPL-3.0-only
"""Second-part glass encounter and the five occupied teams, after V70."""
from pathlib import Path

from cn_web_v17 import once

_GLASS = """   async glass712(practice,cmd){
     if(blocked||staged60||writing60)throw Error('存档正在读写，请稍后重试。')
     const won=await session.playGlass712(practice,cmd)
     if(!won)return null
     if(blocked||window.iosGame?.glass712!==this.glass712)throw Error('存档已切换，请重新进入镜战。')
     let body=null
     if(!practice){
       const reply=session.dispatch('POST','/magica/api/quest/secondPartLast/whcmClear','{}')
       if(reply.status!==200||reply.body?.gameUser?.isWhcmClear!==true)
         throw Error('镜战结算未能确认，请从主线重新进入。')
       await flush()
       body=reply.body
     }
     // The winning movie is presentation only. Losing a movie callback
     // cannot create or undo a win and the gallery never posts a result.
     const div=window.jQuery?.('#commandDiv')
     if(div?.length&&window.__mgQuestWK){
       await new Promise(resolve=>{
         let closed=false
         function close(){
           if(closed)return
           closed=true
           div.off('.mgGlass712')
           window.removeEventListener('hashchange',close)
           window.removeEventListener('pagehide',close)
           cmd.setWebView(true)
           resolve()
         }
         div.one('nativeCallback.mgGlass712',close)
         window.addEventListener('hashchange',close)
         window.addEventListener('pagehide',close)
         try{cmd.setWebView(false);cmd.playMovie('resource/movie/other/chapter2_mirror_battle_win.usm')}
         catch(_){close()}
       })
     }
     return body
   },
"""

# The route is a UI hint. The owned quest/section rows decide what the user
# actually unlocked. Check for a cutscene lost between a save and a reload.
_ROUTE = """function route712(info,view){
  const story=info.storyInfo.storyIdList,section=info.sectionInfo,quests=info.questInfo;
  const hash=location.hash,alive=()=>location.hash===hash&&c.secondPartLastInfo===info;
  function fail(message){
    if(!alive())return;
    f.setWebView(true);c.tapBlock(false);
    if(message)window.iosGame.notice(message);
    d({url:'#/MainQuest'});
  }
  if(!section||section.sectionId!==103305||!section.canPlay||section.cleared||
     quests.length!==6||quests.some((row,i)=>row.questBattleId!==1033051+i))
     return fail('终章进度不完整，请从主线重新进入。');
  const read=new Set((view.userQuestAdventureList||[]).map(row=>row.adventureId));
  function show(id,callback){
    if(!alive())return;
    if(read.has(id)||read.has(id.split('_')[0]))return callback();
    read.add(id);
    c.playStory({cmd:f,ajaxControl:h,storyId:id,fullVoiceSectionId:info.sectionId,
      callback:function(){if(alive())callback()}});
  }
  function onward(){
    if(!alive())return;
    const occupied=q=>q.cleared===true&&q.clearCount>0&&q.genericValue==='CONQUERED';
    const sealed=quests.slice(0,4).every(occupied),head=occupied(quests[4]);
    if(head&&!sealed)return fail('终章压制记录需要核对。');
    const queue=[story.afterMirrorBattle];
    function addEnd(q){
      if(occupied(q)&&q.questBattle.endStory)queue.push(q.questBattle.endStory+'_'+section.section.secret);
    }
    quests.slice(0,4).forEach(addEnd);
    if(sealed)queue.push(story.armAllClear);
    if(head)addEnd(quests[4]);
    function step(){
      if(!alive())return;
      if(queue.length)return show(queue.shift(),step);
      const recent=k==='battleWin'&&quests.slice(0,4).some(q=>q.questBattleId===Number(g)&&occupied(q));
      d({url:head?'#/SecondPartLastBoss':'#/SecondPartLastTop'+(recent?'/'+Number(g):'')});
    }
    step();
  }
  if(info.battleInfo.isMirrorBattleWin===true)return onward();
  show(story.beforeMirrorBattle,async function(){
    try{
      f.setWebView(true);c.ready.hide();c.tapBlock(false);
      const result=await window.iosGame.glass712(false,f);
      if(!alive())return;
      if(!result)return fail();
      c.responseSetStorage(result);info.battleInfo.isMirrorBattleWin=true;
      onward();
    }catch(e){fail(e.message)}
  });
}"""

_GALLERY = """(async function(){
    if(b.mgPractice712)return;
    const hash=location.hash;
    b.mgPractice712=true;
    try{await window.iosGame.glass712(true,h)}
    catch(e){if(location.hash===hash)window.iosGame.notice(e.message)}
    finally{
      b.mgPractice712=false;
      if(location.hash===hash){h.setWebView(true);if(b.bgm)h.startBgm(b.bgm);b.tapBlock(false)}
    }
  })()"""


def engine712(s):
    script = Path(__file__).with_name('cn_finale712.js').read_text(encoding='utf8')
    marker = '    var secondPartOpeningEntry=null;'
    s = once(s, marker, marker+'\n'+script)
    s = once(s, 'secondPartOpeningEntry={id:id,owner:owner,rev:saved.revision};',
             'secondPartOpeningEntry={id:id,owner:owner,rev:saved.revision,open712:user.isWhcmClear!==true};')
    marker = "if(!before&&!won)throw Error('second_part_mirror_opening_not_read');"
    s = once(s, marker, marker+"""
        if(!won&&entry.earned712!==true)throw Error('second_part_mirror_unfinished');
        entry.earned712=false;""")
    # The existing page binds bulkSave to its revision. A successful story
    # registration or an unconquer action is part of that very same visit.
    for key, profile in [('mirrorRead', 'mirrorCopy'), ('release', 'copy')]:
        s = once(s, f'if({key}.changed)save(id,{profile},saved.revision);return ok({key}.body);',
                 f'if({key}.changed)saveFinale712(saved,id,{profile});return ok({key}.body);')
    marker = 'return {dispatch:function(method,url,input){return dailyTower.withCatalogValidation'
    s = once(s, marker, marker.replace('{dispatch:', '{playGlass712:playGlass712,dispatch:'))
    marker = ' window.iosGame={\n   special50,'
    return once(s, marker, ' window.iosGame={\n'+_GLASS+'   special50,')


def router712(s):
    # Retain the original forced-loss story route for the preceding 1033044.
    a = s.index('v=function(a){var b=!1,c=a.model.secondPartLastInfo.questInfo')
    b = s.index('x=function(a){var b=a.model;if(k&&"forceLoseBattle"==k)', a)
    c = s.index('else b.secondPartLastInfo.battleInfo.isMirrorBattleWin?', b)
    e = s.index('d=function(a){a=a.url;k=g=null;', c)
    s = s[:a]+'route712='+_ROUTE+','+s[b:c]+'else route712(b.secondPartLastInfo,n)},'+s[e:]
    s = once(s, 'b&&(k=b);a&&(g=a);', 'k=b||null;g=a||null;')
    for key in ('gameUser', 'userSectionList', 'userQuestBattleList', 'userQuestAdventureList'):
        s = once(s, '{id:"'+key+'"}', '{id:"'+key+'",refresh:true}')
    return s


def collection712(s):
    s = once(s, "window.iosGame.notice?.('当前国服引擎缺少前置镜战场景，剧情进度已保留。')", _GALLERY)
    return once(s, 'location.href=103305==this.model.sectionId?"#/SecondPartLastRouter":',
                '103305==this.model.sectionId&&this.model.cleared?window.iosGame.notice("本节已通关，可在图鉴中重看剧情或练习镜战。"):location.href=103305==this.model.sectionId?"#/SecondPartLastRouter":')


def release712(s):
    # Update both the visible stage and the model used by formation after a
    # confirmed release. The server returns the released arm and the head.
    marker = 'a.responseSetStorage(b);c.model.battleStatus="CANPLAY";'
    s = once(s, marker, """const info=a.secondPartLastInfo,rows=b.userQuestBattleList||[];
      const arm=rows.find(q=>q.questBattleId===c.model.questModel.questBattleId),
            head=rows.find(q=>q.questBattleId===1033055);
      if(!arm||!head||arm.genericValue!=='CANPLAY'||head.genericValue!=='LOCK'){
        a.tapBlock(false);location.href='#/SecondPartLastRouter';return;
      }
      for(const row of [arm,head]){
        const old=info.questInfo.find(q=>q.questBattleId===row.questBattleId);
        if(old)Object.assign(old,row);
      }
      info.battleInfo.battle5Status='LOCK';
      """+marker)
    return once(s, 'window.isLocal?setTimeout(function(){f({})},3E3):h.ajaxPost(a.linkList.secondPartLastUnconquered',
                'h.ajaxPost(a.linkList.secondPartLastUnconquered')


def stage_finale712(web):
    web = Path(web)
    changes = {}
    def apply(name, patch):
        path = web / name
        if path.exists():
            changes[path] = patch(path.read_text(encoding='utf8'))

    prefix = 'js/quest/secondPartLast/'
    apply('engine.js', engine712)
    apply('entry.js', lambda s: once(s, "const opening=c==='game:351,resource/movie/other/op_movie3.usm'",
                                     "const opening=c==='game:351,resource/movie/other/op_movie3.usm'||c==='game:351,resource/movie/other/chapter2_mirror_battle_win.usm'"))
    apply(prefix+'Router.js', router712)
    apply(prefix+'ConvertModel.js', lambda s: once(s, 'a.questBattle.sectionId==e&&b.push(a)',
          'a.questBattle?.sectionId==e&&a.questBattleId>=1033051&&a.questBattleId<=1033056&&b.push(a)'))
    apply(prefix+'parts/StagePartsView.js', release712)
    apply('js/collection/StoryCollection.js', collection712)
    for path, data in changes.items():
        path.write_text(data, encoding='utf8')
