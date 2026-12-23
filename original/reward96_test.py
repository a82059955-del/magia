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
 assert '0.9.6' in p.locator('small').inner_text()
 p.locator('a[href="./index.html"]').tap()
 p.wait_for_selector('#MyPage',timeout=110000)
 wait=p.wait_for_timeout
 wait(1700)
 def hit(sel):
  p.locator(sel).first.tap(timeout=8000)
  wait(1000)
 def ready(sel):
  p.wait_for_selector(sel,timeout=50000)
  p.wait_for_function("()=>!document.querySelector('#tapBlock')?.offsetWidth && !document.querySelector('#ready')?.offsetWidth",timeout=24000)
  wait(600)
 def shot(label):
  print(label,p.evaluate("()=>[location.hash,document.body.innerText.slice(0,42),[...document.images].filter(e=>e.offsetWidth&&e.src&&!e.naturalWidth).length]"))
  p.screenshot(path='/tmp/menu95-'+label+'.png')
 def back():
  hit('#globalBackBtn');ready('#MyPage')
 if p.locator('#gameStartBtn').count():hit('#gameStartBtn')
 ready('#MyPage')
 def state():
  return p.evaluate("""()=>{let s=iosGame.state();return {
   tickets:s.userItemList.find(x=>x.itemId==='SCENEZERO_PLAY_TICKET')?.quantity||0,
   claimed:(s.userTotalChallengeList||[]).filter(x=>x.receivedAt).map(x=>x.challengeId).sort(),
   stock:Object.fromEntries(s.userItemList.map(x=>[x.itemId,x.quantity])),riche:s.gameUser.riche}}""")
 def show(label,s):print(label,s['tickets'],len(s['claimed']),s['riche'])
 def reload_home():
  p.evaluate('iosGame.flush()')
  assert store.get('auto')
  p.goto('about:blank')
  p.goto(sys.argv[1]+'/magica/index.html?home=5#/MyPage',wait_until='domcontentloaded')
  p.wait_for_selector('#MyPage',timeout=105000)
  ready('#MyPage')
 single=sys.argv[4]=='single'
 before=state();show('before',before)
 hit('#present');ready('#PresentList')
 assert p.locator('#presentCnt').inner_text()=='1'
 if single:hit('#presentInner .present .btn')
 else:
  p.evaluate("""()=>{const b=$('#PresentList .receiveBtn');b.trigger('touchend');b.trigger('touchend')}""")
 p.wait_for_selector('#successPopup',timeout=22000)
 hit('#successPopup .cancelBtn')
 ready('.presentNoItem')
 assert state()['tickets']==before['tickets']+300
 p.evaluate("$('#PresentList .receiveBtn').trigger('touchend')")
 wait(1300)
 assert not p.locator('#popupArea .popupContent').count()
 show('gift',state())
 back()
 hit('[data-href="#/MissionTop"]');ready('#MissionList');hit('[data-wrap="mission2"]')
 eligible=int(p.locator('#totalBatch').inner_text().strip())
 assert eligible==41
 if single:hit('#mission2 .missionBtn.clear')
 else:hit('#allReserve')
 p.wait_for_selector('#popupArea .cancelBtn',timeout=22000)
 hit('#popupArea .cancelBtn')
 wait(1950)
 after=state();show('mission',after)
 assert len(after['claimed'])-len(before['claimed'])==(1 if single else eligible)
 assert after['stock']!=before['stock']
 if not single:
  p.evaluate("$('#allReserve').trigger('touchend')");wait(1100)
  assert state()==after
 reload_home()
 reloaded=state();show('reloaded',reloaded)
 assert after==reloaded,[(k,after[k],reloaded[k]) for k in after if after[k]!=reloaded[k]][:1].__str__()[:160]
 hit('#present');ready('.presentNoItem')
 assert p.locator('#presentCnt').inner_text()=='0'
 back();hit('[data-href="#/MissionTop"]');ready('#MissionList');hit('[data-wrap="mission2"]')
 print('remaining',p.locator('#totalBatch').text_content())
 assert p.locator('#mission2 .missionBtn.clear').count()==(40 if single else 0)
 assert not errors,errors
 print('PASS',sys.argv[4])
