# SPDX-License-Identifier: GPL-3.0-only
"""Keep the original quest and event result steps, observing their actual animations."""

from pathlib import Path
import re

from cn_web_v26 import touch_guard483


# Each view has at most one input gate. Its successor can own a different
# animation on the same DOM node. Never let a detached view act on a new
# result, even when the route is reused or the animation was cancelled.
_VIEW = r'''
function afterResult62(view,selector,animation,done) {
  const el=view.el, route=location.hash, node=selector?el.querySelector(selector):el;
  view.cancelResult62?.();
  view.cancelResult62=window.__mgMotion62(node,animation,()=>{
    view.cancelResult62=null;
    if(view.el===el&&el.isConnected!==false&&location.hash===route)done.call(view);
  });
}
'''

# Preserve the router's own listeners for readyFadeOut. The original code
# used an unqualified .off(), which removed unrelated transitions as well.
_READY = r'''
function afterReady62(app,done) {
  const el=app.ready.target, route=location.hash, owner=app.pageObj, generation=app.ready.epoch62;
  return window.__mgMotion62(el,"readyFadeIn",()=>{
    if(route===location.hash&&app.pageObj===owner&&generation===app.ready.epoch62&&
       app.ready.target===el&&el.isConnected!==false)done();
  },()=>app.addClass(el,"preNativeFadeIn"));
}
'''


def _once(source, old, new):
    if source.count(old) != 1:
        raise ValueError('V62 result anchor changed: ' + old[:88])
    return source.replace(old, new, 1)


def _range(source, first, end, patch):
    if source.count(first) != 1:
        raise ValueError('V62 result step changed: ' + first[:80])
    start = source.index(first)
    stop = source.index(end, start)
    return source[:start] + patch(source[start:stop]) + source[stop:]


def _unbind(source, key, method, count=1):
    pattern = (r'\b\w\["(?:webkitTransitionEnd|webkitAnimationEnd|webkitanimationend|animationend) '
               + re.escape(key) + r'"\]\s*=\s*this\.' + method + ';')
    out, n = re.subn(pattern, '', source)
    if n != count:
        raise ValueError(f'V62 result bindings changed for {key}: {n} expected {count}')
    return out


def _quest(s):
    # A drop can have an item but no chest. A witch gauge can also consume
    # every item. Neither case has a .maskWrap capable of firing an event.
    s = _unbind(s, '#itemResult .maskWrap', 'itemAnimEnd', 4)
    s = _once(s, 'setTimeout(function(){d.stepObserver("items")},500)',
              'setTimeout(()=>{if(this===d&&this.el.isConnected!==false)this.stepObserver("items")},500)')
    s = _range(s, 'itemFunc:function(){', 'spliteRoling:function', lambda _: '''
itemFunc:function(){
  if(this!==d||this.items62||this.runRetry||this.leaving62)return;
  this.items62=true;
  this.countUp(0,this.userQuestResult.riche,a.doc.getElementById("goldNum"));
  const items=a.doc.getElementById("getItemList");
  a.addClass(a.doc.getElementById("itemResult"),"anim");
  if(!this.isEventWitchGaugeBattle){
    if(this.canRetry&&!this.model.questLoop)a.addClass(a.doc.getElementById("retryWrap"),"active");
    if(items.getElementsByTagName("li").length)h.startSe(1604);
  }
  afterResult62(this,"#itemResult .maskWrap",
    ["itemBoxOpen","rareItemBoxOpen","SSRItemBoxOpen","addedItemBoxOpen"],function(){
      if(this===d&&!this.runRetry&&!this.leaving62&&!this.questDisableFlg)this.itemAnimEnd();
    });
},''')
    # Retain the actual story/registration/skip and tutorial continuations
    # verbatim. Retry, auto-quest and returning from this result are exclusive.
    # The original route builder already handles an absent section (for
    # example on reopening a historical result). Use its chosen destination
    # even if that section is no longer in userSectionList.
    def section(code):
        code = _once(code, ',k=!0;l.each(c,', ',k=!0,kind62=n?.toJSON()?.section?.questType;l.each(c,')
        return code.replace('n.toJSON().section.questType', 'kind62')
    s = _range(s, 'storyCheck:function(b,c,d,f){', 'if(window.isBrowser)', section)

    def story(old):
        story_body = old[old.index('$("#commandDiv").on("nativeCallback"'):
                         old.index('});else $(a.ready.target).on("webkitAnimationEnd"')]
        tutorial = old[old.index('if(a.tutorialId&&a.tutorialUtil[a.tutorialId])a.tutorialUtil[a.tutorialId]();else location.href=d'):
                       old.index('});a.addClass(a.ready.target,"preNativeFadeIn")')]
        return '''else{
    if(this.leaving62||this.runRetry||this.questDisableFlg)return;
    this.leaving62=true;
    this.cancelResult62?.();
    this.cancelResult62=afterReady62(a,()=>{
      if(this.el.isConnected===false)return;
      h.changeBg(k?"web_black.jpg":a.background);
      h.endQuest();
      if(k){''' + story_body + '''}else{''' + tutorial + '''}
    });
  }
},'''
    s = _range(s, 'else{if(k)$(a.ready.target).on("webkitAnimationEnd"', 'autoQuest:function(b)', story)
    s = _once(s, 'autoQuest:function(b){if(!this.questDisableFlg)',
              'autoQuest:function(b){if(!this.leaving62&&!this.runRetry&&!this.questDisableFlg)')
    s = _once(s, 'if(!a.isScrolled()&&this.canRetry){this.runRetry=!0;',
              'if(!this.leaving62&&!this.runRetry&&!this.questDisableFlg&&!a.isScrolled()&&this.canRetry){this.runRetry=!0;')
    s = _once(s, 'removeView:function(){(this.waiting483',
              'removeView:function(){this.cancelResult62?.();(this.waiting483')
    return s


