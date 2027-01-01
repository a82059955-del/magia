# SPDX-License-Identifier: GPL-3.0-only
"""Run the whole local web app until the CN 271 request. No device saves."""
import argparse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

TIMES = {1027: '2018-06-08', 1042: '2018-11-12', 1085: '2020-01-27', 1106: '2020-07-27'}
ROOT = Path(__file__).resolve().parents[1]
# Mock only the iPhone message handlers. Use the real slot code, request
# transport, templates and AMD modules. The test never submits a result.
BRIDGE = """
(()=>{
  window.__mgQuestWK=true;
  const trace=window.qa715={started:[],stories:[],api:[],errors:[]}, db=new Map()
  let revision='',step=0
  window.webkit={messageHandlers:{
    gameCommand:{postMessage(cmd){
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
      if(b.key!=='33')return 0
      if(b.op==='get')return db.get(b.slot)||''
      if(b.op==='legacy')return {}
      if(b.op==='rev')return revision
      if(b.op==='commit'&&revision===b.rev){
        for(const [k,v] of Object.entries(b.values))db.set(k,v)
        return revision=String(+revision+1)
      }
      if(b.op==='menu'){
        if(b.title==='本地游玩')return {index:step++?0:1}
        if(b.title==='游戏时间')return {index:0,text:'DAY715 20:00:00'}
      }
      throw Error('Unexpected slot call '+b.op)
    }}
  }}
})();
"""


class Server(ThreadingHTTPServer):
    request_queue_size = 96


def visit(browser, origin, period):
    page = browser.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True, is_mobile=True,
                            user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text('utf8')
    page.add_init_script(BRIDGE.replace('DAY715', TIMES[period]) + boot.replace('http://127.0.0.1:8982', origin))
    page.set_default_timeout(30000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(origin + '/magica/index.html', wait_until='domcontentloaded', timeout=60000)
    page.wait_for_selector('#MyPage', state='attached', timeout=60000)
    page.wait_for_timeout(550)
    page.evaluate("""()=>{
      addEventListener('error',e=>{if(e.error)qa715.errors.push(String(e.error))},true)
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
    except Exception:
        print(period, page.url, page.evaluate('qa715'), errors, page.locator('body').inner_text()[:100], flush=True)
        raise
    finally:
        page.close()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('web', type=Path, help='Staged www/magica')
    cli.add_argument('periods', nargs='*', type=int, help='Defaults to all four playable Accomplish periods')
    args = cli.parse_args()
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
            visit(browser, 'http://127.0.0.1:%s' % server.server_port, period)
        browser.close()


if __name__ == '__main__':
    main()
