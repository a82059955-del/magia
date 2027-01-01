# SPDX-License-Identifier: GPL-3.0-only
"""Use the existing event ledgers, CN map scenes and quest result pages."""
from pathlib import Path
from cn_web_v17 import once


# MAIN is the native encounter family even when the web view dispatches to
# SecondPartLastRouter. Bind the route to master + frozen inputs, never a hash.
_SURVIVAL = """    function survival70(a,c){
      var q=a&&a.quest,n=a&&a.native,r=a&&a.record,d=c.battle&&c.battle.quests&&c.battle.quests[1033044];
      function bound(v){
        return v&&v.policy==='survive-turn-limit-v1'&&v.questBattleId===1033044&&v.turnLimit===3;
      }
      return !!(q&&r&&q.questBattleId===1033044&&q.sectionId===103304&&q.sectionIndex===4&&
        r.questBattleId===q.questBattleId&&q.limitTurn===3&&n&&n.battleType==='NO_WIN_ACTION'&&
        n.scenario&&n.scenario.questType==='MAIN'&&n.scenario.limitTurn===3&&
        d&&d.native&&d.native.battleType===n.battleType&&bound(d.victoryRule)&&bound(a.rewardPlan&&a.rewardPlan.victoryRule)&&
        (a.phase==='CREATED'&&r.battleType==='QUEST'||a.phase==='LOTTERY'&&r.battleType===n.battleType&&
         a.nativeResponse&&a.nativeResponse.battleType===n.battleType));
    }
"""
_ROUTE = """      if(kind==='MAIN'){
        if(survival70(a,c))return 'SECONDPARTLAST';
        var index=q.questBattleId-1033050,d=c.battle&&c.battle.quests[q.questBattleId];
        if(q.sectionId===103305&&index>=1&&index<=5&&q.sectionIndex===index&&
            d&&d.mirrorFinale===index&&a.record.deckType===100+index&&
            a.native.battleType==='NO_CONTINUE'&&a.usedAp===0)return 'SECONDPARTLAST';
      }
"""
_RELEASE = """      // The charge is durable. Only the per-attempt active flag ends on
      // abandonment, just as it does on normal result/send (win or loss).
      var bank70=a.quest.questBattleId===5198104?'historicalPillar1198':
          a.quest.questBattleId===5217104?'walpurgis1217':null;
      if(bank70&&out[bank70]&&out[bank70].raid){
        var raid70=out[bank70].raid;
        if(raid70.userId!==owner||raid70.eventId!==a.quest.eventId)
          return failure('offline_recovery_state_mismatch');
        out[bank70]=Object.assign({},out[bank70],{raid:Object.assign({},raid70,{isUseBreak:false})});
      }
"""


def engine70(s):
    marker = "    function paidExitProfile(profile) {"
    s = once(s, marker, _SURVIVAL+marker)
    marker = "      if(kind==='RAID'||kind==='SECONDPARTLAST')return kind;"
    s = once(s, marker, _ROUTE+marker)
    for key in ('record','native'):
        marker = "pending."+key+".battleType==='NO_CONTINUE'"
        s = once(s, marker, marker+"||survival70(pending,catalog)")
    marker = "(!exEntered&&['QUEST','NO_CONTINUE'].indexOf(a.record.battleType)<0)"
    s = once(s, marker, marker[:-1]+"&&!survival70(a,catalog))")
    s = once(s, "      !['QUEST','NO_CONTINUE'].includes(battle.record?.battleType))throw Error('战斗类型无法核对')",
             """      !['QUEST','NO_CONTINUE'].includes(battle.record?.battleType)&&
      !(p.page50==='SECONDPARTLAST'&&quest===1033044&&battle.record?.battleType==='NO_WIN_ACTION'))
     throw Error('战斗类型无法核对')""")
    marker = "      settlement.close1142(out,a);"
    return once(s, marker, marker+'\n'+_RELEASE)


def entry70(s):
    marker = ' const layers=new Set()'
    maps = Path(__file__).with_name('cn_maps70.js').read_text(encoding='utf8')
    s = once(s, marker, marker+'\n'+maps)
    s = once(s, 'if(!layers.size&&!bg)', 'if(!eventScenes70.size&&!layers.size&&!bg)')
    s = once(s, '  if(op===430){mini22(c);return true}', '''  if(eventMap70(c,op))return true
  if(op===430){mini22(c);return true}''')
    s = once(s, "++patrolSerial29;++backgroundSerial;stopMini();", "leaveMaps70(true);++patrolSerial29;++backgroundSerial;stopMini();")
    return once(s, "  ++patrolSerial29;stopMini();composeCancel?.()", "  leaveMaps70(false);++patrolSerial29;stopMini();composeCancel?.()")