def _group_result(s):
    s = _unbind(s, '.touchScreenStart', 'touchScreenStart', 4)
    s = touch_guard483(s, 'c', 'a', '#touchScreen', 'touchScreen:function(c)')
    s = _once(s, 'e&&a.removeClass(e,"show");this.playResult()',
              'if(this.el.isConnected===false)return;e&&a.removeClass(e,"show");this.playResult()')
    s = _once(s, 'a.addClass(c,"show")},turnInfoBtn:',
              '''a.addClass(c,"show");
afterResult62(this,".touchScreenStart","regularEventResultFrame02",this.touchScreenStart)
},turnInfoBtn:''')
    s = _once(s, 'a.isScrolled()||this.gbCommon.changeScene("PAGE_BOSS")',
              'if(!this.left62&&!this.claimScrolled35(c)){this.left62=true;this.gbCommon.changeScene("PAGE_BOSS")}')
    return _once(s, 'removeView:function(){this.off();', 'removeView:function(){this.cancelResult62?.();this.off();')


def _opening(s, app, cmd, ajax):
    # The event pages used to trigger a synthetic end if the ready
    # class was present, even when the fade was still running.
    first = '?($('+app+'.ready.target).off(),$('
    if s.count(first) != 1:
        raise ValueError('V62 event story fade changed')
    start = s.index(first)
    end = s.index(',"preNativeFadeIn")):', start)+len(',"preNativeFadeIn"))')
    body = s[s.index(ajax+'.ajaxPost(', start):s.index('),'+app+'.ready.target.classList.contains', start)]
    return s[:start]+'?afterReady62('+app+',function(){'+cmd+'.changeBg("web_black.jpg");'+body+')'+s[end:]


def _group(s):
    # Listen for the current scene's #mainContent, not another scene's
    # bubbling animation. Keep the common router's listener in place.
    s = _range(s, 'if(!G){w||(w=new W);var f=function(b){$(a.ready.content)', 'D&&(',
               lambda _: 'if(!G){w||(w=new W);G=!0}')
    s = _once(s, 'a.ready.hide()};var X=',
              'a.ready.hide({afterContent62:()=>{if(cnSceneAlive())a.androidKeyStop=false}})};var X=')
    s = _range(s, '$(a.ready.content).off("webkitAnimationEnd")', 'C=v=G=', lambda _: '')
    s = _unbind(s, '.animationEnd', 'animationEnd', 4)
    s = _once(s, 'a.doc.getElementById("curtain").className="show";setTimeout(',
              '''a.doc.getElementById("curtain").className="show";
afterResult62(this,".clearLight.animationEnd","regularEventFirstCutinClearLight",this.animationEnd);setTimeout(''')
    return _opening(s, 'a', 'm', 'p')


def _accomplish(s):
    s = _unbind(s, '#rewardArea', 'stageClear')
    s = _once(s, 'f.getBaseData(b.getNativeObj());setTimeout(function(){f.startSe(1501)},500)},stageClear:',
              '''f.getBaseData(b.getNativeObj());setTimeout(function(){f.startSe(1501)},500);
afterResult62(this,"#rewardArea","fadeInAnime",this.stageClear)},stageClear:''')
    s = _once(s, 'finish:function(){this.off();this.remove();if("debug"',
              'finish:function(){if(this.left62)return;this.left62=true;this.off();this.remove();if("debug"')
    return _opening(s, 'b', 'f', 'p')


