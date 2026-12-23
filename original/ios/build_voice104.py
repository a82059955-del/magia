"""Build 42 from the verified Lite 41 package. No SDK or asset changes."""
from pathlib import Path
import hashlib,sys,tempfile,plistlib,shutil,zipfile,subprocess
from build_reading import once
ROOT='Payload/Magia.app/'
WEB=ROOT+'www/magica/'

def voice(s):
 s=once(s,"let nativePending=false,last=null","""let nativePending=false,last=null,cancelReply
 function volume(){
  const value=Number(document.cookie.match(/(?:^|;\\s*)mgSetting_vo=([0-9.]+)(?:;|$)/)?.[1]??0.5)
  return Number.isFinite(value)?Math.min(1,Math.max(0,value)):0.5
 }
 function silence(){
  try{Promise.resolve(bridge()?.postMessage({op:'stop'})).catch(()=>{})}catch{}
 }
 async function request(api,message){
  let timer
  const interrupted=new Promise(resolve=>{
   cancelReply=()=>resolve('stopped')
   if(typeof setTimeout==='function')timer=setTimeout(()=>resolve('timeout'),45000)
  })
  const cancel=cancelReply
  try{
   const reply=await Promise.race([interrupted,api.postMessage(message)])
   return typeof reply==='string'&&reply?reply:'failed'
  }catch{return 'failed'}
  finally{
   if(timer!==undefined)clearTimeout(timer)
   // A newer request may already own the cancellation hook.
   if(cancelReply===cancel)cancelReply=null
  }
 }""")
 s=once(s,"const labels={unavailable:", "const labels={disabled:'已关闭语音',unavailable:")
 s=once(s,"+(labels[last.state]||last.state)","+(labels[last.state]||last.state)+(last.volume===0?' · 语音音量为零':'')")
 s=once(s,"bridge()?.postMessage({op:'stop'}).catch(()=>{})","cancelReply?.();silence()")
 s=once(s,"async function play(keys,scope=''){","async function play(keys,scope='',report){")
 s=once(s,"   if(!Object.hasOwn(sources,id)){",r"""   const notify=()=>report?.(lastStatus())
   if(/(?:^|;\s*)mg99_voice=0(?:;|$)/.test(document.cookie)){
    state='disabled';last={id,state};notify();return
   }
   if(!Object.hasOwn(sources,id)){""")
 s=once(s,"last={id,state};continue","last={id,state};notify();continue")
 start=s.index("    state='loading';last=")
 end=s.index("    continue",start)
 return s[:start]+"""    const level=volume()
    state='loading';last={id,state,volume:level};nativePending=true
    const outcome=await request(api,{op:'play',cue:id,pack,volume:level})
    if(seq!==serial){
     report?.(id+' · 已中止')
     return
    }
    if(outcome==='timeout')silence()
    nativePending=false;state=outcome;last={id,state,volume:level}
    notify()
    if(outcome==='timeout')return
"""+s[end:]

def entry(s):
 s=once(s,'   container.replaceChildren()\n   for(const line of lines.filter(Array.isArray)){','''   container.replaceChildren()
   let selected,attempt=0
   for(const line of lines.filter(Array.isArray)){''')
 s=once(s,"       button.onclick=e=>{e.stopPropagation();window.mgVoice?.play(cues)}\n       p.append(button)",r"""       const status=document.createElement('small')
       status.style.cssText='display:block;overflow-wrap:anywhere;color:#ffe3b1;font:14px/1.4 system-ui'
       status.hidden=true
       button.onclick=e=>{
         e.stopPropagation()
         if(selected)selected.hidden=true
         selected=status;status.hidden=false
         const ticket=++attempt,results=[]
         status.textContent='正在读取 · '+cues.join(' / ')
         if(!window.mgVoice){status.textContent='语音接口不可用';return}
         window.mgVoice.play(cues,'log',result=>{
           if(ticket!==attempt||status.isConnected===false)return
           results.push(result)
           status.textContent=results.join('\n')
         })
       }
       p.append(button,status)""")
 s=once(s,"   view.configAllReGet()", "   if(v[0]==='voice'&&!v[1])window.mgVoice?.stop()\n   view.configAllReGet()")
 s=once(s,"   serial++\n   if(!scene)return","   serial++\n   window.mgVoice?.stop('archive')\n   if(!scene)return")
 return once(once(s,'window.mgVoice.play(voice);return true',"window.mgVoice.play(voice,'archive');return true"),
             'window.mgVoice.play(key);return true',"window.mgVoice.play(key,'archive');return true")

def build(base,out):
 if out==base:raise ValueError('input collision')
 with base.open('rb') as f:
  if hashlib.file_digest(f,'sha256').hexdigest()!='3fc6b4b52bc6d4b25848bc3a3f2b1ef32bcdfc381c3cb20099f415ab670eed43':raise ValueError('expected Build 41')
 with zipfile.ZipFile(base) as z,tempfile.TemporaryDirectory() as d:
  tmp=Path(d)
  meta=plistlib.loads(z.read(ROOT+'Info.plist'))
  meta.update(CFBundleVersion='42',CFBundleShortVersionString='0.9.14')
  patch={ROOT+'Info.plist':plistlib.dumps(meta)}
  for name,fn in [('talk/voice.js',voice),('entry.js',entry),('launcher.html',lambda s:once(s,'0.9.13 · 41 Lite','0.9.14 · 42 Lite'))]:
   patch[WEB+name]=fn(z.read(WEB+name).decode()).encode()
  stage=tmp/'stage'
  for n,data in patch.items():
   if n.endswith('.js'):
    r=subprocess.run(['node','--check'],input=data,capture_output=True)
    if r.returncode:raise ValueError((n,r.stderr[-460:]))
   dest=stage/n;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
  shutil.copyfile(base,out)
  subprocess.run(['zip','-q',str(out),'-@'],cwd=stage,input=('\n'.join(patch)+'\n').encode(),check=True)
  with zipfile.ZipFile(out) as a:
   assert a.testzip() is None and len(a.namelist())==len(z.namelist())
   assert all(a.read(n)==data for n,data in patch.items())
   assert all(a.getinfo(n).CRC==z.getinfo(n).CRC for n in z.namelist() if n not in patch)
   print('Verified',out.stat().st_size)
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:]))
