# SPDX-License-Identifier: GPL-3.0-only
"""python tools/test_cn_map_drag.py <staged www/magica> [chromium]"""
import json
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import sync_playwright


def check(web, browser, cases):
    with sync_playwright() as runner:
        engine = runner.chromium.launch(executable_path=browser)
        page = engine.new_page(viewport={'width': 1024, 'height': 576}, has_touch=True)
        page.set_content('<div id="EventBranch" class="lr-local-map"><div id="chartWrap"></div></div>')
        page.add_script_tag(path=web / 'js/event/branch/LostRecordMap.js')
        page.add_style_tag(content=(web / 'css/event/branch/EventBranch.css').read_text('utf8'))
        page.evaluate("""() => {
          window.LR=MagiaLostRecordMap;
          const style=document.createElement('style');
          style.textContent='#EventBranch{height:576px} #chartWrap{height:100%}'+LR.css+LR.recordCss;
          document.head.appendChild(style);
          document.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
        }""")
        for key, data in cases.items():
            for part in ([1, 2] if key in ('1032', '1058') else [1]):
                result = page.evaluate("""([d,part])=>{
                  let selection;
                  const target=document.querySelector('#chartWrap');
                  target.closest('#EventBranch').classList.remove('summer1058');
                  const mount=()=>LR.mount(target,d,p=>selection=p,null,part);
                  const n=mount().nodes;
                  if(d.eventMaster.eventId===1032){
                    // Simulate the full chapter to cover every sprite, connector and tap.
                    for(const r of d.userEventBranchPointList)r.status='CLEAR';
                  }
                  const all=mount().nodes, wrap=target.querySelector('.lr-map-scroll');
                  const pin=wrap.querySelector('button');
                  const drag=(type,x)=>{
                    const e=new Event('touch'+type,{bubbles:true,cancelable:true});
                    e.touches=type==='end'?[]:[{identifier:8,clientX:x,clientY:170}];
                    pin.dispatchEvent(e);
                    return e.defaultPrevented;
                  };
                  wrap.scrollLeft=0;
                  drag('start',330);drag('move',240);
                  const moved=wrap.scrollLeft,prevented=drag('end',240);
                  pin.click();
                  const selected=String(selection?.pointId)===pin.dataset.pointId;
                  const label=!!pin.querySelector('.lr-title,.summerLabel');
                  LR.destroy();
                  return {n,all,moved,prevented,selected,label,clean:!target.querySelector('.lr-map-scroll')};
                }""", [data, part])
                if key == '1032':
                    assert result['n'] == (1 if part == 1 else 0), result
                assert result['all'] == ((47 if part == 1 else 41) if key in ('1032', '1058') else 48), result
                assert result['moved'] == 90 and result['prevented'] and result['selected'], (key, result)
                assert result['clean'] and result['label'], (key, result)
                print('branch map passed', key, part, result)
        engine.close()


if __name__ == '__main__':
    root = Path(sys.argv[1]).resolve()
    models = json.loads(subprocess.check_output(['node', str(Path(__file__).with_suffix('.cjs')), str(root), '--branches']))
    check(root, sys.argv[2] if len(sys.argv) > 2 else None, models)
