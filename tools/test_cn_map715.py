# SPDX-License-Identifier: GPL-3.0-only
"""Render all 16 engine responses with the shipped raid module and its templates.
Run with python tools/test_cn_map715.py <staged www/magica> [chromium].
"""
import json
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright


def render(web, chromium=None):
    tools = Path(__file__).parent
    fixtures = json.loads(subprocess.check_output(
        ['node', str(tools / 'test_cn_map715.cjs'), str(web), '--pages']))
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path=chromium)
        page = browser.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.set_content('<body style="margin:0"><div id="commandDiv"></div><div id="content"></div></body>')
        for lib in ['jquery-3.7.1.min', 'underscore-min', 'backbone-min']:
            page.add_script_tag(path=web / ('js/libs/' + lib + '.js'))
        page.add_style_tag(path=web / 'css/_common/common.css')
        page.evaluate("""assets => {
          window.isBrowser = true;
          const app = {
            doc:document, content:$('#content'), tapBlock(){}, ready:{hide(){}}, setGlobalView(){},
            itemSet(itemCode){return {itemCode,chestColor:'gold'}}, storage:{userQuestAdventureList:new Backbone.Collection()},
            removeBackHandler(){}, addBackHandler(fn){window.backFn=fn}
          };
          const command = new Proxy({
            startStory(storyId){setTimeout(()=>$('#commandDiv').trigger('nativeCallback',[{storyId}]),0)}
          }, {get(target,k){return target[k] || function(){}}});
          const ajax = {
            getPageJson:()=>window.model,
            ajaxPost(url,args,done){
              const prefix = args.offlineNanohaStoryTicket ? 'offlineNanohaStory' :
                             args.offlineDazeMemoryTicket ? 'offlineDazeMemory' : null;
              if(!prefix) throw Error('unexpected story request');
              const action = args[prefix+'Action'];
              if(action!=='prepare' && action!=='played') throw Error('unexpected story phase');
              done({[prefix+(action==='prepare'?'Prepared':'Played')]:true});
            }
          };
          app.linkList = {userQuestAdventureRegist:'test/adventure'};
          window.define = (deps,factory) => {
            window.raid = factory(_,Backbone,app,ajax,command,...assets,{},{});
          };
        }""", [(web / f).read_text(encoding='utf8') for f in [
            'template/event/singleraid/EventSingleRaidTop.html',
            'template/event/singleraid/EventSingleRaidSelect.html',
            'css/event/singleraid/EventSingleRaidTop.css',
            'css/quest/QuestCommon.css']])
        page.add_script_tag(path=web / 'js/event/singleraid/EventSingleRaidTop.js')
        for event, payload in fixtures.items():
            page.evaluate("p => {window.model=p;window.isBrowser=!p.offlineNanohaRerun;raid.init()}", payload)
            page.wait_for_timeout(80)
            metrics = page.evaluate("""() => {
              const sel = s => document.querySelector(s);
              const all = s => Array.from(document.querySelectorAll(s));
              const pins = all('.pin715');
              const reachable = pins.filter(p=>{
                const r=p.getBoundingClientRect();
                return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===p;
              });
              const view = sel('.raid715');
              const rows = all('.group715 [data-area715]');
              const actions = all('.rindex .rgroup button[data-sid],.rindex .rgroup button[data-label],.index .grp button[data-area],.rworld [data-lock],.dbMap button[data-section]');
              return {
                visible: !!view && !!view.offsetWidth,
                rows:rows.length,expected:actions.length,pins:pins.length,reachable:reachable.length,
                items:rows.map(b=>b.dataset.area715),tiles:all('.world715 img').length
              };
            }""")
            print(event, metrics, errors, flush=True)
            assert not errors and metrics['visible'] and metrics['rows'] == metrics['expected'], event
            assert not metrics['pins'] or metrics['reachable'], event
            if metrics['rows']:
                selector = '.pin715' if metrics['pins'] else '.group715 [data-area715]'
                page.locator(selector).first.tap(timeout=2000)
                page.wait_for_selector('.raid715[hidden]',state='attached',timeout=2000)
                if event == '1061':
                    assert metrics['items'] == ['506101']
                    assert page.locator('#EventSingleRaidSelect li[data-quest="5061011"]').count(), errors
                page.evaluate("document.querySelector('.rback,.dbReturn,.foot button').click()")
                page.wait_for_selector('#EventSingleRaidTop',timeout=2000)
            preview = '.preview7112' if event in ('1075', '1122') else '#archiveBtn'
            page.evaluate("selector => document.querySelector(selector).click()", preview)
            page.wait_for_timeout(25)
            reviewed = page.evaluate("document.querySelectorAll('.group715 [data-area715]').length")
            assert reviewed >= metrics['rows'] - page.locator('.rworld [data-lock]').count(), event
            if event == '1061':
                assert reviewed == 53 and page.locator('.pin715').count() == 45
            page.evaluate("selector => document.querySelector(selector).click()", preview)
            page.wait_for_timeout(25)
            assert page.locator('.group715 [data-area715]').count() == metrics['rows'], event
            page.evaluate('raid.remove(()=>{})')
            assert not page.locator('.raid715').count() and not errors, (event,errors)
        browser.close()


if __name__ == '__main__':
    render(Path(sys.argv[1]).resolve(), sys.argv[2] if len(sys.argv)>2 else None)