def stage_special70(web):
    root = Path(web)
    pending = {}
    for name, patch in (('engine.js', engine70), ('entry.js', entry70)):
        path = root / name
        pending[path] = patch(path.read_text(encoding='utf8'))
    pages70(root, pending)
    for path, body in pending.items():
        path.write_text(body, encoding='utf8')


# Web48 asks for scenes 1006–1009. CN92 has no corresponding map command.
# Reuse the authored card descriptions, normal restrictions and boss popups.
_MIRRORS = """<div style="position:absolute;left:27%;right:5%;top:24%;bottom:21%;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(2,1fr);gap:14px">
<% model.mirrorInfoList.forEach(function(row){
 var open=(row.isOpenEvent||row.sectionId!=0)&&row.overview&&row.overview.title!=="none"; %>
<button class="<%= open?'mgMirror70 TE':'' %>" data-id="<%- row.id %>" <%=open?'':'disabled'%>
 style="position:relative;overflow:hidden;border-radius:16px;border:2px solid #e0c59c;background:#2c2a51;opacity:<%=open?1:0.75%>">
 <% if(open){ %>
 <img style="height:100%;width:100%;object-fit:cover" src="/magica/resource/image_web/page/quest/puellaHistoria/top/synopsis_s_0<%- row.id %>.png">
 <% } %>
 <span style="position:absolute;bottom:0;left:0;width:100%;padding:7px 4px;color:white;font-size:16px;background:#232134da">
 <%- open?row.overview.title:'未解锁' %><%=row.isClear?' ✓':''%></span>
</button>
<% }) %></div>"""

def raid_buttons715(view):
    """Use the client's own GroupRaid point controls on both historical maps."""
    import re
    # The parent template has the Chinese browser control, with an escaped
    # second Underscore pass. Keep its appearance, actual button and hit area.
    button, = re.findall(r'<script[^>]+id="tempForBrowserBtn"[^>]*>(.*?)</script>', view, re.S)
    def point(kind, name):
        raw = once(button.strip(), 'id="pointBtn"', 'id="pointBtn-' + kind + '"')
        raw = once(raw, ' TE pointBtn"', ' TE pointBtn mgRaid70"')
        raw = once(raw, r"<%='<%= model.type %\>'%>", kind)
        raw = once(raw, r"<%='<%= model.btnName %\>'%>", name)
        return once(raw, 'data-type=', 'data-action="' + kind + '" data-type=')

    return """<% var q=model.questInfo.questInfoList; %>
<div class="forBrowserSec">
  <% if(q.subBossList.length){ %><div class="pointBtnSec">""" + point('normal', '随从战') + """</div><% }
  if(q.boss && q.boss.questBattle){ %><div class="pointBtnSec">""" + point('boss', '首领战') + """</div><% } %>
  <div class="c_white ts_black" style="white-space:nowrap"><%- model.bossUseItem.item.name %> × <%- model.bossUseItem.quantity %></div>
</div>
<div class="c_white ts_black" style="position:absolute;top:12%;right:5%;text-align:right;pointer-events:none">
  累计伤害　<%- model.nativeModel.hp %>
  <div class="mgReport70"></div>
</div>
<div id="changeNativeData" class="mgRaid70 btn b_white TE" data-action="reload">
  <span class="b_screen"></span>刷新战报
</div>"""


def replace_span70(s, pattern, replacement):
    import re
    updated, count = re.subn(pattern, lambda _: replacement, s, flags=re.S)
    if count != 1:
        raise ValueError('V70 source changed near '+pattern[:50])
    return updated


def raid70(s):
    s = replace_span70(s, r'a\[f.cgti\s*\+\s*" #changeNativeData"\]\s*=\s*this.changeNativeData;', """
      a[f.cgti+' .mgRaid70']=function(ev){
        ev.preventDefault();
        if(!k||f.isScrolled()||t()||f.g_popup_instance)return;
        const type=ev.currentTarget.dataset.action;
        if(type==='reload')this.reloadAllList();
        else if(type==='normal'||type==='boss'){
          h.startSe(1002);
          this.tapPoint({type});
        }
      };
    """)
    s = replace_span70(s, r'setNativeObj:\s*function\(a\).*?tapPoint:\s*function\(a\)', """
    setNativeObj:function(a){
      const name=a.model.nativeModel.fieldFilename;
      if(/^web_[A-Za-z0-9_]+$/.test(name))h.changeBg(name+'.ExportJson');
    },
    reloadNativeObj:function(a){
      const {stampList,damageList}=a.model.nativeModel;
      const report=this.el.querySelector('.mgReport70');
      if(report){
        const stamp=stampList[0], hit=damageList[0];
        report.textContent=[hit&&hit.userName+'　伤害 '+hit.damage,
          stamp&&stamp.userName+'　'+stamp.comment].filter(Boolean).join(' · ')||'暂无战报';
      }
    },
    tapPoint:function(a)""")
    return replace_span70(s, r'\$\("#commandDiv"\).off\(\);\s*h.popEventStoryRaid\(\);', '')


