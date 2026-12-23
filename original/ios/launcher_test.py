import os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for i,(path,selector) in enumerate([('index.html','#gameStartBtn'),('collection.html','#grid button')]):
  page=browser.new_page(viewport={'width':932,'height':430},is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148')
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)[:100]))
  page.add_init_script("""window.webkit={messageHandlers:{magiaSaves:{postMessage:async()=>''},magiaPacks:{postMessage:async()=>({ready:false})}}}""")
  prefix=sys.argv[1]+'/magica/'
  page.goto(prefix+'launcher.html')
  page.locator('a').nth(i).tap()
  page.wait_for_url(prefix+path,wait_until='domcontentloaded')
  page.wait_for_selector(selector,timeout=50000)
  if i==0:
   page.wait_for_timeout(850);page.evaluate("$('#gameStartBtn').trigger('touchend')")
   page.wait_for_selector('#magiaStory .exit',timeout=35000)
   page.locator('#magiaStory .exit').evaluate('el=>el.click()')
   page.wait_for_selector('.live2dArea[data-render=live]',timeout=40000)
  print(path,selector,errors)
  assert not errors
  page.close()
