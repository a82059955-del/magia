"""Exercise UI state transitions with a simulated iOS transfer service."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path)
 p=b.new_page(is_mobile=True,has_touch=True,viewport={'width':932,'height':430})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""window.states={5:{ready:true},12:{},13:{}}
 window.webkit={messageHandlers:{magiaSaves:{postMessage:async()=>''},magiaPacks:{postMessage:async({key,op})=>{
 let s=states[key]
 if(op==='status')return {ready:false,active:false,bytes:0,free:5000000000,...s}
 if(op==='download')Object.assign(s,{active:true,bytes:992581505,paused:false})
 if(op==='pause')Object.assign(s,{active:false,paused:true})
 if(op==='remove')states[key]={}
 if(op==='discardImport')s.partial=false
 if(op==='verify')return !!s.ready
 return true
 }}}}""")
 p.goto(sys.argv[1]+'/magica/collection.html#packs')
 def hit(text):p.locator('#actions').get_by_text(text,exact=True).tap()
 def tab(i):p.locator('#tab'+str(i)).tap()
 def check(sel,text):p.wait_for_function("([q,t])=>document.querySelector(q).textContent.includes(t)",arg=[sel,text],timeout=6000)
 tab(12);check("#filename","cn_voice_01.zip")
 check('#warning','不能播放')
 hit('下载');check('#status','50.0%')
 tab(13);check('#filename','cn_voice_02_done.zip')
 hit('查看当前下载');check('#filename','cn_voice_01.zip')
 hit('暂停');check('#status','已暂停')
 hit('继续下载');check('#status','50.0%')
 p.evaluate('Object.assign(states[12],{active:false,ready:true})')
 check('#status','已安装')
 hit('重新校验');check('#msg','校验通过')
 hit('移除');check('#msg','再次点移除')
 assert p.evaluate('states[12].ready')
 hit('移除');check('#status','未安装')
 assert p.evaluate('states[5].ready&&!states[12].ready')
 tab(13);check('#filename','1.80 GB')
 p.locator('#file').set_input_files(dict(name='bad.zip',mimeType='application/zip',buffer=b'bad'))
 check('#msg','文件大小不符')
 p.evaluate('states[13].partial=true')
 tab(5);tab(13);hit('清理未完成导入')
 assert not p.evaluate('states[13].partial')
 hit('下载');check('#status','下载中')
 p.tap('#close');p.tap('#packs');check('#status','下载中')
 hit('暂停');check('#status','已暂停')
 assert not errors,errors
 print('Verified selection, progress, resume, verification, removal, bad imports, and model isolation')
