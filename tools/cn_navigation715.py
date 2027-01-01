# SPDX-License-Identifier: GPL-3.0-only
"""Keep pending story callbacks on the CN page which registered them."""
from pathlib import Path

from cn_web_v17 import once


def _home(page):
    # MyPage omits the optional field when there are no pending offline
    # stories. A previous period's queue must not survive that response.
    queue = 'g.loginBonusCampaignList&&(a.loginBonusCampaignList=g.loginBonusCampaignList);'
    page = once(page, queue, '''if(Array.isArray(g.campaignList)&&!g.loginBonusCampaignList&&
      a.loginBonusCampaignList&&a.loginBonusCampaignList.length&&
      a.loginBonusCampaignList.every(function(row){return row.offlineLoginAdvance===1;})){
      a.loginBonusCampaignList=null;
    }''' + queue)
    # The CN reward serial listener also owns #commandDiv. Never unbind it
    # when returning from a login story, or advance a story on the next page.
    start = page.index('loginBonusStory:function(){')
    end = page.index(',reviewPopHandler:function()', start)
    story = page[start:end]
    story = once(story, 'var advanceInFlight=false;', '''var advanceInFlight=false,owner715=this;
function active715(){return f===owner715 && owner715.el.isConnected;}''')
    story = once(story, 'var c=function(){$("#commandDiv").on("nativeCallback",',
                 'var c=function(){if(!active715())return;$("#commandDiv").on("nativeCallback.login715",')
    story = once(story, 'if(advanceInFlight)return;', 'if(!active715()||advanceInFlight||(k&&k.mgPageEcho716))return;')
    story = once(story, 'advanceInFlight=false;if(reply', 'advanceInFlight=false;if(active715()&&reply')
    story = once(story, 'function(d){"error"!==d.resultCode',
                 'function(d){active715()&&"error"!==d.resultCode')
    story = once(story, 'setTimeout(function(){e.setWebView(!1);e.startStory(',
                 'setTimeout(function(){if(!active715())return;e.setWebView(!1);e.startStory(')
    story = once(story, '$("#commandDiv").off()', '$("#commandDiv").off(".login715")')
    page = page[:start] + story + page[end:]
    return once(page, 'remove:function(b){m?m.removeFunc(',
                'remove:function(b){$("#commandDiv").off(".login715");m?m.removeFunc(')


def _tower(page):
    # A second visit can have the very same event ID. Use a per-visit
    # generation, invalidate it on removal and detach only our handlers.
    page = once(page, 'function renOpeningAtom1003(', 'var towerVisit715=0;function renOpeningAtom1003(')
    start = page.index('init:function(){pageJson=ajaxControl.getPageJson(),eventMaster=')
    prefix, body = page[:start], page[start:]
    body = once(body, 'init:function(){', 'init:function(){var visit715=++towerVisit715,route716=common.routeSerial716;function current716(){return visit715===towerVisit715&&common.onScreen716("EventTowerTop",route716);}')
    body = once(body, 'function(){cmd.changeBg("web_black.jpg")',
                'function(){if(!current716())return;cmd.changeBg("web_black.jpg")')
    body = once(body, '(storyId,function(res){res?', '(storyId,function(res){if(!current716())return;res?')
    body = once(body, '$("#commandDiv").on("nativeCallback",function(e,res){$("#commandDiv").off(),_init();',
                '$("#commandDiv").on("nativeCallback.tower715",function(e,res){if(!current716()||(res&&res.mgPageEcho716))return;$("#commandDiv").off(".tower715");_init();')
    body = once(body, 'setTimeout(function(){if(cmd.setWebView(!1),cmd.startStory(storyId,',
                'setTimeout(function(){if(!current716())return;if(cmd.setWebView(!1),cmd.startStory(storyId,')
    body = once(body, 'remove:function(callback){currentQuestBattleId=null,',
                'remove:function(callback){++towerVisit715;$("#commandDiv").off(".tower715");currentQuestBattleId=null,')
    return prefix + body


def stage_navigation715(web):
    for path, patch in (('js/user/MyPage.js', _home), ('js/event/tower/EventTowerTop.js', _tower)):
        file = Path(web) / path
        file.write_text(patch(file.read_text(encoding='utf8')), encoding='utf8')
    for name in ('EventTrainingTop', 'EventTrainingCharaSelect'):
        file = Path(web) / 'js/event/training' / (name + '.js')
        file.write_text(_training(file.read_text(encoding='utf8'), name), encoding='utf8')


def _training(page, name):
    # Completing a previous page's removal is asynchronous. If the user
    # has already left, this module must not consume the new page's JSON
    # or send the user back into the training selector.
    guard = 'if(common.location!=="' + name + '"||location.hash.split(/[/?]/)[1]!=="' + name + '")return;'
    for handler in ('startCommand:function(){', 'init:function(){'):
        page = once(page, handler, handler + guard)
    return page
