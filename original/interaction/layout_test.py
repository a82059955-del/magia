from playwright.sync_api import sync_playwright
import os,sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox'])
 for w,h in [(1280,590),(932,430),(667,375),(568,320),(1536,709)]:
  p=b.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True)
  p.set_default_timeout(3500)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  html='<meta name=viewport content="width=device-width"><style>*{position:absolute;touch-action:none}</style><body><div id="test"></div>'+''.join(f'<script src="{s}.js"></script>' for s in ['talk/lines','talk/cues','talk/voice','talk/talk'])
  p.route('**/fixture.html',lambda r:r.fulfill(content_type='text/html',body=html))
  p.add_init_script("""window.webkit={messageHandlers:{magiaVoice:{postMessage:async x=>x.op==='play'?'unknownFormat':'stopped'},magiaPacks:{postMessage:async x=>({ready:true})}}}""")
  p.goto(sys.argv[1]+'/magica/fixture.html')
  p.evaluate("""()=>{mgTalk.attach({actor:()=>null,host:()=>document.getElementById('test'),id:()=>'100200',layout:()=>{}});mgTalk.fromGame('vo_char_1002_00_37','touch')}""")
  p.evaluate('mgTalk.panel()')
  p.wait_for_function("document.querySelector('#mgPreferences').shadowRoot.querySelector('#hint').textContent.includes('②已安装')")
  assert 'vo_char_1002_00_37' in p.inner_text('#hint')
  assert p.locator('#lines button').count()==43
  assert p.evaluate("""()=>{const r=document.getElementById('mgPreferences').shadowRoot,s=r.querySelector('section').getBoundingClientRect();return ['#scale','#shift','#lines','#done','#down','#hint'].every(k=>{let e=r.querySelector(k),b=e.getBoundingClientRect();return b.width>30&&b.left>=s.left&&b.right<=s.right&&b.bottom<=s.bottom&&b.top>=s.top&&r.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest(k)===e})}""")
  if w==932:p.screenshot(path='/tmp/layout88.png')
  pos=p.locator('#lines').evaluate('x=>x.scrollTop')
  p.tap('#down')
  assert p.locator('#lines').evaluate('x=>x.scrollTop')>pos
  p.tap('#up')
  p.locator('#scale').tap(position={'x':20,'y':12})
  assert p.evaluate('mgTalk.pref.scale')!=100
  p.tap('#reset'); assert p.evaluate('mgTalk.pref.scale')==100
  p.tap('#done')
  assert not errors,errors
  print(w,h,'ok')
  p.close()
 b.close()
