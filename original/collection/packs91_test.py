"""Exercise UI state transitions with a simulated iOS transfer service."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=pw.webkit.executable_path)
 p=b.new_page(is_mobile=True,has_touch=True,viewport={'width':932,'height':430})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""window.states={5:{ready:true},4:{},11:{},12:{ready:true},13:{ready:true}}
 window.webkit={messageHandlers:{magiaSaves:{postMessage:async()=>''},magiaPacks:{postMessage:async({key,op})=>{
 let s=states[key];const [file,size]=({4:["cn_base_04.zip",790972163],5:["cn_base_05.zip",915609476],11:["cn_scenario_img.zip",517376952],12:["cn_voice_01.zip",1985163011],13:["cn_voice_02_done.zip",1801181697]})[key]
 if(op==='status')return {size,file,ready:false,active:false,bytes:0,free:5000000000,...s}
 if(op==='download')Object.assign(s,{active:true,bytes:200000000,paused:false})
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
 check('#bundle','3 / 5')
 check('#filename','cn_scenario_img.zip')
 p.tap('#bundle button:first-of-type');check('#bundle','确认下载')
 p.tap('#bundle button:first-of-type');check('#filename','cn_base_04.zip')
 assert p.evaluate('states[4].active&&!states[11].active')
 p.evaluate('Object.assign(states[4],{active:false,ready:true})')
 check('#filename','cn_scenario_img.zip')
 assert p.evaluate('states[11].active')
 p.evaluate('Object.assign(states[11],{active:false,ready:true})')
 check('#bundle','5 / 5')
 p.tap('#bundle button:last-of-type');check('#bundle','全部已装包校验通过')
 assert not errors,errors
 print('All five packs, default tab, batch and verify OK')
