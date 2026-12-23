import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':932,'height':430},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('**/fixture.html',lambda r:r.fulfill(content_type='text/html',body='<meta name="viewport" content="width=device-width"><body><script src="home/vendor/core.js"></script><script src="home/vendor/pixi.js"></script><script src="home/vendor/display.js"></script><script src="home/models.js"></script><script src="home/roster.js"></script><script src="talk/voice.js"></script><script src="entry.js"></script>'))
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
 show(262,'103401-1_iTr7I')
 step(2)
 p.wait_for_function('document.querySelector(".stage img")?.naturalWidth>0')
 step(56);live(2);p.wait_for_timeout(650);p.screenshot(path='/tmp/res89.png')
 step(4);step(-4);live(2);step(-58);live(0)
 p.tap('.exit')
 show(262,'101101-1');step(8);live(1);step(-1);live(0);step(1);live(1)
 p.tap('.exit');p.wait_for_timeout(500)
 assert not errors,errors
 print('Pass')