def _raid(s):
    def fade(old):
        code = old[old.index('t.ajaxPost(b.linkList.userQuestAdventureRegist'):
                   old.index('b.addClass(b.ready.target, "preNativeFadeIn")')]
        return 'afterReady62(b,function(){g.changeBg("web_black.jpg");\n        '+code.rstrip()

    return _range(s, '$(b.ready.target).on("webkitAnimationEnd", function()', '\n    },\n    G = function()', fade)


def _boss(s, main):
    # The two raid pages use the same animation names. Preserve their
    # separate DP, inventory and retry policies. The raid top owns endQuest.
    selector, name, fn = (('#count', 'damageNumAnimation', 'countDamageNum') if main else
                          ('.rewardItemContent', 'rewardItemContentAnimation', 'touchScreen'))
    s = _unbind(s, selector, fn)
    # Reuse the ordinary result view's gesture validation in both editions.
    s = re.sub(r'events:\s*function\(\)\s*\{\s*var b\s*=\s*\{\};',
               'events:function(){var b={};', s)
    s = s.replace('movePage: function(b)', 'movePage:function(b)')
    s = touch_guard483(s, 'b', 'a', '#touchScreen', 'movePage:function(b)')
    s = _once(s, 'this.setSE("SE1")',
              f'this.setSE("SE1");afterResult62(this,"{selector}","{name}",this.{fn})')
    if main:
        # The counter template contains decimal sprites and a comma only.
        # Other locale separators would never satisfy the count comparison.
        s = _once(s, '.totalDamage.toLocaleString()', '.totalDamage.toLocaleString("en-US")')
        s = _once(s, 'function b(b, f, e)' if 'function b(b, f, e)' in s else 'function b(b,f,e)',
                  'const view62=this;function b(b,f,e)')
        s = _once(s, 'var d = Number(a.doc.getElementById("count")' if 'var d = Number(a.doc.getElementById("count")' in s
                  else 'var d=Number(a.doc.getElementById("count")',
                  'if(view62.el.isConnected===false){clearInterval(c[f]);return}var d=Number(a.doc.getElementById("count")')
        s = _once(s, 'a.addClass(a.doc.getElementById("touchScreen"),',
                  'if(view62.el.isConnected===false)return;a.addClass(a.doc.getElementById("touchScreen"),')
    else:
        s = _once(s, 'this.model.isRetry && (d.changeBg' if 'this.model.isRetry && (d.changeBg' in s else
                  'this.model.isRetry&&(d.changeBg',
                  'this.model.isRetry&&!this.left62&&(this.left62=true,d.changeBg')
    return _once(s, 'a.isScrolled() || (location.href = ' if 'a.isScrolled() || (location.href = ' in s else
                 'a.isScrolled()||(location.href=', 'this.left62||this.claimScrolled35(b)||(this.left62=true,location.href=')


