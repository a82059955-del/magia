from playwright.sync_api import sync_playwright
import sys,os,base64,json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':852,'height':393},is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148')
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
 p.add_init_script('window.webkit={messageHandlers:{magiaSaves:{postMessage:saves92},magiaPacks:{postMessage:packs92}}}')
 p.on('pageerror',lambda e:print(str(e)[:140]))
 p.on('console',lambda e:print(e.text[:160]) if e.type=='warning' and 'Live2D' in e.text else None)
 p.goto(sys.argv[1]+'/magica/index.html',wait_until='domcontentloaded')
 p.wait_for_selector('#gameStartBtn',timeout=50000)
 p.wait_for_timeout(850)
 p.evaluate("$('#gameStartBtn').trigger('touchend')")
 p.wait_for_selector('#magiaStory .exit',timeout=35000);p.locator('#magiaStory .exit').evaluate('el=>el.click()')
 p.wait_for_selector('.live2dArea[data-render=live]',timeout=40000)
 p.wait_for_timeout(1700)
 print(p.evaluate("""()=>{let s=iosGame.state();return [1102,1107,1112,1121,1137,1203,1209,1210,1301,1401,1801,2104,2107,3501,3503,3504,3505].filter(id=>s.userCharaList.some(x=>x.charaId===id)).map(id=>[id,s.userLive2dList.filter(x=>x.charaId===id).map(x=>x.live2dId)])}"""))
 def snap():
  print(p.evaluate("""()=>[mgHome.outfit,document.querySelector('#live2dBtn').className,[...document.querySelectorAll('#mypageWearScrollOuter .wrap')].map(x=>[x.textContent,x.classList.contains('current')]),calls.filter(x=>x.startsWith('game:311,')).slice(-2)]"""))
 p.evaluate("pickHome()");p.locator('[data-cid="1301"]').evaluate('el=>el.click()')
 def live(suffix):
  p.wait_for_function("""s=>window.mgHome?.outfit==='1301'+s && document.querySelector('.live2dArea[data-render=live]')?.dataset.partner===(s==='00'?'130102':undefined)""",arg=suffix,timeout=85000)
  p.wait_for_timeout(1750);snap()
  p.screenshot(path='/tmp/duo'+suffix+'.png')
 live('00')
 p.evaluate("mgHome.dress('130100')")
 for s in ['01','02','00']:
  p.locator('#live2dBtn').tap(timeout=5000);live(s)
 def hold():
  btn=p.locator('#live2dBtn')
  rect=btn.bounding_box()
  touch=p.context.new_cdp_session(p)
  touch.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=rect['x']+rect['width']/2,y=rect['y']+rect['height']/2)]))
  p.wait_for_timeout(1250)
  touch.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  p.wait_for_timeout(800)
 hold()
 p.locator('#wearWrap:not(.off) .wrap').nth(2).tap(timeout=5000)
 live('02')
 p.locator('#wearDecide').tap(timeout=5000)
 p.wait_for_timeout(1200)
 leader=p.evaluate('iosGame.state().gameUser.leaderId')
 p.evaluate('pickHome()');p.locator('[data-cid="3501"]').evaluate('el=>el.click()')
 p.wait_for_selector('.live2dArea[data-outfit="350100"][data-partner="350101"][data-render=live]')
 p.locator('#live2dBtn').tap(timeout=5000)
 p.wait_for_selector('.live2dArea[data-outfit="350101"][data-render=live]:not([data-partner])')
 p.wait_for_timeout(1700)
 hold()
 p.wait_for_selector('#mgPanel .suits',timeout=5000)
 assert p.evaluate('iosGame.state().gameUser.leaderId')==leader
 assert not errors,errors
 print('PASS')
