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
  page.wait_for_timeout(1800)
  def live(model):
   page.wait_for_function("""id=>document.querySelector('.live2dArea[data-render="live"][data-outfit="'+id+'"] canvas')!==null""",arg=model,timeout=25000)
   assert not page.locator('#resultCodeError').count()
   print(model,'loaded')
  live('101450')
  page.touchscreen.tap(335,210) if webkit else page.locator('.live2dArea').tap()
  page.wait_for_function("document.querySelector('.live2dArea').dataset.reactions==='1'")
  def button(selector):
   if webkit:
    x,y=page.locator(selector).evaluate("""e=>{let r=e.getBoundingClientRect(),s=visualViewport.scale;return [(r.x+r.width/2)*s,(r.y+r.height/2)*s]}""")
    page.touchscreen.tap(x,y)
   else:page.locator(selector).tap()
  button('#ios-probe-menu > button')
  button('#ios-probe-menu button:nth-child(5)')
  live('101470')
  assert 'magia_prologue_103401=seen' in page.evaluate('document.cookie')
  second=sys.argv[4]
  assert second.startswith('http://127.0.0.1:') and second!=origin
  state=page.context.storage_state()
  page.close()
  page=b.new_page(storage_state=state,has_touch=True,is_mobile=True,viewport={'width':932,'height':430},service_workers='block',user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148')
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(second+'/') else r.abort())
  page.on('pageerror',lambda e:problems.append(str(e)[:150]))
  page.on('response',lambda r:problems.append(r.url) if r.status>=400 else None)
  page.goto(second+'/magica/index.html',wait_until='domcontentloaded')
  page.locator('#gameStartBtn').wait_for(timeout=60000)
  page.wait_for_timeout(850)
  page.evaluate("""$('#gameStartBtn').trigger('touchend')""")
  live('101470')
  assert page.evaluate("!window.calls.some(c=>c.startsWith('game:261,'))")
  print('new port restored')
  if not webkit:
   ids=page.evaluate('magiaModels')
   i=ids.index('101470')
   for model in ids[i+1:]+ids[:i+1]:
    page.evaluate('changeOutfit()')
    live(model)
  page.evaluate('resetOutfit()')
  live('101450')
  page.wait_for_timeout(900)
  page.screenshot(path='/tmp/home'+sys.argv[2]+'.png')
  print(page.url,problems)
  assert not problems
  b.close()
if __name__=='__main__':test(sys.argv[1],'wk' in sys.argv,'skip' in sys.argv)
