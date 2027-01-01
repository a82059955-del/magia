# SPDX-License-Identifier: GPL-3.0-only
"""Expose active archived events in QuestUtil and keep the two Rumors playback tickets live."""
import json
import re
from pathlib import Path

from cn_history71 import windows71
from cn_web_v17 import once


def _tabs(source):
    rows = [[event, kind, first, end] for event, (first, end, kind) in windows71(source).items() if kind]
    return json.dumps(rows, separators=(',', ':'))


# A page-local hint. Do not fabricate an event master, a shop, a quest row,
# or persisted progress. QuestUtil retains its normal eventList priority.
_TAB = r"""function archiveTab7111(result,profile,catalog,path){
      if(result.status===200 && /^\/magica\/api\/page\/(MainQuest|SubQuest|CharaQuest|EventQuest)$/.test(path)
         && profile.contentClock && profile.contentClock.mode==='historical'
         && (profile.activityOverride||{}).ordinarySelectionId!=='none'
         && (catalog.activityOverrideScope||{}).ordinarySelectionId!=='none'){
        var when7111=result.body.currentTime;
        var item7111=/* TABS */[].find(function(row){return row[2]<=when7111 && when7111<row[3];});
        if(item7111)result.body.cnArchiveTab7111={eventId:item7111[0],eventType:item7111[1]};
      }
    }
    """

# Later editions lack a dedicated CN quest tab. Fit the matching 680x180
# MyPage banner into the original 180x50 tab. The story title is 552x54.
def _art(source):
    ids = {1101, 1102, 1106, 1109, 1122, 1123, 1129, 1158}
    matches = re.findall(r'\[(\d+),\d+,"(\d+)","#/?Event(?:SingleRaid|Accomplish)Top"', source)
    images = {int(key): image for key, image in matches if int(key) in ids}
    if images.keys() != ids:
        raise ValueError('missing archive banner for quest tab')
    return """
if(d===archive7111){
  var image7111=""" + json.dumps(images, separators=(',', ':')) + """[d.eventId];
  if(image7111)b='url("/magica/resource/image_web/banner/announce/banner_'+image7111+'_m.png") center / contain no-repeat';
}
"""


