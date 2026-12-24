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
 show(262,'322022-4')
 p.wait_for_function('document.querySelector(".pics").textContent==="载入插图"')
 p.set_input_files('.zip',dict(name='bad.zip',mimeType='application/zip',buffer=b'bad'))
 p.wait_for_function('document.body.innerText.includes("文件大小不符")')
 with p.expect_file_chooser() as fc:p.tap('.pics')
 fc.value.set_files('../art89/cn_scenario_img.zip')
 def images():
  p.wait_for_function('document.querySelectorAll(".stage img").length===2&&[...document.querySelectorAll(".stage img")].every(x=>x.naturalWidth>0&&x.src.startsWith("blob:"))')
  print(p.evaluate('[...document.querySelectorAll(".stage img")].map(x=>[x.naturalWidth,x.naturalHeight])'))
 images()
 p.tap('.exit')
 show(262,'322022-4');images()
 assert not errors,errors
 print('ZIP test OK')
