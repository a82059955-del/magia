"""Run the packaged voice bridge and actual Live2D player on a lightweight MyPage fixture."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path)
 p=b.new_page(viewport={'width':932,'height':430},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 scripts=['home/vendor/core','home/vendor/pixi','home/vendor/display','home/roster','home/models','talk/lines','talk/cues','talk/talk','entry']
 html='<!doctype html><body><div id="MyPage"><div class="live2dArea" style="width:420px;height:420px"></div></div>'+''.join(f'<script src="{s}.js"></script>' for s in scripts)
 p.route('**/fixture.html*',lambda route:route.fulfill(content_type='text/html',body=html))
 p.goto(sys.argv[1]+'/magica/fixture.html#/MyPage')
 p.evaluate("""()=>{window.iosGame={notice(){}}
 gameCommand('game:311,'+JSON.stringify({id:'200151',key:'vo_char_2001_51_29'}))
 gameCommand('game:121')
 gameCommand('game:481,'+JSON.stringify({id:'200151',voice:'vo_char_2001_51_33'}))
 gameCommand('game:481,'+JSON.stringify({id:'200151',voice:'vo_char_2001_51_36'}))
 }""")
 p.wait_for_function("mgTalk.currentCue?.voice==='vo_char_2001_51_36'")
 assert p.locator('#mgCaption').count()==1
 assert p.get_attribute('.live2dArea','data-reactions')=='1'
 p.evaluate("gameCommand('game:120,vo_char_2001_51_37')")
 assert p.evaluate("mgTalk.currentCue.source==='direct' && mgTalk.currentCue.requested.endsWith('_37')")
 p.evaluate("gameCommand('game:120,vo_char_1014_50_33')")
 assert p.evaluate("mgTalk.currentCue.model==='200151'")
 p.evaluate("gameCommand('game:481,{invalid')")
 p.evaluate("gameCommand('game:121')")
 assert p.evaluate("!mgTalk.currentCue && !document.querySelector('#mgCaption')")
 p.evaluate("changeOutfit()")
 p.evaluate("gameCommand('game:481,'+JSON.stringify({id:'200151',voice:'vo_char_2001_51_33'}))")
 p.wait_for_function("mgTalk.currentCue?.model==='200152'")
 c=p.evaluate('mgTalk.currentCue')
 assert c['voice']=='vo_char_2001_00_33' and c['path'].endswith(c['voice']+'_hca.hca'),c
 p.evaluate("changeOutfit();gameCommand('game:312')")
 p.wait_for_function("!document.querySelector('.live2dArea').dataset.pending")
 assert not p.evaluate("mgTalk.currentCue")
 assert not errors,errors
 print('OK: burst, direct, stale owner, stop, malformed message, costume mapping and exit')
