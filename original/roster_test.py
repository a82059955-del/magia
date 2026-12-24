"""Exercise the in-memory test profile on an isolated loopback origin."""
from playwright.sync_api import sync_playwright
import sys,os
def test(origin,webkit,skip):
 assert origin.startswith('http://127.0.0.1:')
 with sync_playwright() as pw:
  browser=pw.webkit if webkit else pw.chromium
  b=browser.launch(executable_path=browser.executable_path if webkit else os.getenv("CHROMIUM"))
  page=b.new_page(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',has_touch=True,is_mobile=True,viewport={'width':932,'height':430},service_workers='block')
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  problems=[]
  if webkit:
   slots={}
   def native(payload):
    k=payload['slot']
    if payload['op']=='read':return slots.get(k,'')
    slots[k]=payload['value']
    return True
   page.expose_function('mockStorage',native)
   page.add_init_script("window.webkit={messageHandlers:{magiaSaves:{postMessage:p=>window.mockStorage(p)}}}")
  page.on('console',lambda e:print(e.type,e.text[:170]) if e.type=='error' else None)
  page.on('pageerror',lambda e:print(str(e)[:150]))
  page.on('pageerror',lambda e:problems.append(str(e)[:150]))
  page.on('response',lambda r:problems.append(r.url) if r.status>=400 else None)
  page.goto(origin+'/magica/index.html',wait_until='domcontentloaded')
  page.locator('#gameStartBtn').wait_for(timeout=60000)
  page.wait_for_timeout(850)
  page.evaluate("""$('#gameStartBtn').trigger('touchend')""")
  page.locator('#magiaStory').wait_for(timeout=35000)
  def tap(selector):
   x,y=page.locator('#magiaStory '+selector).evaluate("""e=>{let r=e.getBoundingClientRect(),s=visualViewport.scale;return [(r.x+r.width/2)*s,(r.y+r.height/2)*s]}""")
   if webkit:page.touchscreen.tap(x,y)
   else:page.locator("#magiaStory "+selector).tap()
   page.wait_for_timeout(350)
  tap('.next')
  print('after tap',page.locator('#magiaStory span').inner_text())
  assert page.locator('#magiaStory span').inner_text()=='2 / 148'
  tap('.prev')
  assert page.locator('#magiaStory span').inner_text()=='1 / 148'
  if skip:tap('.exit')
  else:
   page.evaluate("""()=>{for(let i=1;i<148;i++)document.querySelector('#magiaStory .next').click()}""")
   assert page.locator('#magiaStory span').inner_text()=='148 / 148'
   tap('.next')
  page.wait_for_function("""()=>location.hash==='#/MyPage'&&document.querySelector('#MyPage')&&!document.querySelector('#magiaStory')&&document.elementFromPoint(innerWidth/2,innerHeight/2)?.closest('#MyPage')!=null""",timeout=20000)

  def check(cid):
   try:
    page.wait_for_function('cid=>document.querySelector(".live2dArea[data-render=live]")?.dataset.outfit.startsWith(cid)',arg=cid,timeout=55000)
   except Exception:
    print('failure',page.evaluate('()=>[document.body.innerText.slice(0,300),window.calls?.slice(-3)]'),problems);raise
   page.wait_for_timeout(700)
   assert page.evaluate('()=>{const s=iosGame.state();return s.userCharaList.find(a=>a.userCardId===s.gameUser.leaderId).charaId}')==int(cid)
   print('live',cid,page.evaluate("document.querySelector('.live2dArea').dataset.outfit"),problems)
  check('1014')
  print('greeting',page.evaluate('()=>[calls.filter(c=>c.startsWith("game:311,")).slice(-1),mgTalk.currentCue]'))
  print('game BGM commands',page.evaluate("calls.filter(c=>c.startsWith('game:10')).slice(-12)"))
  page.evaluate("mgMusic.panel()")
  page.locator('#mgMusicPanel button').first.evaluate('b=>b.click()')
  page.evaluate("gameCommand('game:100,bgm00_system02')")
  page.wait_for_function("mgMusic.inspect().id==='bgm00_system02' && mgMusic.inspect().peak>.005",timeout=12000)
  print('game music',page.evaluate('mgMusic.inspect()'))
  page.evaluate("gameCommand('game:101')")
  assert not page.evaluate("mgMusic.inspect().id")
  page.locator('#mgMusicPanel button').last.evaluate('b=>b.click()')
  page.evaluate('openTalk()')
  assert page.locator('#mgPreferences #lines button').count()>0
  page.locator('#mgPreferences #scenes button').nth(1).evaluate('b=>b.click()')
  page.locator('#mgPreferences #next').evaluate('b=>b.click()')
  assert page.inner_text('#mgCaption')
  assert '11011' in page.evaluate('getComputedStyle(document.body).backgroundImage')
  page.evaluate('iosGame.backup()')
  page.evaluate('pickHome()')
  print('picker',page.locator('[data-cid]').count())
  page.screenshot(path='/tmp/picker'+sys.argv[2]+'.png')
  page.locator('[data-cid="2001"]').evaluate('el=>el.click()')
  page.wait_for_url(lambda url:'?home=' in url,wait_until='domcontentloaded',timeout=24000)
  check('2001')
  page.touchscreen.tap(335,210) if webkit else page.locator('.live2dArea').tap()
  page.wait_for_timeout(600)
  assert page.evaluate('''()=>{const cmd=calls.filter(c=>c.startsWith("game:481,")).pop()
    const cue=mgTalk.currentCue
    return cmd&&cue?.source==='touch'&&cmd.includes(cue.requested)&&cue.path.endsWith(cue.voice+"_hca.hca")
     &&document.querySelectorAll('#mgCaption').length===1}''')
  print('caption',page.evaluate("document.getElementById('mgCaption')?.innerText?.slice(0,50)"))
  page.screenshot(path='/tmp/hero'+sys.argv[2]+'.png')
  page.evaluate('changeOutfit()')
  page.wait_for_timeout(2200)
  outfit=page.evaluate("document.querySelector('.live2dArea').dataset.outfit")
  page.reload(wait_until='domcontentloaded')
  check('2001')
  assert page.evaluate("document.querySelector('.live2dArea').dataset.outfit")==outfit
  print('backup',page.evaluate('iosGame.info()'))
  page.evaluate('void iosGame.restore()')
  page.wait_for_url(lambda url:'?restored=' in url,wait_until='domcontentloaded',timeout=25000)
  check('1014')
  print('greeting',page.evaluate('()=>[calls.filter(c=>c.startsWith("game:311,")).slice(-1),mgTalk.currentCue]'))
  assert not problems
  b.close()
if __name__=='__main__':test(sys.argv[1],'wk' in sys.argv,True)
