# SPDX-License-Identifier: GPL-3.0-only
"""Exercise the character screen with its real templates, CSS and horizontal scroller."""
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright


def check_page(browser, web, size):
    page = browser.new_page(viewport=dict(zip(('width', 'height'), size)), has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content('<!doctype html><meta name="viewport" content="width=1024,user-scalable=no">'
                     '<body class="ios"><div id="baseContainer"><div id="mainContent"></div></div></body>')
    for style in ('_common/sanitize', '_common/base', '_common/common', 'chara/CharaTop', 'chara/CharaCommon'):
        page.add_style_tag(content=(web / 'css' / (style + '.css')).read_text('utf8'))
    page.add_script_tag(content=(web / 'js/libs/underscore-min.js').read_text('utf8'))
    code = (web / 'js/_common/backboneCommon.js').read_text('utf8')
    scroll = code[code.index('a.scrollSetX='):code.index('a.scrollRefresh=')]
    templates = {name: (web / 'template/chara' / (name + '.html')).read_text('utf8')
                 for name in ('CharaTop', 'CharaData', 'CharaList', 'CharaListParts')}
    page.evaluate("""([scroll,templates])=>{
      const a={doc:document,location:'CharaListTop',ua:{ios:true},storage:{user:true},isDoubleTouch:()=>false,
        addClass:(el,c)=>el.classList.add(c),removeClass:(el,c)=>el.classList.remove(c)}
      Function('a',scroll)(a)
      const model={card:{rank:'RANK_5',attributeId:'TIMBER',cardName:'Test'},chara:{},level:100,
        maxLevel:100,hp:18783,attack:8010,defense:6669,revision:3,magiaLevel:5,episodeLevel:5,
        expRatio:100,epExpRatio:100,createdAt:'2026/01/01 00:00:00',addendHp:1864,addendAttack:1014,
        addendDefense:2330,composeAttribute:{composed:{HP:0,ATTACK:0,DEFENSE:0}}}
      const render=name=>_.template(templates[name])({model})
      const query=window.findControl=sel=>document.querySelector(sel)
      query('#mainContent').innerHTML='<div>'+render('CharaTop')+'</div><div id="charaListWrap">'+render('CharaList')+'</div>'
      query('#baseContainer').insertAdjacentHTML('beforeend','<div id="charaData" class="top show">'+render('CharaData')+'</div>')
      query('#btnArea .composeAttribute').classList.add('timber')
      query('.lvMaxFlag').classList.add('on')
      query('.episodeLvMaxFlag').classList.add('on')
      query('.orderBtn').classList.add('desc')
      query('#sortBtn').textContent='Magia等级'
      query('#sortPopup').classList.add('filterOn')
      query('#charaListElms').innerHTML=('<li class="userCharaIcon TIMBER RANK_5">'+render('CharaListParts')+'</li>').repeat(24)
      a.scrollSetX('charaListScrollWrap','list')
      document.addEventListener('touchstart',e=>window.tapped=e.target)
      window.box=el=>(typeof el==='string'?query(el):el).getBoundingClientRect()
      window.visibleGroup=(selector,container,n)=>{
        const items=Array.from(document.querySelectorAll(selector))
        return items.length===n && items.every(el=>{
          const r=box(el)
          const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
          return el.contains(hit)&&r.width>0&&r.height>0&&r.left>=container.left&&r.top>=container.top&&
            r.bottom<=container.bottom&&r.right<=container.right
        })
      }
    }""", [scroll, templates])
    page.wait_for_function("getComputedStyle(document.querySelector('#charaData')).opacity==='1'")
    bottom = page.evaluate("""()=>{
      const tray=box('#charaList'), status=box('#charaData'), strip=box('#charaListScrollWrap')
      const safe=window.safe={top:56,bottom:tray.top-8,left:4,right:innerWidth-4}
      const label=document.createRange()
      label.selectNodeContents(findControl('#sortBtn'))
      const order=findControl('.orderBtn')
      order.classList.add('touch')
      const pressed=box(order)
      order.classList.remove('touch')
      return [tray.left,innerWidth-tray.right,innerHeight-tray.bottom,
        status.left>0&&status.width<252&&status.bottom<box('#leaderChangeBtn').top,
        visibleGroup('#leaderChangeBtn,#poseChangeBtn,#btnArea li,#detailBtn',safe,9),
        visibleGroup('#sortBtn,#sortPopup,.orderBtn',tray,3),
        visibleGroup('#charaListElms li:nth-child(-n+10)',strip,10),
        strip.right<box('#sortBtn').left&&box('#sortBtn').bottom<=box('#sortPopup').top,
        label.getBoundingClientRect().right<box(order).left&&pressed.bottom<=box('#sortPopup').top,
        box('#btnArea li.compose').width<142&&box('#charaListElms li').width<78]
    }""")
    assert bottom[:3] == [12, 12, 8] and all(bottom[3:]), (size, bottom)
    for selector in ('#sortBtn', '.orderBtn', '#sortPopup', '#btnArea li.composeAttribute'):
        x, y = page.evaluate("s=>[box(s).left+box(s).width/2,box(s).top+box(s).height/2]", selector)
        page.touchscreen.tap(x, y)
        assert page.evaluate("s=>findControl(s).contains(window.tapped)", selector), (size, selector)

    # Check the actual clientX drag, including the far end, without changing
    # scrollLeft. A transform on the whole bar would break the 160px delta.
    cdp = page.context.new_cdp_session(page)
    y = page.evaluate("box('#charaList').top+54")
    for i in range(2):
        start = page.evaluate("box('#charaListElms').left")
        for j, x in enumerate((760, 600, 440, 280, 120, 60)):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart' if not j else 'touchMove',
                                                  'touchPoints': [{'x': x, 'y': y}]})
            if not i and j == 1:
                assert abs(start - page.evaluate("box('#charaListElms').left") - 160) < 1
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    cdp.detach()
    assert page.evaluate("visibleGroup('#charaListElms li:last-child',box('#charaListScrollWrap'),1)")
    for name in ('Compose', 'ComposeMagia', 'Customize', 'Equip', 'ComposeAttribute'):
        sub = 'Chara' + name
        template = sub + '/' + sub if name == 'ComposeAttribute' else sub
        src = (web / 'template/chara' / (template + '.html')).read_text('utf8')
        style = page.add_style_tag(content=(web / 'css/chara' / (sub + '.css')).read_text('utf8'))
        # The detail view enables this navigation once it has bound the card.
        assert page.evaluate("""([html,id])=>{
          const holder=findControl('#mainContent').firstElementChild
          const doc=new DOMParser().parseFromString(html,'text/html')
          const menu=doc.getElementById('btnArea')
          menu.classList.remove('offLink')
          holder.innerHTML='<div id="'+id+'"></div>'
          holder.firstElementChild.appendChild(menu)
          return visibleGroup('#btnArea li',safe,6)
        }""", [src, sub]), (size, name)
        style.evaluate('el=>el.remove()')
    assert not errors, errors
    print('Character controls, ten slots, sort/filter touches, horizontal drag and detail menus:', size)
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
        for size in ((1024, 576), (764, 430), (667, 375), (1024, 768)):
            check_page(browser, Path(sys.argv[1]), size)
        browser.close()