def _extermination(s):
    for key, method in [('.clearChara', 'stageClear'), ('#magicCircle', 'stageClearSecond'),
                        ('#BattleClear_occup', 'stageClearFinal'), ('#AllBattleClear_occup', 'rewardShow'),
                        ('#AllKekkai_flont', 'finish')]:
        s = _unbind(s, key, method)
    # A defeat may still have a played quest ID. There is no victory cut-in
    # unless the persisted area was conquered. Preserve V50's deck filter.
    s = _once(s, 'm.questBattleId==d.clearID&&(r="start"',
              'm.questBattleId==d.clearID&&d.clearCount>0&&a.get("userQuestStatus")[f]==="CONQUERED"&&(r="start"')
    s = _range(s, 'if(f.deck===\'\' && r===\'start\'', '}this.stageModels[c-1]=', lambda _: '')
    s = _range(s, 'd._clearFlag&&(b.doc.getElementById("RegularEventExterminationBattleSelect")',
               '},bossListSet:', lambda _: '''
if(d._clearFlag){
  b.androidKeyStop=true;
  b.doc.getElementById("RegularEventExterminationBattleSelect").classList.add("dontTap");
  afterResult62(this,".stageWrap.start.CONQUERED .clearChara","charaIn",this.stageClear);
}''')
    s = _range(s, 'stageClear:function(){if(this.mgMissing50){',
               'b.doc.getElementById("RegularEventExterminationBattleSelect").classList.remove', lambda _: '''
stageClear:function(){
  const row=this.stageModels[this.clearIndex];
  if(n!==this||!d?._clearFlag||!row||row.get("battleStatus")!=="CONQUERED"||
     row.get("questModel")?.questBattleId!==e.playedQuestBattleId)return;
''')
    s = _once(s, 'setTimeout(function(){g.startSe(1501)},500)},stageClearSecond:',
              '''setTimeout(function(){g.startSe(1501)},500);
afterResult62(this,"#magicCircle","magicCircleRotate",this.stageClearSecond)},stageClearSecond:''')
    s = _once(s, 'setTimeout(function(){g.startSe(1502)},500)},stageClearFinal:',
              '''setTimeout(function(){g.startSe(1502)},500);
afterResult62(this,"#BattleClear_occup","ShowAnim",this.stageClearFinal)},stageClearFinal:''')
    s = _once(s, 'finish:function(){this.off();this.remove();this.itemImgPartsView',
              'finish:function(){if(this.left62)return;this.left62=true;b.androidKeyStop=false;this.off();this.remove();this.itemImgPartsView')
    s = _once(s, 'setTimeout(function(){g.startSe(1501)},500)},rewardShow:',
              '''setTimeout(function(){g.startSe(1501)},500);
afterResult62(this,"#AllBattleClear_occup","fadeInAnime",this.rewardShow)},rewardShow:''')
    s = _once(s, 'b.addClass(b.doc.getElementById("allClearAnimation"),"next")},finish:',
              '''b.addClass(b.doc.getElementById("allClearAnimation"),"next");
afterResult62(this,"#AllKekkai_flont","nextPageAnime",this.finish)},finish:''')
    return s


def _extermination_top(s):
    s = _unbind(s, '.animationEnd', 'animationEnd', 12)
    # Each cut-in has its own lifetime. Never let an event from the flash
    # open the next panel twice, or a missing layer disable the next tap.
    step = 'b.doc.getElementById("overlapContainer").appendChild(this.render().el);'
    names = {'clearCutinContainer': 'exterminationTopClearCutinCurtain',
             'allClearCutinContainer': 'exterminationTopAllClearCutinCurtain',
             'changeAllClearCutinContainer': 'exterminationTopClearFadeIn'}
    for container, name in names.items():
        hook = f'afterResult62(this,".bg_white.animationEnd","{name}",this.animationEnd);'
        s = _range(s, 'id:"'+container+'"', 'animationEnd:function(a)', lambda old: _once(old, step, step+hook))
    s = _once(s, 'setTimeout(function(){new A;this.removeView()}.bind(this),300)',
              'afterResult62(this,"","common_fade_out",function(){new A;this.removeView()})')
    s = _range(s, 'animationEnd:function(a){switch(a.originalEvent.animationName)', '},removeView:function(){this.off();', lambda _: '''
animationEnd:function(){
  b.doc.getElementById("RegularEventExterminationTop").classList.add("allClear");
  b.doc.getElementById("changeAllClearInfo").classList.add("show");
  afterResult62(this,"#changeAllClearInfo","exterminationTopClearInfoOpen",function(){
    b.doc.getElementById("changeAllClearTouchScreen").classList.add("show");
    this.tapBlock=false;
  })
},tap:function(a){
  a.preventDefault();
  if(b.isScrolled()||this.tapBlock)return;
  this.tapBlock=true;
  this.el.classList.add("fadeOut");
  afterResult62(this,"","common_fade_out",this.removeView)
''')
    return _opening(s, 'b', 'e', 'p')


def stage_result_pages62(web):
    pages = {
        'view/quest/QuestResultView': (_quest, _VIEW + _READY),
        'regularEvent/groupBattle/RegularEventGroupBattleTop': (_group, _VIEW + _READY),
        'regularEvent/groupBattle/view/ResultPageView': (_group_result, _VIEW),
        'regularEvent/extermination/RegularEventExterminationBattleSelect': (_extermination, _VIEW),
        'regularEvent/extermination/RegularEventExterminationTop': (_extermination_top, _VIEW + _READY),
        'regularEvent/accomplish/RegularEventAccomplishTop': (_accomplish, _VIEW + _READY),
        'event/raid/EventRaidTop': (_raid, _READY),
    }
    for route in ('event/EventWalpurgis', 'quest/puellaHistoria/lastBattle'):
        pages[route+'/QuestResultMainBoss'] = (lambda s: _boss(s, True), _VIEW)
        pages[route+'/QuestResultSubBoss'] = (lambda s: _boss(s, False), _VIEW)
    changed = {}
    for name, (patch, helpers) in pages.items():
        path = Path(web) / 'js' / (name+'.js')
        old = path.read_text(encoding='utf8')
        if 'function afterResult62(' in old or 'function afterReady62(' in old:
            raise ValueError('Duplicate V62 result stage: '+name)
        try:
            source = patch(old)
            factory = source.index('{', source.index('.split(" ")')) + 1
            changed[path] = source[:factory]+helpers+source[factory:]
        except ValueError as exc:
            raise ValueError(name+': '+str(exc)) from exc
    for path, source in changed.items():
        path.write_text(source, encoding='utf8')