def mirrors70(s):
    s = once(s, 'a["touchend #nativeTouchWrap"]=this.touchEnd;return a', """
    a[d.cgti+' .mgMirror70']=function(e){
      e.preventDefault();
      if(p&&!d.isScrolled()&&!d.g_popup_instance)
        this.tapMirror({id:Number(e.currentTarget.dataset.id)});
    };return a""")
    s = once(s, 'this.template({model:q})', 'this.template({model:this.model})')
    s = replace_span70(s, r'setNativeObj:function\(a\).*?},touchStart:function', """
    setNativeObj:function(a){
      this.pending70=a.model.itemList.some(row=>row.isClear);
      this.isPlayClearMovie=false;
    },
    open70:function(){
      if(this.pending70){
        this.pending70=false;
        this.setOpenStoryPopup({commonStoryInfo:n});
      }
    },touchStart:function""")
    return once(s, 'removeView:function(){$("#commandDiv").off();l.deletePuellaHistoriaObject();',
                'removeView:function(){')


def pages70(root, pending):
    def change(name, fn):
        path = root/name
        if path.is_file():
            pending[path] = fn(path.read_text(encoding='utf8'))

    def template(s, markup):
        if not s.startswith('<div id="nativeTouchWrap"></div>'):
            raise ValueError('V70 map template changed')
        return markup

    # The repository's reduced QA web bundle omits these AMD trees.
    base = 'quest/puellaHistoria/'
    for raid in (base+'lastBattle/', 'event/EventWalpurgis/'):
        change('js/'+raid+'parts/GroupRaid/NativeMain.js', raid70)
        name = 'template/'+raid+'GroupRaidNativeParts.html'
        if (root/name).is_file():
            markup = raid_buttons715((root/('template/'+raid+'GroupRaid.html')).read_text(encoding='utf8'))
            change(name, lambda s: template(s, markup))
    change('js/'+base+'lastBattle/Model.js', lambda s: once(once(s,
        'b="已通关"', 'b="CLEAR"'), 'b[c]="已通关"', 'b[c]="CLEAR"'))
    change('js/'+base+'MirrorPartsView.js', mirrors70)
    change('template/'+base+'MirrorParts.html', lambda s: template(s, _MIRRORS))
    change('js/'+base+'Top.js', lambda s: replace_span70(s,
        r'a&&a.mirrorPartsView&&a.mirrorPartsView.isPlayClearMovie&&setTimeout\(function\(\).*?},50\)',
        'a&&a.mirrorPartsView&&a.mirrorPartsView.open70()'))
    change('js/formation/FormationQuest.js', lambda s: once(s,
        'g.setWebView(!1);g.startQuest(b.userQuestBattleResultList[0].id,c)',
        'window.__mgFormation70?.(b.userQuestBattleResultList[0],c);g.setWebView(!1);g.startQuest(b.userQuestBattleResultList[0].id,c)'))
    change('js/formation/DeckFormationUtil.js', lambda s: once(s,
        'a.nativeQuestPrm=c;a.nativeQuestPrm.urls=b;',
        'window.__mgFormation70?.(c.userQuestBattleResultList[0],b);a.nativeQuestPrm=c;a.nativeQuestPrm.urls=b;'))
    # Never manufacture the 1005 win callback. The old build has no such scene.
    notice = "window.iosGame.notice?.('当前国服引擎缺少前置镜战场景，剧情进度已保留。')"
    change('js/quest/secondPartLast/Router.js', lambda s: once(s,
        'f.setWebView(!1);f.startMirrorBattle({resultUrl:"/magica/index.html#/SecondPartLastRouter/mirrorBattleWin",retireUrl:"/magica/index.html#/MainQuest"})',
        'f.setWebView(!0);c.tapBlock(!1);'+notice+';d({url:"#/MainQuest"})'))
    change('js/collection/StoryCollection.js', lambda s: once(s,
        'b.preNativeFadeIn(function(){h.setWebView(!1);h.startMirrorBattle({resultUrl:"/magica/index.html#/StoryCollection",retireUrl:"/magica/index.html#/StoryCollection"});location.href="#/QuestBackground";window.isBrowser&&setTimeout(function(){location.href="#/StoryCollection"},1E3)})',
        notice))
