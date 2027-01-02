# SPDX-License-Identifier: GPL-3.0-only
"""Check the CN92 root frame, real web viewport, menu hit targets and caption fit."""
import os
from pathlib import Path
import sys
import threading
from http.server import SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from test_cn_accomplish715 import BRIDGE, ROOT, Server


def run(web):
    class Handler(SimpleHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def handle(self):
            try:
                super().handle()
            except (BrokenPipeError, ConnectionResetError):
                pass  # The browser cancels outstanding asset fetches on close.

        def translate_path(self, path):
            if not path.startswith('/magica/'):
                return str(web / 'absent')
            full = (web / path.split('?', 1)[0][len('/magica/'):]).resolve()
            full.relative_to(web)
            return str(full)

    with Server(('127.0.0.1', 0), Handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = 'http://127.0.0.1:%s' % server.server_port
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        try:
            check_quest_lists(browser, web)
            for size,screen in [((764,430),(932,430)), ((667,375),(667,375)), ((1024,768),(1024,768))]:
                check_page(browser, origin, size, screen)
        finally:
            browser.close()
            server.shutdown()


def check_quest_lists(browser, web):
    page = browser.new_page()
    for name, root in [('MainQuest', 'QuestMap'), ('SubQuest', 'SubQuest')]:
        css = (web / 'css/quest' / (name + '.css')).read_text(encoding='utf-8')
        for part in ('', 'Season2'):
            page.set_content(f"""<style>{css}</style><div id="{root}"><div id="content">
                <div id="questListWrap{part}"><ul id="questList{part}">
                <li class="chapter titleHide open"><ul class="sectionList">
                <li class="section">1</li><li class="section off">2</li>
                </ul></li></ul></div></div></div>""")
            states = page.evaluate("""()=>{
              const list=document.querySelector('.sectionList'), chapter=list.parentNode
              const read=()=>[getComputedStyle(list).display, getComputedStyle(list).opacity,
                              getComputedStyle(list.lastElementChild).display]
              const [slide]=list.getAnimations()
              slide.pause()
              slide.currentTime=0
              const paused=read()
              slide.cancel()
              const stopped=read()
              chapter.classList.remove('open')
              const closed=read()[0]
              chapter.classList.remove('titleHide')
              chapter.classList.add('open')
              list.getAnimations().forEach(a=>a.finish())
              return [paused,stopped,closed,read()]
            }""")
            visible = ['block', '1', 'none']
            assert states == [visible, visible, 'none', visible], (name, part, states)
    page.close()


def check_page(browser, origin, size, screen):
    page = browser.new_page(viewport=dict(zip(('width','height'),size)), screen=dict(zip(('width','height'),screen)),
                            has_touch=True, is_mobile=True,
                            user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
    boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text()
    page.add_init_script(BRIDGE.replace('DAY715', '2021-01-12') + boot.replace('http://127.0.0.1:8982', origin))
    # Keep the one-time Puella Historia prologue from opening after close.
    page.add_init_script("localStorage.setItem('watchPuellaHistoriaPrologue','1')")
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(origin + '/magica/index.html', wait_until='domcontentloaded', timeout=60000)
    page.wait_for_selector('.announcementPopup .announceClose', timeout=60000)
    page.wait_for_function("qa715.api.some(([p,s])=>p.endsWith('/read/announcement')&&s===200)")
    page.locator('.announceClose').tap(timeout=6000)
    page.wait_for_selector('.announcementPopup', state='detached')
    page.wait_for_function("document.elementFromPoint(970,24)?.closest('#menu')!=null")
    actual = page.evaluate("""()=>{
      const b=require('backboneCommon')
      const r=s=>document.querySelector(s).getBoundingClientRect()
      const match=q=>Math.abs(q.x)<1 && Math.abs(q.y)<1 && Math.abs(q.right-innerWidth)<1 && Math.abs(q.bottom-innerHeight)<1
      return [innerWidth,innerHeight,b.displayWidth,b.scaleHeight,match(r('#baseContainer')),
        match(r('#globalMenu')),r('#menu').right,r('#MyPage .live2dArea').bottom]
    }""")
    assert actual[0] == 1024 and abs(actual[1]-1024*size[1]/size[0]) < 2, actual
    assert actual[2:7] == [1024, False, True, True, 1024] and abs(actual[-1]-actual[1])<1, actual
    if screen[0]==932:
        report = page.evaluate(r"""async()=>{
          const family='"MagiReco CN Medium",koruri,sans-serif'
          const fonts=await document.fonts.load('21px "MagiReco CN Medium"','圆')
          if(!fonts.length)throw Error('CN font missing')
          const api=window.mgPages38, pen=document.createElement('canvas').getContext('2d')
          const stats={rows:0,extra:0,paged:0,min:16}
          const keys=new Set([...Object.keys(window.mgLines),...Object.keys(window.mgCaptionOnly7114)])
          for(const cue of keys){
            const raw=api.line(cue)
            const text=api.line(cue)
            if(!text)continue
            stats.rows++
            if(text.split('\n').length>3)stats.extra++
            for(const [w,h] of [[428,320],[396,260],[828,320]]){
              const {parts,size,nativeFits}=api.caption7113(raw,w,h)
              stats.min=Math.min(stats.min,size)
              pen.font=size+'px '+family
              if(text.split('\n').length>3&&nativeFits)throw Error('truncated '+cue)
              if(parts.length>1)stats.paged++
              if(parts.join('').replaceAll('\n','')!==text.replaceAll('\n',''))throw Error('changed '+cue)
              for(const part of parts){
                const lines=part.split('\n')
                if(lines.length*size*1.4>h||lines.some(s=>pen.measureText(s).width>w))throw Error('overflow '+cue)
              }
            }
          }
          const key='vo_char_1001_00_01'
          api.show(key,true)
          const node=document.querySelector('#mgDialogue38')
          for(const animation of node.getAnimations())animation.finish()
          const r=node.getBoundingClientRect()
          if(r.bottom>innerHeight-31||r.left<0||node.scrollWidth>node.clientWidth||
             node.textContent.replaceAll('\n','')!==api.line(key).replaceAll('\n',''))throw Error(JSON.stringify([r,node.scrollWidth,node.clientWidth,node.textContent,api.line(key),innerHeight]))
          api.stop()
          return stats
        }""")
        assert report['rows']>15000 and report['extra']>2000, report
        assert report['paged']==0 and report['min']>=14, report
        print('Caption measurements',report,flush=True)
    menu_hidden = "document.querySelector('#status').classList.contains('myPageHide')"
    page.locator('#menu').tap(timeout=6000)
    page.wait_for_function(menu_hidden,timeout=6000)
    page.wait_for_function("document.elementFromPoint(970,24)?.closest('#menu')!=null",timeout=6000)
    page.locator('#menu').tap(timeout=6000)
    page.wait_for_function('!'+menu_hidden,timeout=6000)
    assert not errors and not page.evaluate('qa715.errors'), (errors, page.evaluate('qa715.errors'))
    page.close()
    print('Viewport and touch',size,screen,actual,flush=True)


def check_native(path):
    import cn_story719 as story
    from cn_story_text7114 import MESSAGE_AREA, STAGED_SHA, STAGED_HOME_SHA, TEXT_HOME, apply_story_text
    from cn_viewport7113 import FRAME, apply_frame
    game = path.read_bytes()
    # Frame adjustment remains separate from ADV layout and voice outlines.
    from hashlib import sha256
    before = story.previous(game)
    story.apply(before)
    from cn_story_items7116 import apply_story_items
    from cn_story_cues7117 import apply_story_cues
    from cn_opening7117 import apply_opening
    from cn_image_read7119 import apply_image_read
    from cn_startup7119 import apply_startup
    apply_story_text(before)
    apply_story_items(before)
    apply_story_cues(before)
    apply_opening(before)
    apply_image_read(before)
    apply_startup(before)
    staged = story.stage(game)
    assert before[:FRAME] == staged[:FRAME] and before[FRAME+4:] == staged[FRAME+4:]
    assert staged[FRAME:FRAME+4] == bytes.fromhex('e803679e')
    for lo, hi, expected in (
        (*MESSAGE_AREA, STAGED_SHA),
        (*TEXT_HOME, STAGED_HOME_SHA),
    ):
        assert sha256(staged[lo:hi]).hexdigest()==expected
    before[FRAME+32] ^= 1
    try:
        apply_frame(before)
    except ValueError:
        return
    raise AssertionError('Unknown loadView was accepted')


if __name__ == '__main__':
    check_native(Path(sys.argv[2]))
    run(Path(sys.argv[1]).resolve())
