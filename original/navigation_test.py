from playwright.sync_api import sync_playwright
import sys,os,base64,json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':932,'height':430},is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148')
 errors=[];store={};reads=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:130]))
 def saves(msg):
  if msg['op']=='read':return store.get(msg['slot'],'')
  store[msg['slot']]=msg['value'];return True
 def packs(a):
  if a['op']=='status':return {'ready':a['key']=='5'}
  assert a['op']=='read' and a['key']=='5'
  reads.append(a['size'])
  with open('../resources91/cn_base_05.zip','rb') as f:
   f.seek(a['offset']);return base64.b64encode(f.read(a['size'])).decode()
 p.expose_function('saves92',saves);p.expose_function('packs92',packs)
 p.add_init_script('window.webkit={messageHandlers:{gameCommand:{postMessage:x=>window.gameCommand(x)},magiaSaves:{postMessage:saves92},magiaPacks:{postMessage:packs92}}}')
 p.on('pageerror',lambda e:print(str(e)[:140]))
 p.on('console',lambda e:print(e.text[:160]) if e.type=='warning' and 'Live2D' in e.text else None)
 p.goto(sys.argv[1]+'/magica/index.html',wait_until='domcontentloaded')
 p.wait_for_selector('#gameStartBtn',timeout=50000)
 p.wait_for_timeout(850)
 p.evaluate("$('#gameStartBtn').trigger('touchend')")
 p.wait_for_selector('#magiaStory .exit',timeout=35000);p.locator('#magiaStory .exit').evaluate('el=>el.click()')
 p.wait_for_selector('.live2dArea[data-render=live]',timeout=40000)
 p.wait_for_timeout(1700)
 def live(id):
  p.wait_for_function('id=>document.querySelector(".live2dArea[data-render=live]")?.dataset.outfit===id',arg=id,timeout=30000)
  print('Live',id,p.locator('#mypageWearScrollOuter .current').inner_text())
 live('101450')
 leader=p.evaluate('iosGame.state().gameUser.leaderId')
 p.evaluate("mgHome.dress('101450')")
 btn=p.locator('#live2dBtn')
 btn.tap(timeout=5000)
 p.wait_for_timeout(1900)
 print(p.evaluate("calls.filter(x=>x.startsWith('game:482,')).slice(-1)"))
 live('101400')
 touch=p.context.new_cdp_session(p)
 rect=btn.bounding_box()
 touch.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=rect['x']+rect['width']/2,y=rect['y']+rect['height']/2)]))
 p.wait_for_timeout(1250)
 touch.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
 p.wait_for_timeout(800)
 p.locator('#wearWrap:not(.off) .wrap').nth(1).tap(timeout=6000)
 p.wait_for_timeout(1750)
 print(p.evaluate("calls.filter(x=>x.startsWith('game:482,')).slice(-1)"))
 p.screenshot(path='/tmp/result93.png')
 assert p.evaluate("mgHome.outfit") not in ['101450','101400']
 suit=p.evaluate('mgHome.outfit')
 live(suit)
 p.locator('#wearDecide').tap(timeout=6000)
 p.wait_for_selector('#wearWrap.off',state='attached')
 p.wait_for_timeout(900)
 p.evaluate("""()=>{for(const arg of ['bad','{"id":"101450","key":"idle"}','{"id":"100700","key":"metamorphose"}'])gameCommand('game:482,'+arg)}""")
 assert p.evaluate('mgHome.outfit')==suit
 p.locator('#present').tap(timeout=5000)
 p.wait_for_function("iosGame.state().userCharaList.find(x=>x.charaId==1014).live2dId==='01'",timeout=15000)
 p.evaluate('iosGame.flush()')
 p.goto(sys.argv[1]+'/magica/index.html?home=4#/MyPage',wait_until='domcontentloaded');live(suit)
 assert '校服' in p.locator('#mypageWearScrollOuter .current').inner_text()
 assert p.evaluate('iosGame.state().gameUser.leaderId')==leader
 assert not errors,errors
 print('PASS')
