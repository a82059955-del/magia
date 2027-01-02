# SPDX-License-Identifier: GPL-3.0-only
"""Render the real QuestResult template, both native item layers and the retry controls."""
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright


def check(browser, web):
    page = browser.new_page()
    page.set_content('<!doctype html><body class="ios"><div id="baseContainer"><div id="mainContent"></div></div></body>')
    page.add_script_tag(content=(web / 'js/libs/underscore-min.js').read_text(encoding='utf8'))
    for name in ('_common/sanitize', '_common/base', '_common/common', 'quest/QuestResult'):
        page.add_style_tag(content=(web / 'css' / (name + '.css')).read_text(encoding='utf8'))
    page.add_style_tag(content='*{animation:none!important;transition:none!important}')
    page.evaluate('s=>{window.render=_.template(s)}',
                  (web / 'template/quest/QuestResult.html').read_text(encoding='utf8').split('<script')[0])
    for height in (576, 600, 615, 616, 640, 647, 648, 679, 680, 707, 708, 768):
        page.set_viewport_size({'width': 1024, 'height': height})
        result = page.evaluate("""()=>{
          const el=s=>document.querySelector(s),box=s=>el(s).getBoundingClientRect()
          for (const n of [0,1,7,8,14,15,24]) for(const missions of [0,3]) for(const buttons of [0,1,2]){
            el('#mainContent').innerHTML=render({model:{riche:400},canRetry:!!buttons,questLoopStatus:buttons===2?'on':'none',
              missionClear:[],master:Array(missions).fill({description:'test'}),missionReward:missions?{itemCode:'MONEY',quantity:1,chestColor:'GOLD'}:null,
              rewardRiche:200,gameUser:{riche:900},eventWitchPointType:'',
              getItems:Array(n).fill({itemCode:'TEST',quantity:1,chestColor:'GOLD',imgPath:'/main/'})})
            const page=el('#QuestResult'),popup='#ResultWrap .ResultPopup'
            const exp=box(popup)
            if(exp.height!==340||exp.bottom>innerHeight-80||exp.top<0)return ['exp',exp.toJSON()]
            if(missions&&Math.max(box('#missionText2').bottom,box('#missionItemList').bottom)>exp.top)
              return ['exp/chest',exp.toJSON(),box('#missionItemList').toJSON()]
            if(missions){
              const chest=box('#missionItemList'),third=box('#missionText3')
              if(chest.left<third.right||chest.right>innerWidth||chest.left<innerWidth*.8)
                return ['right column',chest.toJSON(),third.toJSON()]
              for(const name of ['.missionRewardTitle','.effectWrap','.maskWrap']){
                const node=box('#missionItemList '+name)
                if(node.top<0||node.bottom+3>exp.top||node.right>innerWidth)
                  return [name,node.toJSON(),exp.toJSON()]
              }
            }
            page.classList.add('items7118')
            el('#expWrap').classList.add('off')
            for(const sel of ['#itemWrap','#itemResult','#getTotalRiche','#hasTotalRiche'])el(sel).classList.remove('off')
            if(buttons)el('#retryWrap').classList.add('active')
            const frame=box(popup),total=box('#getTotalRiche')
            function error(s){return {s,n,missions,buttons,frame:frame.toJSON(),total:total.toJSON()}}
            if(Math.abs(frame.top-exp.top)>0.5)return error('panel moved')
            if(missions&&box('#missionText2').bottom>frame.top+0.5)return error('missions')
            if(missions&&box('#missionItemList').bottom>frame.top)return error('chest')
            if(total.bottom>frame.bottom||box('#hasTotalRiche').left<total.right)return error('total')
            if(n){
              if(n>14)el('#itemResult').classList.add('canScroll')
              const first=box('#getItemList li'),last=box('#getItemList li:nth-child('+Math.min(n,14)+')')
              if(Math.abs(box('.clearItem').top-first.top)>6||first.left<=box('.clearItem').right||
                 last.bottom>total.top||last.bottom>box('#itemResult').bottom+1)
                return [error('reward row'),first.toJSON(),last.toJSON(),box('#itemResult').toJSON()]
            }
            if(!buttons)continue
            for(const sel of buttons===2?['#questRetryBtn','#questLoopBtn']:['#questRetryBtn']){
              const b=box(sel)
              if(b.top<frame.bottom+3||b.bottom>innerHeight||b.width!==150||b.height!==86||
                 !el(sel).contains(document.elementFromPoint(b.left+75,b.top+40)))return [error('retry'),b.toJSON()]
            }
          }
          return null
        }""")
        assert result is None, (height, result)
    page.close()
    print('QuestResult passed 504 layouts with missions, item rows, scroll and retry hit tests')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        check(browser, Path(sys.argv[1]))
        browser.close()
