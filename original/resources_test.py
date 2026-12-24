import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':932,'height':430},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('**/fixture.html',lambda r:r.fulfill(content_type='text/html',body='<meta name="viewport" content="width=device-width"><body><script src="home/vendor/core.js"></script><script src="home/vendor/pixi.js"></script><script src="home/vendor/display.js"></script><script src="home/models.js"></script><script src="home/roster.js"></script><script src="talk/voice.js"></script><script src="entry.js"></script>'))
 import base64,json,pathlib
 packs={'4':'../resources91/cn_base_04.zip','5':'../resources91/cn_base_05.zip','11':'../art89/cn_scenario_img.zip'}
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
 p.goto(sys.argv[1]+'/magica/fixture.html')
 p.set_default_timeout(18000)
 p.evaluate('window.results=[];window.nativeCallback=x=>results.push(x);gameCommand(\'game:221,{"category":"section_101101"}\')')
 p.wait_for_function('results.length===1')
 def show(cmd,id):
  p.evaluate('([c,id])=>gameCommand("game:"+c+","+JSON.stringify({storyId:id}))',[cmd,id])
  p.wait_for_function('document.querySelector("#magiaStory span")?.textContent.length>0')
 p.on('console',lambda m:print(m.text[:220]) if m.type in ['warning','error'] else None)
 p.on('pageerror',lambda m:print(m))
 def step(n):
  p.evaluate('n=>{for(let i=0;i<Math.abs(n);i++)document.querySelector(n<0?".prev":".next").click()}',n)
 def live(n):
  p.wait_for_function('document.querySelector(".stage").dataset.live==="'+str(n)+'"')
 show(262,'322022-4')
 p.wait_for_function('document.querySelectorAll(".stage img").length===2&&[...document.querySelectorAll(".stage img")].every(x=>x.naturalWidth>0)')
 p.tap('.exit')
 root=pathlib.Path('ios/build/Payload/Magia.app/www/magica')
 ex=json.loads((root/'collection/ranges.json').read_text())
 def example():
  for f in sorted((root/'adv').glob('[0-9]*json')):
   for k,g in json.loads(f.read_text()).items():
    for i,l in enumerate(g.get('group_1',[])[:8]):
     if not isinstance(l,list) or len(l)<7 or not l[2].startswith('#') or len(l[6][0])!=1:continue
     mid=str(l[6][0][0][1])
     if mid in ex and not (root/'home'/(mid[:4]+'00')).exists() and all(isinstance(x,list) for x in g['group_1'][:i]):return k,i,mid
 k,i,mid=example();print(k,i,mid)
 show(262,k);step(i)
 p.wait_for_function('document.getElementById("magiaStory").style.backgroundImage.includes("blob:")')
 live(1)
 p.wait_for_timeout(900);p.screenshot(path='/tmp/example91.png')
 p.tap('.hideUI');assert not p.is_visible('footer');p.tap('#magiaStory');assert p.is_visible('footer')
 p.tap('.exit')
 print(reads,errors)
 assert len(reads)==3 and not errors
 print('real packs passed')
