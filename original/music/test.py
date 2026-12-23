import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path)
 p=b.new_page(viewport={'width':932,'height':430},has_touch=True,is_mobile=True)
 p.on('pageerror',lambda e:print('ERROR',e,flush=True))
 p.on('console',lambda e:print(e.type,e.text[:160]) if e.type=='error' else None)
 p.add_init_script("""window.webkit={messageHandlers:{magiaPacks:{postMessage:async()=>({ready:false,active:false,bytes:0})},magiaSaves:{postMessage:async()=>''}}}""")
 p.goto(sys.argv[1]+'/magica/collection.html')
 p.click('#packs')
 def music(n):
    p.wait_for_function("mgMusic.inspect().peak>0.005",timeout=10000)
    d=p.evaluate('mgMusic.inspect()');print(d,flush=True)
    assert d['id']=='bgm00_system0'+str(n)
    assert abs(d['loopEnd']-[0,3968999/44100,3924900/44100][n])<.001
 p.get_by_text('かかわり',exact=True).tap();music(1)
 p.get_by_text('うつろい',exact=True).tap();music(2)
 p.evaluate("mgMusic.command('game:103')")
 p.wait_for_function("mgMusic.inspect().state==='suspended'")
 p.evaluate("mgMusic.command('game:102')")
 p.wait_for_function("mgMusic.inspect().state==='running'")
 p.evaluate("mgMusic.command('game:100,bgm03_story01')")
 assert not p.evaluate('mgMusic.inspect().id')
 p.evaluate("mgMusic.download(true)");music(1)
 p.click('#close');p.wait_for_function('!mgMusic.inspect().id')
 print('OK')
