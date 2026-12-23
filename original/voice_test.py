import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path)
 p=b.new_page(viewport={'width':932,'height':430},has_touch=True,is_mobile=True)
 js=Path('original/ios/voice.js').read_text().replace('/*ORIGINAL_FILES*/{}','{"testOnly":"music/bgm00_system01.wav"}')
 p.route('**/fixture.html',lambda r:r.fulfill(content_type='text/html',body='<body><button onclick="mgVoice.play(\'testOnly\')">Test</button><script>'+js+'</script>'))
 p.goto(sys.argv[1]+'/magica/fixture.html')
 p.tap('button')
 p.wait_for_function('mgVoice.inspect().state==="playing"',timeout=10000)
 p.evaluate("mgVoice.stop()")
 assert p.evaluate("mgVoice.inspect().state==='idle'")
 p.evaluate("mgVoice.play('vo_missing')")
 assert p.evaluate("mgVoice.inspect().state==='unavailable'")
 print('Isolated audio output, stop and missing-file status OK')
 b.close()
