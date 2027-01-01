# SPDX-License-Identifier: GPL-3.0-only
"""Run the real staged patrol cut-ins in Chromium with private, synthetic receipts."""
from http.server import SimpleHTTPRequestHandler
import os
from pathlib import Path
import sys
import threading

from playwright.sync_api import sync_playwright
from test_cn_accomplish715 import BRIDGE, ROOT, Server


# Observe the actual page and its messages. Keep the stock AMD modules, CSS,
# animations, navigation and reward views. Mock iPhone handlers before boot captures them.
NATIVE = """
;(()=>{
  const h=webkit.messageHandlers, send=h.gameCommand.postMessage, pack=h.magiaPacks.postMessage
  const trace=h.mgTrace17.postMessage
  h.mgTrace17.postMessage=b=>{
    if(window.probe && b.kind==='story' && b.asset.startsWith('71122_patrol_'))
      probe.log.push([b.phase,b.asset.slice('71122_patrol_'.length),b.count])
    return trace(b)
  }
  h.magiaPacks.postMessage=b=>b.key==='22' && b.op==='mini' ? Promise.resolve(1) : pack(b)
  h.gameCommand.postMessage=cmd=>{
    const p=window.probe
    if(p && cmd.startsWith('game:432,')){
      const rows=JSON.parse(cmd.slice(9))
      if(p.commands.length===1)p.pose=Math.round(performance.now())
      p.commands.push(rows.map(v=>[v.id,v.animeList[0]]))
    }
    if(p && cmd==='game:433'){
      p.dismissed=Math.round(performance.now())
      p.commands.push('hide')
    }
    return send(cmd)
  }
})();
"""

OBSERVE = r"""
()=>{
  const a=require('backboneCommon'), set=a.setStyle
  a.setStyle=function(css){
    if(window.probe?.mode==='paused')
      css+='#PatrolCutin .curtainWrap,#PatrolCutin #textWrap>*{animation-play-state:paused!important}'
    // Unbind the original CSS definitions in-memory only, before style insertion.
    if(window.probe?.mode.startsWith('missing')){
      css=css.replace(/@(?:-webkit-)?keyframes\s+patrolResult_\w+/g, name=>{
        if(probe.mode==='missing' && !name.endsWith('_curtain'))return name
        probe.removed++
        return name+'_unbound'
      })
    }
    return set.call(this, css)
  }
  function end(e){
    const p=window.probe
    if(!p || !e.isTrusted)return
    if(p.mode==='missing-all' && e.target.matches('#itemResult .maskWrap')){
      p.ignoredChest++
      e.stopImmediatePropagation()
      return
    }
    if(!e.target.closest('#PatrolCutin') ||
       !['curtainWrapL','textBg2'].includes(e.target.id))return
    p.events.push(e.target.id)
    if(p.mode==='lost')e.stopImmediatePropagation()
    if(p.mode==='duplicate')e.target.dispatchEvent(new AnimationEvent('webkitAnimationEnd',
       {bubbles:true,animationName:e.animationName}))
  }
  for(const name of ['animationend','webkitAnimationEnd','webkitanimationend'])addEventListener(name,end,true)

  // Measure both rendered widths relative to the 1024px container so this also
  // works on the iOS 1280px viewport with a scaled #baseContainer.
  function frame(){
    requestAnimationFrame(frame)
    const p=window.probe, root=document.querySelector('#PatrolCutin')
    if(!p)return
    const now=Math.round(performance.now())
    if(!root){if(p.first)p.gone??=now;return}
    if(p.mode==='cancel' && !p.cancelled && p.wide && now-p.wide>120){
      const doors=root.getAnimations({subtree:true}).filter(m=>m.animationName==='patrolResult_curtain')
      p.cancelled=doors.length
      for(const m of doors)m.cancel()
    }
    const w=root.getBoundingClientRect().width*410/1024
    if(!w)return
    p.first??=now
    const [l,r]=['L','R'].map(s=>root.querySelector('#curtainWrap'+s).getBoundingClientRect().width/w)
    if(l>1.6 && r>1.6)p.wide??=now
    if(p.wide && l>.35 && l<1.25 && r>.35 && r<1.25)p.middle??=now
    if(p.wide && l<.01 && r<.01)p.closed??=now
    const style=s=>getComputedStyle(root.querySelector('#textWrap '+s))
    if(+style('.bg1').opacity>.5)p.plate??=now
    if(+style('.text').opacity>.9){
      p.title??=now
      p.image=style('.text').backgroundImage
    }
  }
  requestAnimationFrame(frame)
}
"""

ENTER = """
([mode,claim,count])=>{
  const a=require('backboneCommon'), s=a.storage
  const cards=s.userCardListEx.toJSON().map(v=>v.charaId)
  const areas=[1,2].slice(0,count).map(key=>s.userPatrolList.toJSON().find(v=>v.patrolArea.areaKey===key))
  const rows=areas.map((v,i)=>({patrolAreaId:v.patrolAreaId,riche:101+i,
      ...Object.fromEntries(cards.slice(5*i,5*i+5).map((id,k)=>['charaId'+(k+1),id]))}))
  if(mode==='missing-all')rows[0].dropRewardCodes='ITEM_GACHA_TICKET_1'
  window.probe={mode,log:[],events:[],commands:[],removed:0,ignoredChest:0,team:cards.slice(0,5).map(id=>id+'00')}
  a.patrolBgIndex=1
  a[claim?'patrolEndResponse':'patrolStartResponse']={userPatrolList:areas,userPatrolResultList:rows}
  location.hash=claim && count===2?'#/PatrolLumpResult':'#/PatrolResult'
}
"""


