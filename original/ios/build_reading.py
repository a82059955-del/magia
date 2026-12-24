"""Build 36 Lite by patching only the web layer and version in Build 35."""
from pathlib import Path
import sys,zipfile,plistlib,subprocess,shutil,tempfile
def once(s,old,new):
 if s.count(old)!=1:raise ValueError(old)
 return s.replace(old,new)
def engine(s):
 s=once(s,'const snapshot=()=>JSON.stringify({format:1,at:Date.now(),records:[...data]})','''let reading=saved?JSON.parse(saved).reading||null:null
 let lastReading=reading
 const snapshot=()=>JSON.stringify({format:1,at:Date.now(),records:[...data],reading})''')
 s=once(s,'if(last===head||blocked)return pending','if((last===head&&lastReading===reading)||blocked)return pending')
 s=once(s,'last=head','last=head;lastReading=reading')
 s=once(s,'flush,notice,state,','''flush,notice,state,
   reading:()=>reading,
   async saveReading(next){
     if(blocked)throw Error('正在恢复存档')
     const old=reading
     reading=next
     try{await flush()}catch(e){if(reading===next)reading=old;throw e}
   },''')
 return s
def entry(s):
 s=once(s,"if(window.mg97.command(c)||","if(window.mgReading.command(c)||window.mg97.command(c)||")
 s=once(s,'return {model,background,local,ready}', 'return {model,background,local,ready,blob}')
 s=once(s,'const {filedir,filename}=JSON.parse(c.slice(9))','const {filedir,filename}=JSON.parse(c.slice(9));if(window.mgBackground98.change({filedir,filename}))return')
 s=once(s,"if(route()==='StoryCollection'&&c==='game:27,saveDataCallback'){\n     setTimeout(()=>window.saveDataCallback?.({}),0);return true\n   }","")
 s=once(s,'<button class="hideUI">','<button class="bookmark">保存退出</button><button class="hideUI">')
 s=once(s,'#magiaStory header button{white-space:', '''#magiaStory header{left:max(2%,env(safe-area-inset-left));right:max(2%,env(safe-area-inset-right));gap:6px}
 #magiaStory header .title{min-width:0}
 @media(max-width:700px){#magiaStory header{flex-wrap:wrap;justify-content:center}#magiaStory header .title{display:none}}
 #magiaStory header button{white-space:''')
 s=once(s,'const path=[],answers=[]',"""const path=[],answers=[]
 const reader=window.mgReading,book=q('.bookmark')
 const saveable=reader.replay()&&info.canSave===true
 book.hidden=!saveable
 let writing=false""")
 s=once(s,'function finish(skip){','function finish(skip,saved=false){')
 s=once(s,'const result={isSkipped:skip}',"""const result={isSkipped:skip}
  if(saved)result.isSaved=true
  else if(info.resume98&&mode!=='error')window.iosGame.saveReading(null).catch(()=>window.iosGame.notice('未能清除剧情进度'))""")
 s=once(s,"for(const el of panel.querySelectorAll('nav,.auto,.log'))","book.hidden=true;for(const el of panel.querySelectorAll('nav,.auto,.log'))")
 s=once(s,"if(b===q('.exit'))return finish(true)", """if(writing)return
  if(b===book&&saveable&&['choose','line','log'].includes(mode)){
    writing=true;halt();book.textContent='保存中'
    const point=reader.bookmark(info,g,i,path,answers)
    window.iosGame.saveReading(point).then(()=>{
      reader.sync(point);finish(false,true)
    }).catch(()=>{writing=false;book.textContent='重试保存';q('.title').textContent='写入失败，进度仍保留在此页'})
    return
  }
  if(b===q('.exit'))return finish(true)""")
 s=once(s,"if(!skip&&answers.length)","if(!saved&&!skip&&answers.length)")
 old=next(x for x in s.splitlines() if 'overlay.textContent=[...path' in x)
 s=once(s,old,"   reader.log(overlay,[...path,[g,i]].map(([k,j])=>groups[k][j]),clean)")
 s=once(s,"if(!closed)draw()\n}", """if(!closed&&info.resume98){
   const r=info.resume98
   if(!reader.restore(groups,r))return failed('续看位置与本版剧情不符')
   g=r.g;i=r.i;path.push(...r.path);answers.push(...r.answers)
 }
 if(!closed)draw()
}""")
 # Keep client97 last for the isolated bridge test.
 i=s.rindex(';(()=>{')
 return s[:i]+Path(__file__).with_name('background98.js').read_text()+'\n'+Path(__file__).with_name('reading98.js').read_text()+'\n'+s[i:]
def story(s):
 s=once(s,'h.startStory(a[0],{canSave:!0})','h.startStory(a[0],{canSave:!0,queue98:q,voice98:c||""})')
 s=once(s,'q=a;var n=localStorage.getItem("storedVoiceTarget")','q=localStorage.getItem("storedStoryIds");var n=localStorage.getItem("storedVoiceTarget")')
 s=once(s,'l="1"===localStorage.getItem("continuousPlayFlag")','l=localStorage.getItem("continuousPlayFlag")===null?!!window.iosGame.reading()?.continuous:"1"===localStorage.getItem("continuousPlayFlag")')
 return s
def build(base,out):
 assert base!=out
 root='Payload/Magia.app/';web=root+'www/magica/'
 with zipfile.ZipFile(base) as z:
  meta=plistlib.loads(z.read(root+'Info.plist'))
  assert meta['CFBundleVersion']=='35'
  native=z.read(root+'Magia')
  for k in [b'magiaVoice',b'magiaPacks',b'magiaSaves',b'cn_scenario_img.zip',b'launcher.html']:assert k in native
  meta.update(CFBundleVersion='36',CFBundleShortVersionString='0.9.8')
  patch={root+'Info.plist':plistlib.dumps(meta)}
  for n,fn in [('entry.js',entry),('engine.js',engine),('js/collection/StoryCollection.js',story),('launcher.html',lambda s:once(s,'0.9.7 · 35 Lite','0.9.8 · 36 Lite'))]:
   raw=fn(z.read(web+n).decode()).encode()
   if n.endswith('.js'):
    check=subprocess.run(['node','--check'],input=raw,capture_output=True)
    if check.returncode:raise ValueError((n,check.stderr[-650:]))
   patch[web+n]=raw
  shutil.copyfile(base,out)
  with tempfile.TemporaryDirectory() as tmp:
   for n,data in patch.items():
    p=Path(tmp)/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
   subprocess.run(['zip','-q',str(out),'-@'],cwd=tmp,input=('\n'.join(patch)+'\n').encode(),check=True)
  with zipfile.ZipFile(out) as a:
   assert a.testzip() is None and a.read(root+'Magia')==native
   assert all(a.read(k)==v for k,v in patch.items())
   assert all(a.getinfo(n).CRC==z.getinfo(n).CRC for n in z.namelist() if n not in patch)
  print(out.stat().st_size)
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:]))
