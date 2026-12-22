from playwright.sync_api import sync_playwright
from pathlib import Path
import os,sys
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
 t=b.new_page(viewport={'width':844,'height':390},is_mobile=True,has_touch=True)
 errors=[];t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto(Path('index.html').resolve().as_uri());t.set_default_timeout(12000)
 t.evaluate('read(0,0)');t.wait_for_timeout(300);t.screenshot(path='/tmp/land.png')
 t.evaluate("read(36,999)");t.get_by_text('选择分支',exact=True).click();t.screenshot(path='/tmp/pick.png')
 t.locator('.option').nth(1).click();assert t.evaluate('state.last')==38
 t.evaluate('read(38,999)');t.get_by_text('下一组',exact=True).click();assert t.evaluate('state.last')==39
 assert '绝交' in t.locator('.words').inner_text()
 t.get_by_text('☆ 书签',exact=True).click();t.reload()
 t.evaluate('bookmarksOnly=true;go(2)');t.locator('.row').first.click();assert t.evaluate('state.last')==39
 t.set_viewport_size({'width':390,'height':844});t.evaluate('read(0,0)');t.screenshot(path='/tmp/por.png')
 if len(sys.argv)>1:
  t.evaluate('resources()')
  t.locator('input').set_input_files(str(Path(sys.argv[1]).resolve()))
  t.wait_for_function('archive!==null')
  t.get_by_text('保存到本机',exact=True).click()
  t.wait_for_function('!cacheBusy',timeout=120000)
  print(t.locator('#status').inner_text(),flush=True);assert t.evaluate('archive.cached')
  t.reload();t.wait_for_function('archive?.cached')
  t.evaluate("()=>{for(let i=0;i<S.length;i++){if(!S[i][11])continue;let j=lines(i).findIndex(a=>a[4]!=null&&!pictures[a[4]]);if(j>=0){read(i,j);return}}}")
  t.wait_for_function('document.querySelector("#scene").naturalWidth>0')
  print('image restored',t.locator('#scene').evaluate('el=>el.naturalWidth'))
 print(errors);assert not errors
 b.close()
