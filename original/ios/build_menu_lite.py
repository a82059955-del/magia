"""Build 33: python build_menu_lite.py input.ipa cn_magica_resource.zip android.apk output.ipa"""
import zipfile,sys,subprocess,plistlib,re,shutil,tempfile
from pathlib import Path
root=Path(__file__).resolve().parent
base,webzip,apk,out=[Path(x).resolve() for x in sys.argv[1:]]
assert out not in [base,webzip,apk]
prefix='Payload/Magia.app/'
web=prefix+'www/magica/'
def patch(src,old,new):
 assert src.count(old)==1,old
 return src.replace(old,new)
with zipfile.ZipFile(base) as z:
 info=plistlib.loads(z.read(prefix+'Info.plist'))
 assert info['CFBundleVersion']=='32'
 info.update(CFBundleVersion='33',CFBundleShortVersionString='0.9.5')
 def read(n):return z.read(web+n).decode()
 entry=patch(read('entry.js'),'function gameCommand(c){',(root/'home_menu.js').read_text()+'\nfunction gameCommand(c){')
 entry=patch(entry,"  if(typeof c!=='string')return","  if(typeof c!=='string')return\n  if(window.homeMenuCommand(c))return")
 entry=patch(entry,"if(img.getAttribute('src')!==url)img.src=url","""if(img.getAttribute('src')!==url){
       img.onerror=null
       if(/\\/card_\\d+_l\\.png$/.test(url))img.onerror=()=>{img.onerror=null
        if(img.closest('#followImageWrap'))Object.assign(img.style,{left:'-41px',top:'8px',width:'512px',height:'512px'})
        img.src=url.replace('_l.png','_m.png')}
       img.src=url
      }""")
 engine=patch(read('engine.js'),' panel.append(menu,choices)',' window.styleHomeTools(panel,menu,choices,close)\n panel.append(menu,choices)')
 music=patch(read('music/player.js'),'window.mgMusic={mount,','window.mgMusic={setVolume,mount,')
 for js in [entry,engine,music]:subprocess.run(['node','--check'],input=js.encode(),check=True)
 launch=patch(read('launcher.html'),'0.9.4 · 32 Lite','0.9.5 · 33 Lite')
 launch=patch(launch,'</style>','''main{max-width:100%;padding: max(12px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}body{min-height:100dvh}a{margin:4px}@media(max-height:360px){h1{font-size:32px;margin:7px}p{margin:7px}}
</style>''')
 update={prefix+'Info.plist':plistlib.dumps(info),web+'entry.js':entry.encode(),web+'engine.js':engine.encode(),web+'music/player.js':music.encode(),web+'launcher.html':launch.encode()}
 rules=r'image_web/(common/|item/(main|reward)/|page/(mypage|user|present|mission|config|profile|global|formation|shop|patrol|etc|help|top|login|itemList|follow|eventRecord|background|menu|title|quest/scene0/top|quest/main|announcement)/|page/(collection|arena|memoria|gacha|chara|item)/[^/]+\.png$)'
 for path,pre in [(webzip,'magica/resource/'),(apk,'assets/magia/offline/recovered-resources/files/magica/resource/')]:
  with zipfile.ZipFile(path) as pool:
   for item in pool.infolist():
    if not item.filename.startswith(pre):continue
    name=item.filename[len(pre):]
    if not re.fullmatch(r'[a-zA-Z0-9_/.-]+\.(png|jpg|webp)',name) or '..' in name or not re.match(rules,name):continue
    dest=web+'resource/'+name
    if dest not in z.NameToInfo and dest not in update:update[dest]=pool.read(item)
 with zipfile.ZipFile(webzip) as pool:
  update[web+'resource/image_web/_json/help.json']=pool.read('magica/resource/image_web/_json/help.json')
 for key in ['page/mypage/otherpop_config.png','common/popup/popup_close.png','item/main/scenezero_play_ticket.png']:
  assert web+'resource/image_web/'+key in update
 shutil.copyfile(base,out)
 with tempfile.TemporaryDirectory() as tmp:
  for name,data in update.items():
   f=Path(tmp)/name;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(data)
  subprocess.run(['zip','-q',str(out),'-@'],input=('\n'.join(update)+'\n').encode(),cwd=tmp,check=True)
 with zipfile.ZipFile(out) as d:
  assert not d.testzip() and d.read(prefix+'Magia')==z.read(prefix+'Magia')
  assert d.getinfo(prefix+'Magia').external_attr>>16&0o111
  assert all(d.read(n)==v for n,v in update.items())
  assert all(i.CRC==d.getinfo(i.filename).CRC for i in z.infolist() if i.filename not in update)
 print(out,out.stat().st_size,len(update)-5)
