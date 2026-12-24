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
 print(p.evaluate('''()=>[iosGame.state().userCharaList.length,iosGame.state().userCharaList.filter(x=>x.charaId==1007).length,typeof mgStagePacks,typeof mgLocalModels,document.querySelector('.live2dArea').dataset.outfit]'''),errors)
 def live(id):
  p.wait_for_function('id=>document.querySelector(".live2dArea[data-render=live]")?.dataset.outfit===id',arg=id,timeout=28000)
 def click(sel):p.locator(sel).evaluate('e=>e.click()')
 leader=p.evaluate('iosGame.state().gameUser.leaderId')
 p.evaluate('pickHome()')
 assert p.locator('[data-cid]').count()==230
 p.fill('#mgPanel input','100701')
 assert p.locator('[data-cid]').count()==1
 click('[data-cid="1007"]');live('100700')
 p.evaluate('pickHome()');click('.wardrobe');click('#mgPanel .suits button:nth-child(2)')
 print(p.evaluate('()=>[mgHome.outfit,mgHome.available("1007"),document.querySelector(".live2dArea").dataset.render]'))
 live('100701')
 assert reads and p.evaluate('iosGame.state().gameUser.leaderId')==leader
 print('Loaded 100701',len(reads))
 p.reload(wait_until='domcontentloaded');live('100701')
 p.evaluate('pickHome()');click('[data-cid="1014"]');live('101450')
 assert p.evaluate('iosGame.state().gameUser.leaderId')==leader
 assert not errors,errors
 print('Home selection passed')
