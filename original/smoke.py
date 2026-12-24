from playwright.sync_api import sync_playwright
import os,sys
def smoke(origin):
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
  page=b.new_page(user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1',has_touch=True,is_mobile=True,viewport={'width':1024,'height':576},service_workers='block')
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin+'/') else r.abort())
  page.on('pageerror',lambda e:print('ERROR',str(e)[:200],e.stack[:380]))
  page.on('console',lambda e:print(e.type,e.text[:200]) if e.type=='error' else None)
  page.on('dialog',lambda d:d.dismiss())
  for name,t in [('MyPage','使用条款确认'),('MainQuest','浅梦的黎明'),('GachaTop','单抽扭蛋'),('CharaListTop','筛选')]:
   if name=='MyPage':
    page.goto(origin+'/magica/index.html',wait_until='domcontentloaded')
   else:
    page.locator('#ios-probe-menu > button').tap()
    page.locator('#ios-probe-menu div button').nth(['MyPage','MainQuest','GachaTop','CharaListTop'].index(name)).tap()
   try:page.wait_for_function('(t)=>document.body?.innerText.includes(t)',arg=t,timeout=55000)
   finally:
    page.wait_for_timeout(1800)
    print(name,page.evaluate('()=>[document.body.innerText.slice(0,400),window.calls?.slice(-2)]'))
    page.screenshot(path='/tmp/'+name+'.png')
  b.close()
if __name__=='__main__':smoke(sys.argv[1])