def exercise(page, mode, claim=False, count=1):
    page.evaluate(ENTER, [mode, claim, count])
    page.wait_for_selector('#PatrolCutin', state='attached')
    if mode in ('leave', 'leave-claim'):
        page.wait_for_function('probe.title' if claim else 'probe.wide && probe.middle')
        page.evaluate("location.hash='#/PatrolTop'")
    elif claim:
        for i in range(count):
            page.wait_for_function("""gold=>document.querySelector('#tapAction.active')
                && document.querySelector('#goldNum')?.textContent===gold""", arg=f'+{101+i}')
            assert page.locator('#PatrolResult').count() == 1
            if mode == 'missing-all':
                assert page.locator('#getItemList li').count() == (1 if i == 0 else 0)
                assert page.evaluate('probe.ignoredChest') >= 1
            page.locator('#tapAction').evaluate("el=>$(el).trigger(require('backboneCommon').cgti)")
    page.wait_for_selector('#PatrolTop', state='attached')
    assert page.url.endswith('#/PatrolTop')
    page.wait_for_selector('#PatrolCutin', state='detached')
    p = page.evaluate("probe")
    poses = ['stance', 'reaction'] if claim else ['wait', 'stance']
    expected = [[[unit, pose] for unit in p['team']] for pose in poses]
    if mode == 'leave':
        assert p['commands'] == expected[:1] + ['hide'] and 'title' not in p, p
        return
    if mode == 'leave-claim':
        assert p['commands'] == expected + ['hide'] and not page.locator('#PatrolResult').count(), p
        return
    assert p['commands'] == expected + ['hide'], p
    assert [(name, value) for phase, name, value in p['log'] if phase == 'finish'] == [
        ('doors', 0), ('title', 1000)], p
    assert abs(p['pose'] - p['closed']) < 360, p
    assert p['wide'] < p['middle'] < p['closed'] <= p['plate'] <= p['title'] < p['gone'], p
    assert ('txt_finish.png' if claim else 'txt_start.png') in p['image'], p
    fallback = [name for phase, name, value in p['log'] if phase == 'fallback']
    if mode.startswith('missing') or mode in ('cancel', 'paused'):
        if mode.startswith('missing'):
            assert p['removed'] >= (5 if mode == 'missing-all' else 1), p
        if mode == 'cancel':
            assert p['cancelled'] == 2, p
        assert {'left', 'right'} <= set(fallback), p
        if mode in ('missing-all', 'paused'):
            assert {'text', 'textBg1', 'textBg2_1', 'textBg2_2'} <= set(fallback), p
    else:
        assert not fallback, p
    if mode in ('lost', 'duplicate'):
        assert {'curtainWrapL', 'textBg2'} <= set(p['events']), p
    # Original times: curtain 1.633s, second plate 1.333s, hold 0.5s/1s.
    opening = p['closed'] - p['wide']
    # The reward view may do synchronous model work before the next frame.
    # Command 433 marks the actual end of the cut-in, before that work.
    show = p['dismissed'] - p['wide']
    assert 1350 < opening < 2100 and (3600 if claim else 3100) < show < 4650, p
    print(mode, 'claim' if claim else 'start', count, 'team(s)', opening, show, 'ms', flush=True)


def run(web):
    class Handler(SimpleHTTPRequestHandler):
        protocol_version = 'HTTP/1.1'

        def log_message(self, *args):
            pass

        def handle(self):
            try:
                super().handle()
            except (BrokenPipeError, ConnectionResetError):
                pass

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
        page = browser.new_page(viewport={'width': 864, 'height': 486}, screen={'width': 932, 'height': 430},
                                has_touch=True, is_mobile=True,
                                user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148')
        boot = (ROOT / 'original/cn-offline/MagiaWebBoot.js').read_text('utf8')
        page.add_init_script(BRIDGE.replace('DAY715', '2021-01-12') + NATIVE + boot.replace('http://127.0.0.1:8982', origin))
        page.add_init_script("localStorage.setItem('watchPuellaHistoriaPrologue','1')")
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        try:
            page.goto(origin + '/magica/index.html', wait_until='domcontentloaded', timeout=60000)
            page.wait_for_selector('.announcementPopup .announceClose', timeout=60000)
            page.wait_for_function("qa715.api.some(([p,s])=>p.endsWith('/read/announcement')&&s===200)")
            page.locator('.announceClose').tap(timeout=6000)
            page.wait_for_selector('.announcementPopup', state='detached')
            assert page.evaluate("require('backboneCommon').ua.ios && innerWidth===1280")
            page.set_default_timeout(15000)
            page.evaluate(OBSERVE)
            exercise(page, 'leave')
            exercise(page, 'normal', count=2)
            exercise(page, 'lost')
            exercise(page, 'duplicate', claim=True)
            exercise(page, 'leave-claim', claim=True, count=2)
            exercise(page, 'missing-all', claim=True, count=2)
            exercise(page, 'missing', count=2)
            exercise(page, 'paused')
            exercise(page, 'cancel')
            assert not errors and not page.evaluate('qa715.errors')
        except Exception:
            print(page.url, errors, page.evaluate('[window.probe,window.qa715?.errors]'), flush=True)
            raise
        finally:
            browser.close()
            server.shutdown()


if __name__ == '__main__':
    run(Path(sys.argv[1]).resolve())
