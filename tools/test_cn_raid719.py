# SPDX-License-Identifier: GPL-3.0-only
"""Mobile WebKit: python tools/test_cn_raid719.py <staged www/magica> [webkit]."""
import json
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright


def check(web, executable=None):
    fixtures = json.loads(subprocess.check_output(
        ['node', str(Path(__file__).with_suffix('.cjs')), str(web), '--pages']))
    assert len(fixtures) == 16
    with sync_playwright() as pw:
        browser = pw.webkit.launch(executable_path=executable)
        page = browser.new_page(viewport={'width': 1024, 'height': 576}, is_mobile=True, has_touch=True)
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.set_content('<body style="margin:0"><div id="commandDiv"></div><div id="content"></div></body>')
        for lib in ['jquery-3.7.1.min', 'underscore-min', 'backbone-min']:
            page.add_script_tag(path=web / ('js/libs/' + lib + '.js'))
        page.add_style_tag(path=web / 'css/_common/common.css')
        # Use the shipped delegated touch and sound handlers. A click-only
        # simulation misses the preventDefault() that causes this regression.
        page.evaluate("""assets => {
          const app = {
            doc:document, content:$('#content'), cgti:'touchend', tapEffectStop:true,
            isScrolled:()=>false, isDoubleTouch:()=>false, tapBlock(){}, ready:{hide(){}},
            addClass:(el,c)=>el.classList.add(c), removeClass:(el,c)=>el.classList.remove(c),
            setGlobalView(){}, addBackHandler(){}, removeBackHandler(){},
            itemSet:itemCode=>({itemCode,chestColor:'gold'}), storage:{userQuestAdventureList:new Backbone.Collection()},
            linkList:{userQuestAdventureRegist:'test/adventure'}
          };
          window.sounds = [];
          const command = new Proxy({
            startSe:id=>sounds.push(id),
            startStory(storyId){setTimeout(()=>$('#commandDiv').trigger('nativeCallback',[{storyId}]),0)}
          }, {get:(target,k)=>target[k] || function(){}});
          const ajax = {
            getPageJson:()=>window.model,
            ajaxPost(url,args,done){
              const prefix = args.offlineNanohaStoryTicket ? 'offlineNanohaStory' :
                             args.offlineDazeMemoryTicket ? 'offlineDazeMemory' : null;
              if(!prefix) throw Error('unexpected request '+url);
              done({[prefix+(args[prefix+'Action']==='prepare'?'Prepared':'Played')]:true});
            }
          };
          window.define = (deps,factory) => {
            const mod = factory(_,Backbone,app,ajax,command,...assets,{},{});
            if(mod) window.raid = mod;
          };
        }""", [(web / f).read_text('utf8') for f in [
            'template/event/singleraid/EventSingleRaidTop.html',
            'template/event/singleraid/EventSingleRaidSelect.html',
            'css/event/singleraid/EventSingleRaidTop.css',
            'css/quest/QuestCommon.css']])
        page.add_script_tag(path=web / 'js/_common/commonEvent.js')
        page.add_script_tag(path=web / 'js/event/singleraid/EventSingleRaidTop.js')
        for event, data in fixtures.items():
            page.evaluate("p=>{window.model=p;window.isBrowser=!p.offlineNanohaRerun;raid.init()}", data)
            page.locator('.pin715:visible,.group715:visible [data-area715]').first.tap()
            toggle = page.locator('#EventSingleRaidSelect .missionBtn')
            toggle.wait_for()
            page.evaluate("sounds.length=0")
            for side in ('second', 'first', 'second', 'first'):
                toggle.tap()
                assert page.locator('#questLinkList').get_attribute('class') == side, event
            assert page.evaluate('sounds') == [1008]*4, event
            page.locator('.rback:visible,.dbReturn:visible,.foot button:visible').first.tap()
            for label in ('返回存档', '回看关区'):
                page.locator('#archiveBtn').tap()
                assert page.locator('#archiveBtn').text_content() == label, event
            page.evaluate('raid.remove(()=>{})')
            assert not page.locator('.raid715').count() and not errors, (event, errors)
            print(event, 'mission, sound, return and review passed', flush=True)
        browser.close()


if __name__ == '__main__':
    check(Path(sys.argv[1]).resolve(), sys.argv[2] if len(sys.argv) > 2 else None)
