from playwright.sync_api import sync_playwright
import sys,os,base64,json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 device='iPad' if int(sys.argv[3])>600 else 'iPhone'
 p=b.new_page(viewport={'width':int(sys.argv[2]),'height':int(sys.argv[3])},is_mobile=True,has_touch=True,user_agent=f'Mozilla/5.0 ({device}; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148')
 errors=[];store={};reads=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:130]))
 def saves(msg):
  if msg['op']=='read':return store.get(msg['slot'],'')
  store[msg['slot']]=msg['value'];return True
 def packs(a):
  if a['op']=='status':return {'ready':False}
  assert a['op']=='read' and a['key']=='5'
  reads.append(a['size'])
  with open('../resources91/cn_base_05.zip','rb') as f:
   f.seek(a['offset']);return base64.b64encode(f.read(a['size'])).decode()
 p.expose_function('saves92',saves);p.expose_function('packs92',packs)
 p.add_init_script('window.webkit={messageHandlers:{magiaSaves:{postMessage:saves92},magiaPacks:{postMessage:packs92}}}')
 p.on('pageerror',lambda e:print(str(e)[:140]))
 p.on('console',lambda e:print(e.text[:160]) if e.type=='warning' and 'Live2D' in e.text else None)
 p.on('response',lambda r:print('http',r.status,r.url[-85:]) if r.status>=400 and not r.url.endswith(('.png','.jpg')) else None)
 p.context.add_cookies([dict(name='magia_prologue_103401',value='seen',url=sys.argv[1]+'/magica/')])
 p.goto(sys.argv[1]+'/magica/launcher.html')
 assert '0.9.5' in p.locator('small').inner_text()
 p.locator('a[href="./index.html"]').tap()
 p.wait_for_selector('#MyPage',timeout=110000)
 wait=p.wait_for_timeout
 wait(1700)
 def hit(sel):
  p.locator(sel).first.tap(timeout=8000)
  wait(1000)
 def ready(sel):
  p.wait_for_selector(sel,timeout=27000)
  p.wait_for_function("()=>!document.querySelector('#tapBlock')?.offsetWidth && !document.querySelector('#ready')?.offsetWidth",timeout=24000)
  wait(600)
 def shot(label):
  print(label,p.evaluate("()=>[location.hash,document.body.innerText.slice(0,42),[...document.images].filter(e=>e.offsetWidth&&e.src&&!e.naturalWidth).length]"))
  p.screenshot(path='/tmp/menu95-'+label+'.png')
 def back():
  hit('#globalBackBtn');ready('#MyPage')
 if p.locator('#gameStartBtn').count():hit('#gameStartBtn')
 ready('#MyPage')
 shot('home'+sys.argv[2])
 hit('#ios-probe-menu button')
 shot('tool'+sys.argv[2])
 hit('#ios-probe-menu button')
 for key in sys.argv[4:]:
  if key=='config':
   hit('#config');shot('gear'+sys.argv[2])
   assert p.locator('.etcPopWrap .linkBtn').count()==6
   hit('.etcPopWrap .configBtn');ready('#ConfigTop')
   print('volume',p.locator('#bgmSlider').input_value(),p.evaluate('mgMusic.inspect().volume'))
   p.evaluate("gameCommand('game:104,0.70')")
   shot('config');back()
   hit('#config');hit('.etcPopWrap .configBtn');ready('#ConfigTop')
   assert p.locator('#bgmSlider').input_value()=='7'
   back()
  elif key=='profile':
   hit('#favoriteChara .tapArea');ready('#myProfile');shot('profile')
   assert p.locator('#followImageWrap img[data-src*="card_"]').first.evaluate('el=>el.naturalWidth>0')
   hit('#popupArea .closeDefault')
  elif key=='mail':
   hit('#announce');ready('.announceClose');shot('mail');hit('.announceClose')
  elif key=='menu':
   hit('#menu');shot('hidden');hit('#menu');ready('#present')
  elif key=='ap':
   hit('#ap');shot('ap')
   if p.locator('#popupArea .closeDefault').count():hit('#popupArea .closeDefault')
  elif key.startswith('@'):
   hit('#config');hit('.etcPopWrap [data-href="#/'+key[1:]+'"]');wait(5200);shot(key[1:])
   assert '发生错误' not in p.locator('body').inner_text()
   assert p.evaluate('location.hash')=='#/'+key[1:]
   back()
  elif key.startswith('.'):
   hit(key);wait(3300);shot(key[1:])
   if p.locator('#popupArea .popupCloseBtn').count():hit('#popupArea .popupCloseBtn')
   elif p.locator('#globalBackBtn').is_visible():back()
  else:
   hit('[data-href="#/'+key+'"]')
   ready({'MissionTop':'#MissionList','Scene0Top':'#mainStoryBtn'}.get(key,'#'+key))
   shot(key)
   if key=="MemoriaTop":assert p.locator("#MemoriaTop .btnList .linkBtn").count()>=4
   if key=="MissionTop":hit('[data-wrap="mission2"]');shot('total')
   if key=='PresentList':assert p.locator('#presentCnt').inner_text()=='1'
   back()
 print('DONE',errors)
