import json,zipfile
from pathlib import Path
def include(dest,scenario,bg,web):
 def install(rel,data):
  f=dest/rel
  f.parent.mkdir(parents=True,exist_ok=True)
  f.write_bytes(data)
 prefix="resource/image_native/bg/"
 with zipfile.ZipFile(scenario) as z:
  script=json.loads(z.read('madomagi/resource/scenario/json/adv/scenario_1/103401-1_iTr7I.json'))['story']['group_1']
 with zipfile.ZipFile(web) as z:
  for k in z.namelist():
   if k.startswith(('magica/resource/image_web/common/tapEffect/','magica/resource/image_web/page/quest/puellaHistoria/top/')) and not k.endswith('/'):
    install(k[7:],z.read(k))
 with zipfile.ZipFile(bg) as z:
  for name in ['web/web_black.jpg','web/web_0002.jpg']+['story/'+n for n in sorted({r['bg'] for r in script if r.get('bg','').endswith('.jpg')})]:
   install(prefix+name,z.read('madomagi/'+prefix+name))
 lines=[];names={};pic=''
 for r in script:
  if 'bg' in r:pic=r['bg']
  for key in ['Narration','Left','Right','Center']:
   if 'name'+key in r:names[key]=r['name'+key]
   t=r.get('narration' if key=='Narration' else 'text'+key)
   if t and t!='none':lines.append([names.get(key,''),t,pic])
 install('intro.js',('window.magiaIntro='+json.dumps(lines,ensure_ascii=False)).encode())
 print('Prologue:',len(lines))
 f=dest/'js/quest/puellaHistoria/Top.js'
 s=f.read_text()
 old='localStorage.setItem("watchPuellaHistoriaPrologue","true");c();setTimeout(function(){b.removeClass(b.ready.target,"fadeout")},500)'
 new='localStorage.setItem("watchPuellaHistoriaPrologue","true");window.rememberIntro?.();location.hash="#/MyPage";'
 assert old in s or new in s
 f.write_text(s.replace(old,new))
