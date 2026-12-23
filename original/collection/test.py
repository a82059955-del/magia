"""WebKit smoke with native slots simulated and real ZIP byte ranges."""
import sys,base64
from playwright.sync_api import sync_playwright
store={}
def bridge(m):
 if 'slot' in m:
    assert m['slot']=='collection'
    if m['op']=='read':return store.get('collection','')
    store['collection']=m['value'];return True
 assert m['key']=='5'
 if m['op']=='status':return dict(ready=store.get('ready',False),bytes=0)
 if m['op']=='read':
    with open('bases/cn_base_05.zip','rb') as f:
        f.seek(m['offset']);return base64.b64encode(f.read(m['size'])).decode()
 raise ValueError(m)
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path)
 p=b.new_page(is_mobile=True,has_touch=True,viewport={'width':932,'height':430})
 p.on('pageerror',lambda e:print('ERROR',e,flush=True))
 p.on('console',lambda m:print(m.text[:200],flush=True) if m.type in ('warning','error') else None)
 p.expose_function('nativeCall',bridge)
 p.add_init_script('window.webkit={messageHandlers:{magiaSaves:{postMessage:nativeCall},magiaPacks:{postMessage:nativeCall}}}')
 p.goto(sys.argv[1]+'/magica/collection.html')
 def check(mode='live'):
    p.wait_for_function("['live','card'].includes(document.querySelector('#stage').dataset.mode)",timeout=16000)
    print(p.inner_text('#name'),p.input_value('#outfit'),p.inner_text('#notice'),flush=True)
    assert p.get_attribute('#stage','data-mode')==mode
 check()
 assert p.locator('#grid button').count()==230
 p.fill('#query','沙耶香');p.click('[data-id="2004"]');check()
 p.click('#talkBtn')
 assert p.locator('#lines button').count()>5
 p.locator('#scenes button').nth(2).click()
 import io,wave
 wav=io.BytesIO()
 with wave.open(wav,'wb') as f:
    f.setparams((1,2,16000,0,'NONE','NONE'));f.writeframes(bytes(16000))
 p.evaluate("()=>{const create=window.Audio; window.Audio=function(src){const a=new create(src);a.onplaying=()=>window.started=true;a.onerror=()=>console.error('media error',a.error.code);return a}}")
 p.locator('#files').set_input_files(dict(name='vo_char_2004_00_33.wav',mimeType='audio/wav',buffer=wav.getvalue()))
 assert '1 条' in p.inner_text('#hint')
 p.locator('#lines button').first.click()
 p.wait_for_function('window.started===true',timeout=5000)
 print('WAV playback OK')
 assert p.inner_text('#mgCaption')
 assert '11012' in p.evaluate('getComputedStyle(document.body).backgroundImage')
 p.click('#fav');p.click('#next');check('card')
 store['ready']=True
 p.click('#packs');p.wait_for_function("document.querySelector('#status').textContent==='已安装'");p.click('#close')
 check();assert p.input_value('#outfit')=='200401'
 p.click('#zoom');p.click('#stage',position={'x':140,'y':100})
 p.reload();check()
 assert '11012' in p.evaluate('getComputedStyle(document.body).backgroundImage')
 assert p.input_value('#outfit')=='200401' and p.inner_text('#fav')=='♥'
 p.select_option('#filter','star');assert p.locator('#grid button').count()==1
 p.select_option('#filter','other');assert p.locator('#grid button').count()==135
 p.locator('#grid button').first.click();check()
 print('OK')
