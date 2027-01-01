# SPDX-License-Identifier: GPL-3.0-only
"""Scope entry stories and delayed page loads to one CN router visit."""
from pathlib import Path

from cn_web_v17 import once


def _common(page):
    helper = Path(__file__).with_suffix('.js').read_text(encoding='utf8')
    marker = 'a.playStory=function(b){'
    page = once(page, marker, '\n' + helper + '\n' + marker + 'var request716=b;')
    # Preserve CN's own read/force checks and all other users of playStory,
    # including its full-voice preloader and battle start callbacks.
    marker = 'q.each(b,function(a){e===a.adventureId&&(m=!1);h&&(m=!0)});'
    return once(page, marker, marker + 'if(request716.opening716)return opening716(request716,m);')


def _routes(page, common, names):
    # The required module may resolve after a different page has started.
    for name in names:
        begin = page.index(name + ':{url:"' + name)
        end = page.index('}}', page.index('})', begin)) + 2
        old = new = page[begin:end]
        marker = 'require(["' + name + '"],function('
        new = once(new, marker, 'var serial716=' + common + '.routeSerial716;' + marker)
        pos = new.index('){', new.index(marker)) + 2
        guard = 'if(!' + common + '.onScreen716("' + name + '",serial716))return;'
        new = new[:pos] + guard + new[pos:]
        if name == 'MyPage':
            new = once(new, 'hotReload(function(){a.fetch()', 'hotReload(function(){' + guard + 'a.fetch()')
        page = once(page, old, new)
    return page


def _home(page):
    # The DOM can remain attached during removal. Gate the announcement
    # request, consent callback and login queue on the actual home visit.
    page = once(page, 'a.content.append(this.render().el);e.getBaseData(',
                'this.visit716=a.routeSerial716;a.content.append(this.render().el);e.getBaseData(')
    page = once(page, 'f===owner715 && owner715.el.isConnected',
                'f===owner715 && owner715.el.isConnected && a.onScreen716("MyPage",owner715.visit716)')
    start = 'popupFlgs:function(){'
    page = once(page, start, start + '''var owner716=this;
function home716(){return f===owner716 && a.onScreen716("MyPage",owner716.visit716);}
if(!home716())return;''')
    page = once(page, 'function(b){b=window.mgParseDisplay485(b);b=p.sortBy(',
                'function(b){if(!home716())return;b=window.mgParseDisplay485(b);b=p.sortBy(')
    return once(page, 'b=function(){localStorage.getItem("watchPuellaHistoriaPrologue")',
                'b=function(){if(!home716())return;localStorage.getItem("watchPuellaHistoriaPrologue")')


def _daily(page):
    # The complete Android 1.8.9 script is verified just before this patch.
    # Replace only the private duplicate opening path. Retain its flags,
    # page-specific read list and original post-story renderer I.
    start = page.index('R=function(a,c){var d=!1,d=!0;')
    end = page.index('S=function(){if(d){', start)
    if page.count('R(u,function(a){') != 1 or page[start:end].count('userQuestAdventureRegist') != 1:
        raise ValueError('Unknown Daily Tower intro')
    page = page[:start] + page[end:]
    start = page.index('R(u,function(a){')
    end = page.index('},conbertRomaNum:function', start)
    if page[start:end].count('p.startStory(u,') != 1:
        raise ValueError('Unknown Daily Tower player')
    page = page[:start] + '''if(!u)I();else b.playStory({opening716:"EventDailyTowerTop",
      cmd:p,ajaxControl:x,storyId:u,userQuestAdventureList:n.userQuestAdventureList,callback:I})''' + page[end:]
    marker = 'init:function(){n=cnEndlessReferenceView('
    return once(page, marker, 'init:function(){if(!b.onScreen716("EventDailyTowerTop",b.routeSerial716))return;n=cnEndlessReferenceView(')


def stage_openings716(web):
    web = Path(web)

    def patch(path, fn):
        file = web / path
        file.write_text(fn(file.read_text(encoding='utf8')), encoding='utf8')

    # Mark only the synthetic page notification. Keep it an empty object
    # for Object.keys, serialization and all prior callback consumers.
    patch('engine.js', lambda p: once(p, 'try{root.nativeCallback({});}catch(e){}',
          'try{root.nativeCallback(Object.defineProperty({},"mgPageEcho716",{value:true}));}catch(e){}'))
    patch('js/_common/backboneCommon.js', _common)
    patch('js/_common/router.js', lambda p: once(p, 'before:function(b){a.androidKeyForceStop',
          'before:function(b){a.leaveOpening716();a.androidKeyForceStop'))
    patch('js/_common/routes.js', lambda p: _routes(p, 'c', ('MyPage', 'PuellaHistoriaTop')))
    patch('js/_common/eventRoutes.js', lambda p: _routes(p, 'b', (
        'EventDailyTowerTop', 'EventTrainingTop', 'EventTrainingCharaSelect')))
    patch('js/user/MyPage.js', _home)
    patch('js/event/dailytower/EventDailyTowerTop.js', _daily)
    patch('js/quest/puellaHistoria/Top.js', lambda p: once(p,
          'b.playStory({cmd:e,ajaxControl:k,storyId:"103401-1_iTr7I",',
          'b.playStory({opening716:"PuellaHistoriaTop",cmd:e,ajaxControl:k,storyId:"103401-1_iTr7I",'))
