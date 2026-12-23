import os
from playwright.sync_api import sync_playwright
from pathlib import Path
src=Path("build/Payload/Magia.app/www/magica/engine.js").read_text().split('function addRoutes(){')[1].rsplit('})();',1)[0]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=['--no-sandbox'])
 for w,h in [(1536,709),(932,430),(667,375),(568,320),(1280,590)]:
  p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
  p.set_content('<meta name=viewport content="width=device-width"><style>*{position:absolute;touch-action:none}</style><div id="MyPage"><div class="live2dArea" data-outfit="101450"></div></div>')
  p.evaluate("()=>{window.n=0;window.openTalk=()=>window.n++;window.iosGame={flush:()=>new Promise(()=>{})};function addRoutes(){"+src+"\naddRoutes()}")
  menu=p.get_by_text('离线菜单',exact=True)
  menu.tap()
  rows=p.locator('#ios-probe-menu div button:visible').evaluate_all('bs=>bs.map(b=>[b.textContent,b.getBoundingClientRect().bottom,b.clientHeight,b.scrollHeight,b.getBoundingClientRect().top])')
  print(w,h,len(rows),rows[:2],rows[-1])
  assert len(rows)==13 and all(r[1]<h and r[2]>=r[3] for r in rows)
  assert rows[0][0]=='互动设置' and rows[1][0]=='资源管理' and rows[0][4]==rows[1][4]
  p.get_by_text('互动设置',exact=True).tap();assert p.evaluate('n')==1
  p.evaluate('document.getElementById("MyPage").remove()')
  menu.tap()
  assert not p.get_by_text('互动设置',exact=True).is_visible() and p.get_by_text('资源管理',exact=True).is_visible()
  p.close()
 b.close()