def stage_retry7118(web):
    """Reserve retry space before the experience, chest and item animations."""
    html = web / 'template/quest/QuestResult.html'
    css = web / 'css/quest/QuestResult.css'
    source = css.read_text(encoding='utf8')
    view = (web / 'js/view/quest/QuestResultView.js').read_text(encoding='utf8')
    if ('canRetry:this.canRetry' not in view or 'items7118' in source
            or source.count('width:150px;height:86px;position:absolute;top:-29px;') < 1
            or '#QuestResult #ResultWrap .ResultPopup{' not in source):
        raise ValueError('Changed CN retry geometry')
    # #itemResult is a fixed sibling of #ResultWrap, not a child of the
    # popup. Their vertical offsets must change together, including iScroll.
    # The native list wraps at seven and starts scrolling after fourteen.
    template = _once(html.read_text(encoding='utf8'), '<div id="QuestResult">',
        '<div id="QuestResult" class="<% if(getItems.length<=7){ %>singleRow7118<% } %>'
        '<% if(!missionReward && (!master || !master.length)){ %> noMissions7118<% } %>">')
    template = _once(template, '<div class="resultMarkOver win">',
                     '<div class="resultHead7118"><div class="resultMarkOver win">')
    popup = '<div class="ResultPopup commonFrame1 anim">'
    template = _once(template, popup, '</div>' + popup)
    # Drive layout with the view's actual transitions, including event gauges.
    js = web / 'js/view/quest/QuestResultView.js'
    for op, flag in (('removeClass', 'addClass'), ('addClass', 'removeClass')):
        anchor = f'a.{op}(a.doc.getElementById("itemWrap"),"off")'
        view = _once(view, anchor, anchor + f';a.{flag}(a.doc.getElementById("QuestResult"),"items7118")')
    # Keep the native animations on their own elements. The header and the
    # upper-right reward need separate origins, otherwise shrinking the header
    # pulls the chest across the third mission. Include its glow (-13..172).
    chest = '<div id="missionItemList"'
    template = _once(template, chest, '</div><div class="resultReward7119">' + chest)
    # The original 576px canvas places the item layer at 270 (286 with
    # iScroll) and the panel at 192. Use those insets from a single top edge
    # for every step, including EXP and event gauges. Leave 92px for controls.
    source += '''
#QuestResult{--panel7119:140px;--head7119:.70;--reward7119:.71}
#QuestResult #ResultWrap{top:0;height:100%}
#QuestResult .resultHead7118{transform-origin:50% 0;transform:scale(var(--head7119))}
#QuestResult .resultReward7119{position:absolute;top:0;right:-96px;width:163px;height:190px;
  transform-origin:100% 0;transform:scale(var(--reward7119));z-index:50}
#QuestResult #ResultWrap #missionItemList{right:0;top:16px}
#QuestResult #ResultWrap .ResultPopup{top:var(--panel7119);bottom:auto}
#QuestResult.items7118.singleRow7118 #ResultWrap .ResultPopup{height:266px}
#QuestResult.items7118 #itemResult{top:calc(var(--panel7119) + 78px)}
#QuestResult.items7118.singleRow7118 #itemResult{height:112px}
#QuestResult.items7118 #itemResult.canScroll{top:calc(var(--panel7119) + 94px)}
#QuestResult #retryWrap{bottom:18px;background:none}
#QuestResult #retryWrap #questLoopBtn .b_screen,
#QuestResult #retryWrap #questRetryBtn .b_screen{margin:14px auto 15px}
@media (min-height:616px){
  #QuestResult{--panel7119:182px;--head7119:.90;--reward7119:.91}
}
@media (min-height:648px){
  #QuestResult{--panel7119:208px;--head7119:.91;--reward7119:.96}
}
@media (min-height:708px){
  #QuestResult{--panel7119:228px}
}
#QuestResult.noMissions7118{--panel7119:118px}
'''
    html.write_text(template, encoding='utf8')
    css.write_text(source, encoding='utf8')
    js.write_text(view, encoding='utf8')
