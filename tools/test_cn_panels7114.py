# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_panels7114.py /path/to/staged/www/magica"""
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

from cn_panels7114 import FRAMES, REWARDS


def scroll_end(page, x):
    # Drag the real scrollInner. Setting scrollTop misses these transformed lists.
    cdp = page.context.new_cdp_session(page)
    for _ in range(3):
        for i, y in enumerate((472, 405, 330, 250, 180, 125)):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove' if i else 'touchStart',
                                                  'touchPoints': [{'x': x, 'y': y}]})
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        page.wait_for_timeout(120)
        delta = page.evaluate("""()=>Math.abs(document.querySelector('#scrollWrap').getBoundingClientRect().bottom
                           - document.querySelector('#scrollWrap .scrollInner').getBoundingClientRect().bottom)""")
        if delta <= 1:
            break
    cdp.detach()
    assert delta <= 1, delta


def check_page(browser, web, css, size):
    page = browser.new_page(viewport=dict(zip(('width', 'height'), size)), has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('<!doctype html><meta name="viewport" content="width=1024,user-scalable=no">'
                     '<body class="ios"><div id="baseContainer"><div id="mainContent"></div></div></body>')
    for rule in ('_common/sanitize', '_common/base', '_common/common', 'quest/scene0/SideStorySelect',
                 'quest/scene0/StorySelectBeforeFilm1', 'quest/scene0/StorySelectAfterFilm1',
                 'quest/scene0/BattleSelect', 'quest/scene0/Top'):
        page.add_style_tag(content=(css / (rule + '.css')).read_text(encoding='utf8'))
    for lib in ('jquery-3.7.1.min', 'underscore-min', 'backbone-min'):
        page.add_script_tag(content=(web / 'js/libs' / (lib + '.js')).read_text(encoding='utf8'))

    # Exercise the shipped scroll functions and the actual side-story row
    # view with 13 films, independent of profile state and native playback.
    code = (web / 'js/_common/backboneCommon.js').read_text(encoding='utf8')
    methods = code[code.index('a.scrollSet='):code.index('a.scrollSetX=')]
    methods += code[code.index('a.scrollRefresh='):code.index('a.scrollDestroy=')]
    views = web / 'template/quest/scene0'
    page.evaluate("""([methods,view,templates])=>{
      const a=window.common={doc:document,location:'Scene0SideStorySelect',cgti:'touchend',
        ua:{ios:true},storage:{user:true},isScrolled:()=>false,isDoubleTouch:()=>false,
        addClass:(el,c)=>el.classList.add(c),removeClass:(el,c)=>el.classList.remove(c)}
      Function('a',methods)(a)
      const html=window.render=(name,model={})=>_.template(templates[name])({model})
      $('#mainContent').html(html('SideStorySelect',{itemInfoSide:{quantity:0},questNeedItemNum:1}))
      const Row=Function('define','return '+view)((deps,run)=>run(_,Backbone,a,{},{},templates.SideStoryQuestList,{}))
      for(let i=1;i<=13;i++){
        $('#storyList').append(new Row({model:{id:i}}).render().el)
        for(let j=1;j<=9;j++) $('<div class="storyBtnWrap">').html(html('SideStoryQuestBtn',
            {btnId:'SideStoryBtn'+j,btnClass:'finish',btnText:j})).appendTo('#SideStoryFilm'+i)
      }
      a.scrollSet('scrollWrap','scrollInner')
      window.inside=(sel,parent='#scrollWrap')=>{
        const el=document.querySelector(sel),r=el.getBoundingClientRect()
        const p=document.querySelector(parent).getBoundingClientRect()
        const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
        return r.width>0&&r.height>0&&r.top>=p.top-1&&r.bottom<=Math.min(innerHeight,p.bottom)+1&&el.contains(hit)
      }
    }""", [methods, (web / 'js/quest/scene0/parts/SideStoryQuestListView.js').read_text(encoding='utf8'),
           {p.stem: p.read_text(encoding='utf8') for p in views.glob('*.html')}])
    scroll_end(page, 380)
    last = '.listWrapSec:last-child .titleCover'
    assert page.locator('.listWrapSec:last-child .title').inner_text() == 'Film.0'
    assert page.evaluate("s=>inside(s)&&inside('#playBtn','#mainSec')", last)
    edge = page.locator('#storyListSec').evaluate('el=>innerHeight-el.getBoundingClientRect().bottom')
    assert abs(edge-12) < 1, edge
    page.locator(last).tap(timeout=2000)
    page.wait_for_selector('#SideStoryFilm13.open', timeout=2000)
    page.wait_for_timeout(90)  # original scrollRefresh uses a 50ms delay
    scroll_end(page, 380)
    assert page.evaluate("inside('#SideStoryFilm13 #SideStoryBtn9')&&inside('#playBtn','#mainSec')")
    page.locator(last).tap(timeout=2000)
    page.wait_for_timeout(100)
    assert page.evaluate("s=>inside(s)&&!document.querySelector('#SideStoryFilm13.open')", last)

    page.evaluate("""()=>{
      $('#mainContent').html(render('StorySelectBeforeFilm1'))
      for(let i=1;i<=10;i++) $('<div class="scene0QuestListSecWrap">').html(render('QuestList',
          {dayNum:i,needItemNum:1,status:'cleared'})).appendTo('#questList')
      common.location='Scene0StorySelectBeforeFilm1'
      common.scrollSet('scrollWrap','scrollInner')
    }""")
    scroll_end(page, 810)
    assert page.evaluate("inside('.scene0QuestListSecWrap:last-child .scene0QuestListSec')")
    page.evaluate("""()=>{
      $('#mainContent').html(render('StorySelectAfterFilm1'))
      $('#mainSec').html(render('BtnListAfterFilm1'))
      for(let i=1;i<=9;i++) $('<div class="listWrapSec">').html(_.template($('#tempListSec').html())(
          {model:{listId:'row'+i,listTitle:'Film '+i}})).appendTo('#btnList')
      common.location='Scene0StorySelectAfterFilm1'
      common.scrollSet('scrollWrap','scrollInner')
    }""")
    scroll_end(page, 380)
    assert page.evaluate("inside('#row9')")
    assert page.evaluate("""()=>{
      $('#mainContent').html(render('BattleSelect'))
      $('#QuestMainSec').append(render('BattleSelectQuestList',{listId:'battle'}))
      for(let i=1;i<=10;i++) $('<div class="battleBtnSec">').html(render('BattleSelectQuestBtn',
          {btnClass:'battle'+i})).appendTo('#battle')
      return Array.from({length:10},(_,i)=>inside('.battle'+(i+1)+' .tapSec','#mainSec')).every(Boolean)
    }""")
    assert page.evaluate("""()=>{
      $('#mainContent').html(render('Top',{templateClass:'AfterFilm1',limitedMission:{}}))
      return ['#mainStoryBtn','#battleBtn','#sideStoryBtn','#missionBtn'].every(s=>inside(s,'#mainSec'))
    }""")
    for name, selector, top, _ in FRAMES[2:] + tuple((p, '#rewardPopup #rewardListWrap', 150, 138) for p in REWARDS):
        style = page.add_style_tag(content=(css / (name + '.css')).read_text(encoding='utf8'))
        coords = page.evaluate("""selector=>{
          const [outer,inner]=selector.split(' '), [id,cls]=outer.slice(1).split('.')
          $('#mainContent').html('<div><div><div></div></div></div>')
          $('#popupArea').remove()
          const root=id==='rewardPopup'?
            $('<div id="popupArea"><div class="popupContent typeC"><div></div></div></div>')
                .appendTo('#baseContainer').children():$('#mainContent>div>div')
          root.attr('id',id).addClass(cls||'')
          const panel=root[0].getBoundingClientRect()
          const frame=root.children().attr('id',inner.slice(1))[0].getBoundingClientRect()
          return [frame.top-panel.top,panel.bottom-frame.bottom,frame.bottom<=innerHeight]
        }""", selector)
        assert coords == [top, 12, True], (name, coords)
        style.evaluate('el=>el.remove()')
    assert not errors, errors
    print('Scene 0, Film.0, DAY and Battle hit tests, related frame bounds:', size)
    page.close()


if __name__ == '__main__':
    web = Path(sys.argv[1])
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        for size in ((1024, 576), (764, 430), (1024, 768)):
            check_page(browser, web, web / 'css', size)
        browser.close()
