import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':932,'height':430},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('**/fixture.html',lambda r:r.fulfill(content_type='text/html',body='<meta name="viewport" content="width=device-width"><body><script src="home/vendor/core.js"></script><script src="home/vendor/pixi.js"></script><script src="home/vendor/display.js"></script><script src="home/models.js"></script><script src="home/roster.js"></script><script src="talk/voice.js"></script><script src="entry.js"></script>'))
 import base64,json,pathlib
 packs={'4':'../../../resources91/cn_base_04.zip','5':'../../../resources91/cn_base_05.zip','11':'../../../art89/cn_scenario_img.zip'}
 reads=set()
 def msg(a):
  key=a['key']
  if a['op']=='status':return {'ready':True,'size':pathlib.Path(packs[key]).stat().st_size}
  assert a['op']=='read' and a['size']<=1048576
  reads.add(key)
  with open(packs[key],'rb') as f:
   f.seek(a['offset']);return base64.b64encode(f.read(a['size'])).decode()
 p.expose_function('bridge91',msg)
 p.add_init_script("window.webkit={messageHandlers:{magiaPacks:{postMessage:bridge91}}}")
 p.goto(sys.argv[1]+'/magica/fixture.html#/MyPage')
 p.evaluate("""document.body.insertAdjacentHTML('beforeend','<div id="MyPage"><div class="live2dArea" style="height:360px;width:500px"></div></div>');window.mgTalk={pref:{scale:100,shift:0},attach(){},stop(){}};window.homeCharacter({id:101450})""")
 for mid in ['101450','200101','101450']:
  p.evaluate('id=>window.homeCharacter({id})',mid)
  p.wait_for_function('id=>document.querySelector(".live2dArea[data-render=live]")?.dataset.outfit===id',arg=mid,timeout=20000)
  print(mid,'OK')
 assert '5' in reads and not errors,errors