def stage_raid7111(web):
    web = Path(web)
    file = web / 'engine.js'
    body = file.read_text('utf8')
    art = _art(body)
    marker = 'function mainPage(profile,catalog,params,path,homeGet) {'
    body = once(body, marker, _TAB.replace('/* TABS */[]', _tabs(body)) + marker)
    marker = 'var result=mainPage(saved.profile,catalog,params,path,!!entry && !entry.post);'
    body = once(body, marker, marker + '\n      archiveTab7111(result,saved.profile,catalog,path);')
    marker = 'var searchPage=page(saved.profile.state,catalog,params,false);'
    body = once(body, marker, marker + '\n          archiveTab7111(searchPage,saved.profile,catalog,path);')
    # Read-only maps still use the native battle template. Give the first
    # row an accurate reason when the service cannot issue a formation.
    marker = 'if(!cap||!rumorsAllowed(p,x,cap))return response;'
    body = once(body, marker, """if(!cap||!rumorsAllowed(p,x,cap)){
        if(cap&&p.kind==='full-unlock')cap.lock7111='全解锁档仅供回顾本期活动。请使用进度档或已完成教学的新号档出击。';
        else if(cap&&(p.battleSession||p.scene0Session||p.state.gameUser.userQuestBattleResultId))
          cap.lock7111='请先在主页处理未完成的战斗。';
        else if(cap&&old&&old.owner===p.state.gameUser.userId&&old.last>contentTime())
          cap.lock7111='活动进度已到 '+old.last+'。请在历史活动中重新选择本期，或将档案时间调到该时间以后。';
        return response;
      }""")
    marker = 'profiles.localSupportAccess(p.state,c,c.battle.localHelpers[k],contentTime());}))return response;'
    body = once(body, marker, marker.replace('return response;',
        "{cap.lock7111='当前没有可用的助战角色，请检查助战设置和档案日期。';return response;}"))
    file.write_text(body, 'utf8')

    file = web / 'js/quest/QuestUtil.js'
    body = file.read_text('utf8')
    marker = 'k.each(a,function(a,b){-1<C.indexOf(a.eventType)&&(d=a)});'
    body = once(body, marker, marker + """
var archive7111=!d && z.getPageJson()?.cnArchiveTab7111;
if(archive7111 && ['SINGLERAID','ACCOMPLISH'].includes(archive7111.eventType)) d=archive7111;
""")
    marker = 'if(d.eventType==="DAILYTOWER"&&d.cnOfflineTextHeader'
    body = once(body, marker, art + marker)
    file.write_text(body, 'utf8')

    file = web / 'js/event/singleraid/EventSingleRaidTop.js'
    body = file.read_text('utf8')
    # Both editions use the same code from the Android overlay, but retain
    # different, validated story IDs. Apply changes only inside those handlers.
    def both(before, after):
        nonlocal body
        if body.count(before) != 2:
            raise ValueError('unexpected Rumors player near ' + before)
        body = body.replace(before, after)

    both("ul.appendChild(li);if(eligible){li.removeAttribute('aria-disabled');li.removeAttribute('aria-disabled');",
         """ul.appendChild(li);
      if(!eligible&&!mission&&!review&&(id===507501||id===512201)){
       li.title=cap.lock7111||'当前档案无法在这个日期出击，请检查活动进度或未完成的战斗。';
       li.setAttribute('aria-description',li.title);
       li.addEventListener(a.cgti,function(e){
        if(dead||mission||review||rumorsBusy||!root.contains(li)||e.defaultPrevented)return;
        e.preventDefault();
        if(!a.isScrolled()&&!a.isDoubleTouch())window.iosGame?.notice(li.title);
       });
      }
      if(eligible){li.removeAttribute('aria-disabled');""")
    both('var visit=selected?rumorsChoice:null;', '''var visit=selected?rumorsChoice:null,serial7111=a.routeSerial716;
 function failed7111(reason){
  if(dead||!rumorsBusy||rumorsSequence!==x)return;
  restoreRumors();
  window.__mgStory18?.("failed","7111_raid_"+x.story,reason);
  window.iosGame?.notice(reason===1?"未找到活动剧情 "+x.story+"，请检查剧情资源。":
    "活动剧情 "+x.story+" 未完成，请重新点击关卡。");
 }''')
    both('return !dead&&root.isConnected&&!review&&(visit?',
         "return !dead&&root.isConnected&&!review&&(!a.onScreen716||a.onScreen716('EventSingleRaidTop',serial7111))&&(visit?")
    # A page GET emits a synthetic nativeCallback. A one-shot handler would
    # consume it, spend the story ticket and discard the actual response.
    both("rumorsSignal.one('nativeCallback.rumorsNative11',function(ev,ret){", """
  rumorsSignal.on('nativeCallback.rumorsNative11',function receive7111(ev,ret){
   if(ret&&(ret.mgPageEcho716||ret.mgReceipt491||ret.storyId&&ret.storyId!==x.story))return;
   rumorsSignal.off('nativeCallback.rumorsNative11',receive7111);""")
    both("rumorsHidden=true;d.setWebView(false);\n  d.startStory(x.story,x.stage==='opening'?{canAuto:false,canOpenLog:false}:{});",
         """rumorsHidden=true;d.setWebView(false);
  window.__mgStory18?.("requested","7111_raid_"+x.story,0);
  if(d.startStory(x.story,x.stage==='opening'?{canAuto:false,canOpenLog:false}:{})===false)failed7111(3);""")
    both("}catch(failedLaunch){restoreRumors();}}\n  if(x.stage==='opening')launch();else rumorsDelay=setTimeout(launch,500);",
         """}catch(failedLaunch){failed7111(3);}}
  function probe7111(){
   if(!present())return restoreRumors();
   if(a.checkEventStory717)a.checkEventStory717(x.story,launch,function(){failed7111(1);});
   else launch();
  }
  if(x.stage==='opening')probe7111();else rumorsDelay=setTimeout(probe7111,500);""")
    file.write_text(body, 'utf8')
