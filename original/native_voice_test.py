from playwright.sync_api import sync_playwright
import sys,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=['--no-sandbox'])
 p=b.new_page(viewport={'width':932,'height':430},is_mobile=True,has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 files=['talk/lines','talk/cues','talk/voice','talk/talk','home/roster','entry']
 html='<meta name=viewport content="width=device-width"><body><div id="test"></div>'+''.join(f'<script src="{s}.js"></script>' for s in files)
 p.route('**/fixture.html',lambda r:r.fulfill(content_type='text/html',body=html))
 p.add_init_script("""window.saved=[];window.resolves=[];window.webkit={messageHandlers:{magiaVoice:{postMessage(x){
 saved.push(x);if(x.op==='stop')return Promise.resolve('stopped')
 return new Promise(resolve=>resolves.push(resolve))
 }},magiaPacks:{postMessage:async x=>({ready:x.key==='12'})}}}""")
 p.goto(sys.argv[1]+'/magica/fixture.html')
 p.evaluate("""()=>{window.nativeCallback=()=>{};window.iosGame={notice(){}}
 mgTalk.attach({actor:()=>null,host:()=>document.getElementById('test'),id:()=>'200100',layout:()=>{}})
 mgTalk.fromGame('vo_char_2001_00_01','touch')
 mgTalk.fromGame('vo_char_2001_00_02','touch')}""")
 print(p.evaluate('saved'))
 assert p.evaluate("saved.map(x=>x.op).join(',')==='play,stop,play'")
 p.evaluate("resolves[0]('ended');resolves[1]('protectedAudio')")
 assert p.evaluate("mgVoice.inspect().state==='protectedAudio'&&mgVoice.inspect().current.endsWith('_02')")
 p.evaluate("mgTalk.panel()")
 p.wait_for_function("document.querySelector('#mgPreferences').shadowRoot.querySelector('#hint').textContent.includes('①已安装')")
 hint=p.locator('#mgPreferences #hint').inner_text()
 print(hint)
 assert '受保护' in hint and '②未安装' in hint
 p.locator('#mgPreferences #done').click()
 p.evaluate("""gameCommand('game:262,{"storyId":"101101-1"}')""")
 p.wait_for_function("saved.at(-1).cue==='vo_full_101101-1-1'")
 p.tap('#magiaStory .next')
 p.wait_for_function("saved.at(-1).cue==='vo_full_101101-1-2'")
 p.tap('#magiaStory .exit')
 assert p.evaluate("saved.at(-1).op==='stop'&&mgVoice.inspect().state==='idle'")
 print('Touch, cancel, delayed reply, status, story and exit OK',errors)
 assert not errors
 b.close()
