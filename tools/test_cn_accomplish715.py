# SPDX-License-Identifier: GPL-3.0-only
"""Run the local web app through CN 271 and optionally the 1027 result. No device saves."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

TIMES = {1027: '2018-06-08', 1042: '2018-11-12', 1085: '2020-01-27', 1106: '2020-07-27'}
BACKGROUNDS = {1027: '14051', 1042: '16071', 1085: '21131', 1106: '20561'}
ROOT = Path(__file__).resolve().parents[1]
# Mock only the iPhone message handlers. Use the real slot code, request
# transport, templates and AMD modules. Only --result submits a synthetic
# result, always to this browser instance's private in-memory store.
BRIDGE = """
(()=>{
  window.__mgQuestWK=true;
  const trace=window.qa715={started:[],stories:[],api:[],errors:[]}, db=new Map()
  let revision=''
  window.webkit={messageHandlers:{
    gameCommand:{postMessage(cmd){
      if(cmd==='game:301')queueMicrotask(()=>nativeCallback())
      if(trace.media && location.hash==='#/EventAccomplishTop'){
        if(cmd.startsWith('game:410,'))trace.media.push(JSON.parse(cmd.slice(9)).filename)
        if(cmd.startsWith('game:100,'))trace.media.push(cmd.slice(9))
      }
      if(cmd.startsWith('game:261,')){
        trace.stories.push(JSON.parse(cmd.slice(9)).storyId)
        setTimeout(()=>$('#commandDiv').trigger('nativeCallback',[{isSkipped:false}]),0)
      }
      if(cmd.startsWith('game:271,'))trace.started.push(JSON.parse(cmd.slice(9)))
    }},
    mgTrace17:{postMessage(b){
      if(b.kind==='api')trace.api.push([b.path,b.status])
      if(b.kind==='exception21')trace.errors.push([b.file,b.line,b.col,b.type])
    }},
    magiaPacks:{async postMessage(b){
      if(trace.media && b.key==='23' && b.op==='background')return 1
      if(b.key!=='33')return 0
      if(b.op==='titleView7119')return true
      if(b.op==='get')return db.get(b.slot)||''
      if(b.op==='legacy')return {}
      if(b.op==='rev')return revision
      if(b.op==='commit'&&revision===b.rev){
        for(const [k,v] of Object.entries(b.values))db.set(k,v)
        return revision=String(+revision+1)
      }
      if(b.op==='menu'){
        if(b.title==='更多管理')return {index:b.choices.indexOf('游戏时间')}
        if(b.title==='游戏时间')return {index:0,text:'DAY715 20:00:00'}
      }
      throw Error('Unexpected slot call '+b.op)
    }}
  }}
})();
"""


class Server(ThreadingHTTPServer):
    request_queue_size = 96


def check_media7118(page, period):
    # Inspect the actual commands sent to the bridge on this visit, not
    # just the image file or the previous route's pending resource check.
    page.wait_for_function('qa715.media.some(name=>name.endsWith(".ExportJson")||name.endsWith(".jpg"))')
    media = page.evaluate('qa715.media')
    assert not any('undefined' in name for name in media), media
    assert f'web_ev_{period}_{BACKGROUNDS[period]}.ExportJson' in media, media
    if period == 1027:
        assert 'bgm05_event08' in media, media
        assert page.locator('.shopLinkBtn.offlineAccomplishDisabledLink:not([data-href])').count() == 1
        assert page.evaluate("require('ajaxControl').getPageJson().offlineAccomplishSelection.shop") is False


def result716(page, launch, hit):
    """Act as the CN host for 5027011, then use the actual web result buttons."""
    assert launch['resultUrl'] == '/magica/index.html#/QuestResult'
    assert not launch['questLoop']
    page.add_script_tag(path=ROOT / 'tools/test_cn_accomplish716.cjs')
    opened = page.evaluate("""async id=>{
      const body=JSON.stringify({userQuestBattleResultId:id})
      const reply=JSON.parse(await __mgBattleAPI('/magica/api/quest/native/get',body,true,{}))
      if(reply.status!==200)throw Error(reply.body.errorCode)
      qa715.report=report716(id,reply.body)
      nativeCallback(reply.body)
      return reply.body.webData.userQuestBattleResultList[0].questBattleId
    }""", launch['questId'])
    assert opened == 5027011
    page.evaluate('qa715.media=[]')
    page.wait_for_selector('#QuestBackground', state='attached')
    page.wait_for_function("require('backboneCommon').playSection?.section?.questType==='ACCOMPLISH'")
    # Native completion first delivers the receipt, then opens the requested
    # result URL. The web view alone owns the following return to the event.
    page.evaluate("""async url=>{
      const body=JSON.stringify(qa715.report)
      delete qa715.report
      const reply=JSON.parse(await __mgBattleAPI('/magica/api/quest/native/result/send',body,true,{}))
      if(reply.status!==200||reply.body?.resultCode!=='success')throw Error(reply.body.errorCode)
      nativeCallback(reply.body)
      location.hash=new URL(url,location.href).hash
    }""", launch['resultUrl'])
    page.wait_for_selector('#tapAction', state='attached')
    for _ in range(12):
        page.wait_for_function("""()=>location.hash!=='#/QuestResult' || qa715.errors.length ||
                                document.querySelector('#tapAction.active')""")
        if not page.url.endswith('#/QuestResult') or page.evaluate('qa715.errors.length'):
            break
        hit('#tapAction')
    page.wait_for_function("location.hash==='#/EventAccomplishTop'")
    page.wait_for_selector('.quest.canPlay .touchObj', state='attached')
    assert page.evaluate("require('ajaxControl').getPageJson().offlineAccomplishSelection.battleQuestId") == 5027012
    check_media7118(page, 1027)
    trace = page.evaluate('qa715')
    assert trace['api'].count(['/magica/api/page/QuestResult', 200]) == 1
    assert trace['api'].count(['/magica/api/page/EventAccomplishTop', 200]) == 2
    assert not trace['errors'], trace['errors']


def visit(browser, origin, period, result=False):
    page = browser.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True, is_mobile=True,
                            user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text('utf8')
    page.add_init_script(BRIDGE.replace('DAY715', TIMES[period]) + boot.replace('http://127.0.0.1:8982', origin))
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(origin + '/magica/index.html', wait_until='domcontentloaded', timeout=60000)
    page.locator('#manage7119').click(timeout=60000)
    picker = page.frame_locator('iframe')
    picker.locator('#profileDetails summary').click(timeout=60000)
    picker.locator('#more7119').click()
    page.wait_for_function("()=>document.querySelector('iframe')?.style.pointerEvents==='auto'")
    picker.locator('#back').click()
    page.locator('#touchScreen').click()
    page.wait_for_selector('#MyPage', state='attached', timeout=60000)
    page.wait_for_timeout(550)
    page.evaluate("""()=>{
      addEventListener('error',e=>{if(e.error)qa715.errors.push(String(e.error))},true)
      qa715.media=[]
      location.hash='#/EventAccomplishTop'
    }""")

    def hit(selector):
        node = page.locator(selector).first
        node.wait_for(state='attached')
        # Trigger the client's own touch handler, independent of the native
        # story/player masks that a browser cannot dismiss.
        node.evaluate("e=>$(e).trigger(require('backboneCommon').cgti)")
        page.wait_for_timeout(500)

    try:
        page.wait_for_selector('.quest.canPlay .touchObj', state='attached')
        page.wait_for_timeout(600)
        check_media7118(page, period)
        hit('#schedulePopBtn')
        page.wait_for_selector('.rewardPopup #popScrollOuter .scrollIndicator', state='attached')
        if period == 1027:
            assert page.locator('.sectionRewards715 tr').count() == 20
        hit('.rewardPopup .popupCloseBtn')
        page.wait_for_selector('.rewardPopup', state='detached')
        hit('.quest.canPlay .touchObj')
        hit('#deckFormationLinkBtn')
        page.wait_for_selector('#charaListElms .userCharaIcon .gauge', state='attached')
        gauges = page.eval_on_selector_all('#charaListElms .userCharaIcon .gauge .hpGauge .gaugeBg',
                                            'nodes=>nodes.map(n=>n.style.width)')
        assert gauges and all(v and v.endswith('%') and 0 <= float(v[:-1]) <= 100 for v in gauges)
        assert page.evaluate("require('backboneCommon').questBattleModel.questBattle.eventId") == period
        hit('.deckParts')
        hit('#charaListElms .userCharaIcon:not(.hide)')
        hit('#mainBtn')
        page.wait_for_function("qa715.api.some(x=>x[0].endsWith('/userDeck/save')&&x[1]===200)")
        page.wait_for_function("!document.querySelector('#nextPageBtn').classList.contains('noneDisp')")
        hit('#nextPageBtn')
        page.wait_for_function('qa715.started.length || qa715.errors.length')
        trace = page.evaluate('qa715')
        assert not errors and not trace['errors'], (errors, trace['errors'])
        assert trace['api'].count(['/magica/api/quest/start', 200]) == 1
        if period == 1106:
            assert trace['stories'][-1].startswith('510601-1')
        assert len(trace['started']) == 1 and trace['started'][0]['questId']
        print(period, len(gauges), 'HP gauges, rewards, deck save, quest start and CN handoff passed', flush=True)
        if result and period == 1027:
            result716(page, trace['started'][0], hit)
            assert not errors, errors
            print('1027 synthetic CN result, original QuestResult controls and return to 5027012 passed', flush=True)
    except Exception:
        print(period, page.url, page.evaluate('qa715'), errors, page.locator('body').inner_text()[:100], flush=True)
        raise
    finally:
        page.close()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('web', type=Path, help='Staged www/magica')
    cli.add_argument('periods', nargs='*', type=int, help='Defaults to all four playable Accomplish periods')
    cli.add_argument('--result', action='store_true', help='Include the 1027 result and return to the event')
    args = cli.parse_args()
    if args.result and args.periods and 1027 not in args.periods:
        cli.error('--result requires period 1027')
    web = args.web.resolve()

    class Handler(SimpleHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def translate_path(self, path):
            if not path.startswith('/magica/'):
                return str(web / 'not-found')
            full = (web / path.split('?', 1)[0][len('/magica/'):]).resolve()
            full.relative_to(web)
            return str(full)

    with Server(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        for period in (args.periods or TIMES):
            visit(browser, 'http://127.0.0.1:%s' % server.server_port, period, args.result)
        browser.close()


if __name__ == '__main__':
    main()
