from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').getenv('CHROME') or __import__('shutil').which('chromium'),args=['--no-sandbox'])
 t=b.new_page(viewport={'width':390,'height':844})
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.set_default_timeout(10000)
 t.goto(Path('index.html').resolve().as_uri())
 print(errors,t.locator('main').inner_text()[:180])
 def click(s):t.get_by_text(s,exact=True).first.click()
 click('开始阅读 ›');click('下一句');t.reload();click('继续阅读 ›');assert t.evaluate('state.read[0]')==1
 click('图鉴');t.locator('input').fill('晓美焰');t.locator('.card').first.click();click('♡ 收藏');click('选择替换位置');t.locator('#swap button').first.click()
 click('剧情');t.locator('input').fill('丘比');t.locator('.row').first.click()
 click('练习战');click('开始战斗')
 for j in range(20):
  if t.locator('.disc').count()==0:break
  if t.evaluate('b.mp===100'):click('释放 Magia')
  if not t.locator('.disc').count():break
  for i in range(3):t.locator('.disc').nth(i).click()
  click('攻击 3 / 3')
 print(t.locator('main').inner_text(),errors)
 assert not errors and t.get_by_text('再战').count()
 t.reload();assert t.evaluate('state.fav.length===1 && state.team.length===3')
 print(t.evaluate('[S.length,all.length,all.filter(c=>!c.atk||!c.hp||!c.name).length,document.body.scrollWidth]'))
