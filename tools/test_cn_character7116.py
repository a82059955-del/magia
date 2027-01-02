# SPDX-License-Identifier: GPL-3.0-only
"""Exercise character and formation trays with their own templates, CSS and horizontal scroller."""
import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright


def check_page(browser, web, size, view='chara/CharaTop'):
    team = view != 'chara/CharaTop'
    page = browser.new_page(viewport=dict(zip(('width', 'height'), size)), has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Resolve badge URLs in computed styles without contacting a pack server.
    page.set_content('<!doctype html><base href="file:///magica/"><meta name="viewport" content="width=1024,user-scalable=no">'
                     '<body class="ios"><div id="baseContainer"><div id="mainContent"></div></div></body>')
    styles = (view,) if team else (view, 'chara/CharaCommon')
    for style in ('_common/sanitize', '_common/base', '_common/common', *styles):
        page.add_style_tag(content=(web / 'css' / (style + '.css')).read_text('utf8'))
    page.add_script_tag(content=(web / 'js/libs/underscore-min.js').read_text('utf8'))
    code = (web / 'js/_common/backboneCommon.js').read_text('utf8')
    scroll = code[code.index('a.scrollSetX='):code.index('a.scrollRefresh=')]
    templates = {name: (web / 'template/chara' / (name + '.html')).read_text('utf8')
                 for name in ('CharaTop', 'CharaData', 'CharaList', 'CharaListParts')}
    if team:
        templates['team'] = (web / 'template' / (view + '.html')).read_text('utf8')
    page.evaluate("""([scroll,templates,view])=>{
      const a={doc:document,location:templates.team?view:'CharaListTop',ua:{ios:true},storage:{user:true},isDoubleTouch:()=>false,
        addClass:(el,c)=>el.classList.add(c),removeClass:(el,c)=>el.classList.remove(c)}
      Function('a',scroll)(a)
      const model={card:{rank:'RANK_5',attributeId:'TIMBER',cardName:'Test'},chara:{},level:100,
        maxLevel:100,hp:18783,attack:8010,defense:6669,revision:3,magiaLevel:5,episodeLevel:5,
        expRatio:100,epExpRatio:100,createdAt:'2026/01/01 00:00:00',addendHp:1864,addendAttack:1014,
        addendDefense:2330,composeAttribute:{composed:{HP:0,ATTACK:0,DEFENSE:0}}}
      const render=name=>_.template(templates[name])({model,deckCatType:'quest',questLoopStatus:'none',
        eventMaster:{eventId:1022},eventTraining:{message:''}})
      const query=window.findControl=sel=>document.querySelector(sel)
      query('#mainContent').innerHTML='<div>'+render(templates.team?'team':'CharaTop')+'</div><div id="charaListWrap">'+render('CharaList')+'</div>'
      if(!templates.team){
        query('#baseContainer').insertAdjacentHTML('beforeend','<div id="charaData" class="top show">'+render('CharaData')+'</div>')
        query('#btnArea .composeAttribute').classList.add('timber')
        query('.lvMaxFlag').classList.add('on')
        query('.episodeLvMaxFlag').classList.add('on')
      }else if(view==='DeckFormation'){
        query('#DeckFormation').insertAdjacentHTML('beforeend',
          '<div class="deckViewWrap"><div class="deckPartsWrap"><div class="deckParts on select"><div class="select"></div></div></div></div>')
      }
      query('.orderBtn').classList.add('desc')
      query('#sortBtn').textContent='Magia等级'
      query('#sortPopup').classList.add('filterOn')
      query('#charaListElms').innerHTML=('<li class="userCharaIcon TIMBER RANK_5">'+render('CharaListParts')+'</li>').repeat(24)
      if(templates.team){
        const cards=query('#charaListElms').children, training=view==='EventTrainingCharaSelect'
        cards[0].classList.add('select',training?'remove':'formationRemove')
        cards[1].classList.add(training?'trainingSelect':'formationCurrent')
        if(view==='DeckFormation')cards[2].insertAdjacentHTML('beforeend','<div class="gauge"></div>')
      }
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
    }""", [scroll, templates, view.split('/')[-1]])
    if team:
        page.evaluate("findControl('#charaListWrap').classList.add('open')")
        page.wait_for_function("findControl('#charaListWrap').getAnimations().every(a=>a.playState==='finished')")
    else:
        page.wait_for_function("getComputedStyle(document.querySelector('#charaData')).opacity==='1'")
    bottom = page.evaluate("""()=>{
      const tray=box('#charaList'), strip=box('#charaListScrollWrap')
      const safe=window.safe={top:56,bottom:tray.top-8,left:4,right:innerWidth-4}
      const label=document.createRange()
      label.selectNodeContents(findControl('#sortBtn'))
      const order=findControl('.orderBtn')
      order.classList.add('touch')
      const pressed=box(order)
      order.classList.remove('touch')
      const team=!findControl('#charaData'), training=!!findControl('.trainingSelect')
      const badgeFits=(index,kind)=>{
        const el=findControl('#charaListElms li:nth-child('+index+') .att')
        const css=getComputedStyle(el,'::before'), r=box(el), scale=r.width/el.offsetWidth
        const bottom=r.bottom-parseFloat(css.bottom)*scale
        const left=r.left+parseFloat(css.left)*scale
        return css.backgroundImage.includes('icon_chara_list_'+kind+'.png')&&
          bottom<=strip.bottom&&bottom-parseFloat(css.height)*scale>=strip.top&&
          left>=strip.left&&left+parseFloat(css.width)*scale<=strip.right
      }
      const checks=team?[
        badgeFits(1,'quit')&&badgeFits(2,training?'select':'entry'),
        !findControl('.deckParts.select .select')||box('.deckParts.select .select').bottom<=tray.top,
        !findControl('#charaListElms .gauge')||box('#charaListElms .gauge').top>=strip.top
      ]:[
        box('#charaData').left>0&&box('#charaData').width<252&&box('#charaData').bottom<box('#leaderChangeBtn').top,
        visibleGroup('#leaderChangeBtn,#poseChangeBtn,#btnArea li,#detailBtn',safe,9),box('#btnArea li.compose').width<142
      ]
      return [tray.left,innerWidth-tray.right,innerHeight-tray.bottom,...checks,
        visibleGroup('#sortBtn,#sortPopup,.orderBtn',tray,3),
        visibleGroup('#charaListElms li:nth-child(-n+10):not(.trainingSelect)',strip,training?9:10),
        strip.right<box('#sortBtn').left&&box('#sortBtn').bottom<=box('#sortPopup').top,
        label.getBoundingClientRect().right<box(order).left&&pressed.bottom<=box('#sortPopup').top,
        box('#charaListElms li').width<78]
    }""")
    assert bottom[:3] == [12, 12, 8] and all(bottom[3:]), (view, size, bottom)
    extra = ('#charaListElms li:first-child', '#charaListElms li:nth-child(10)') if team else ('#btnArea li.composeAttribute',)
    for selector in ('#sortBtn', '.orderBtn', '#sortPopup', *extra):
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
    if team:
        page.evaluate("findControl('#charaListWrap').classList.remove('open')")
        assert page.evaluate("box('#charaList').top>=innerHeight"), (view, size, 'tray remains when closed')
        assert not errors, errors
        print(view, 'badges, icons, touches, scroll and close:', size)
        page.close()
        return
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
            for view in ('formation/DeckFormation', 'formation/FormationQuest', 'event/training/EventTrainingCharaSelect'):
                check_page(browser, Path(sys.argv[1]), size, view)
        browser.close()
