import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path)
 p=b.new_page(viewport={'width':932,'height':430},has_touch=True,is_mobile=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('**/fixture.html',lambda r:r.fulfill(content_type='text/html',body='<meta name="viewport" content="width=device-width"><body><script src="home/roster.js"></script><script src="talk/voice.js"></script><script src="entry.js"></script>'))
 p.goto(sys.argv[1]+'/magica/fixture.html')
 p.set_default_timeout(6500)
 p.evaluate('window.results=[];window.nativeCallback=x=>results.push(x);gameCommand(\'game:221,{"category":"section_101101"}\')')
 p.wait_for_function('results.length===1')
 def show(cmd,id):
  p.evaluate('([c,id])=>gameCommand("game:"+c+","+JSON.stringify({storyId:id}))',[cmd,id])
  p.wait_for_function('document.querySelector("#magiaStory span")?.textContent.length>0')
 show(262,'101101-1')
 assert p.evaluate("mgVoice.inspect().current==='vo_full_101101-1-1'")
 assert '我最近' in p.inner_text('#magiaStory p')
 p.tap('.next');p.tap('.prev');p.tap('.log')
 assert p.evaluate("mgVoice.inspect().state==='idle'")
 assert '我最近' in p.inner_text('aside')
 p.tap('.log');p.tap('.auto');p.wait_for_function('document.querySelector("span").textContent.startsWith("2 /")');p.tap('.auto');p.tap('.exit')
 assert p.evaluate('results.at(-1).isSkipped')
 show(263,'505901-18')
 p.evaluate('for(let i=0;i<19;i++)document.querySelector(".next").click()')
 p.tap('[data-n="0"]')
 p.evaluate('for(let i=0;i<300&&document.querySelector(".next");i++)document.querySelector(".next").click()')
 print(p.evaluate('results'),errors)
 assert p.evaluate('results[2].alternativeIdList[0]===4')
 show(261,'103401-1')
 assert p.inner_text('span')=='1 / 148'
 p.evaluate('for(let i=0;i<148;i++)document.querySelector(".next").click()')
 assert p.evaluate('results.length===4&&!results[3].isSkipped')
 assert not errors
