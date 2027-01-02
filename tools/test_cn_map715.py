# SPDX-License-Identifier: GPL-3.0-only
"""Render all 16 engine responses with the shipped raid module and its templates.
Run with python tools/test_cn_map715.py <staged www/magica> [chromium] [cn_base_02.zip].
"""
import json
from pathlib import Path
import plistlib
import subprocess
import sys
from zipfile import ZipFile

from playwright.sync_api import sync_playwright


def check_markers(page, event, frames):
    # Check the rectangles used in CSS against the installed CN sprite sheet,
    # including non-uniform pin spacing in the recorded map fragments.
    markers = page.locator('.pin715').evaluate_all("""pins=>pins.map(pin=>{
        const r=pin.getBoundingClientRect(),s=getComputedStyle(pin);
        return [s.backgroundPosition,s.width,s.height,r.left,r.right,r.top,r.bottom];
    })""")
    for i, (pos, width, height, left, right, top, bottom) in enumerate(markers):
        assert (pos, width, height) in frames, (event, pos, width, height)
        for _, _, _, x0, x1, y0, y1 in markers[:i]:
            assert min(min(right,x1)-max(left,x0), min(bottom,y1)-max(top,y0)) < 1, (event, i)


def render(web, chromium=None, pack=None):
    tools = Path(__file__).parent
    fixtures = json.loads(subprocess.check_output(
        ['node', str(tools / 'test_cn_map715.cjs'), str(web), '--pages']))
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path=chromium)
        page = browser.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True)
        if pack:
            stem = 'madomagi/resource/image_native/scene/event/evt_raid_anime0'
            with ZipFile(pack) as z:
                atlas = z.read(stem + '.png')
                plist = plistlib.loads(z.read(stem + '.plist'))
            frames = {(f"-{r['x']}px -{r['y']}px", f"{r['width']}px", f"{r['height']}px")
                      for name, r in plist['frames'].items() if name.startswith('evt_raid_point_')}
            page.route('**/*', lambda route: route.abort())
            page.route('**/magica/resource/image_native/scene/event/evt_raid_anime0.png',
                       lambda route: route.fulfill(content_type='image/png', body=atlas))
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.set_content('<style id="headStyle"></style><body style="margin:0"><div id="commandDiv"></div><div id="content"></div></body>')
        if pack:
            page.evaluate("document.head.insertAdjacentHTML('afterbegin','<base href=\"http://raid.invalid/\">')")
        for lib in ['jquery-3.7.1.min', 'underscore-min', 'backbone-min']:
            page.add_script_tag(path=web / ('js/libs/' + lib + '.js'))
        page.add_style_tag(path=web / 'css/_common/common.css')
        page.evaluate("""assets => {
          window.isBrowser = true;
          const app = {
            doc:document, content:$('#content'), tapBlock(){}, ready:{hide(){}}, setGlobalView(){},
            setStyle(css){document.getElementById('headStyle').innerHTML=css},
            itemSet(itemCode){return {itemCode,chestColor:'gold'}}, storage:{
              userQuestAdventureList:new Backbone.Collection(),
              userItemList:new Backbone.Collection([
                {itemId:'EVENT_SINGLERAID_1122_EXCHANGE_1',quantity:5},
                {itemId:'EVENT_SINGLERAID_1122_EXCHANGE_2',quantity:1},
                {itemId:'EVENT_SINGLERAID_1075_EXCHANGE_1',quantity:42}
              ])
            },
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
            # Capture the authored URLs before the reduced QA tree reports
            # missing image files and activates the title / text fallback.
            footer = page.evaluate("""p => {
              document.getElementById('headStyle').innerHTML='#globalBackBtn{display:none}';
              window.model=p;window.isBrowser=!p.offlineNanohaRerun;raid.init();
              const foot=document.querySelector('.raid715 #bottomWrap');
              return Array.from(foot.querySelectorAll('.itemWrap'),el=>[
                el.querySelector('img')?.getAttribute('src'),el.querySelector('.itemNum').textContent
              ]);
            }""", payload)
            assert '#EventSingleRaidTop' in page.locator('#headStyle').text_content(), event
            if pack:
                page.locator('.world715.pinAtlas715').wait_for(state='attached', timeout=3000)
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
            if event in ('1075', '1122', '1101'):
                terrain = page.locator('.world715').evaluate('(el)=>el.style.backgroundImage')
                prefix = '1101/reconstruction/terrain0' if event == '1101' else '1075/reconstruction/film_2019_'
                assert all(prefix + str(i) + '.png' in terrain for i in range(2)), (event, terrain)
                assert metrics['reachable'] and not page.locator('.list715').is_visible(), event
            if event == '1122':
                assert metrics['items'] == ['512201']
                assert footer == [[f'/magica/resource/image_web/item/event/event_singleraid_1122_exchange_{i}.png', qty]
                                  for i, qty in ((1, '×5'), (2, '×1'))], footer
            if metrics['rows']:
                selector = '.pin715' if metrics['pins'] else '.group715 [data-area715]'
                page.locator(selector).first.tap(timeout=2000)
                page.wait_for_selector('.raid715[hidden]',state='attached',timeout=2000)
                if event == '1061':
                    assert metrics['items'] == ['506101']
                    assert page.locator('#EventSingleRaidSelect li[data-quest="5061011"]').count(), errors
                if event == '1122':
                    assert page.locator('#EventSingleRaidSelect li[data-quest="5122011"]').count() == 1
                    assert not page.locator('#EventSingleRaidSelect li[data-quest="5075011"]').count()
                page.evaluate("document.querySelector('.rback,.dbReturn,.foot button').click()")
                page.wait_for_selector('#EventSingleRaidTop',timeout=2000)
            preview = '.preview7112' if event in ('1075', '1122') else '#archiveBtn'
            page.evaluate("selector => document.querySelector(selector).click()", preview)
            page.wait_for_timeout(25)
            reviewed = page.evaluate("document.querySelectorAll('.group715 [data-area715]').length")
            if event in ('1008', '1072', '1109'):
                measured = page.locator('.dazeGraph button:enabled,.crossPanel button:enabled').count()
                assert page.locator('.pin715').count() == measured, (event, measured)
                assert page.evaluate("""() => [...document.querySelectorAll('.world715 .dazeLines715 line')]
                    .every(line => getComputedStyle(line).stroke !== 'none')"""), event
            if pack:
                check_markers(page, event, frames)
            assert reviewed >= metrics['rows'] - page.locator('.rworld [data-lock]').count(), event
            if event == '1061':
                assert reviewed == 53 and page.locator('.pin715').count() == 45
            if event == '1122':
                assert reviewed == 65 and page.locator('.pin715').count() == 46
                for key in ('512201', '512202', '512261', '512271', '512273'):
                    assert page.locator(f'.pin715[data-area715="{key}"]').count() == 1
                assert not page.locator('.pin715[data-area715^="5075"]').count()
            page.evaluate("selector => document.querySelector(selector).click()", preview)
            page.wait_for_timeout(25)
            assert page.locator('.group715 [data-area715]').count() == metrics['rows'], event
            page.evaluate('raid.remove(()=>{})')
            assert not page.locator('.raid715').count() and not errors, (event,errors)
        browser.close()


if __name__ == '__main__':
    render(Path(sys.argv[1]).resolve(), *sys.argv[2:])
