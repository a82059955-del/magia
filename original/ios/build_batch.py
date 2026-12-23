"""Reapply the pinned Android support pipeline and extend Build 39 without changing its host."""
from build_android_pages import WEB,ROOT,SOURCE,once
from pathlib import Path
import sys,subprocess,zipfile,tempfile,shutil,plistlib,hashlib,re
BASE='c5972770d7189c4f69a90016e66a684ac735c5cc7bf439b762d92e37e6d5f902'
def verify(p,want):
 with p.open('rb') as f:
  if hashlib.file_digest(f,'sha256').hexdigest()!=want:raise ValueError(p)
def android(a,z,tmp):
 prefix='patch/src/main/java/io/kamihama/magianative/CNOffline'
 files=a.read(prefix+'Files.java').decode()
 body=files.split('if("js/formation/DeckFormation.js".equals(path)){',1)[1].split('if("js/view/quest/QuestResultView.js".equals(path)){',1)[0]
 code="""import java.io.*;
import java.nio.file.*;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.regex.*;
class Batch {
 static byte[] read(InputStream f)throws Exception{return f.readAllBytes();}
 static byte[] bytes(String s)throws Exception{return s.getBytes("UTF-8");}
 static byte[] apply(String path,InputStream in)throws Exception{
   if("js/formation/DeckFormation.js".equals(path)){
 """+body+"""
   return read(in);
 }
 public static void main(String[] args)throws Exception{
   for(String p:args){
     byte[] raw=Files.readAllBytes(Path.of(p));
     String s=new String(raw,StandardCharsets.UTF_8);
     if(p.equals("js/quest/SupportSelect.js")){
       if(!CNOfflineTemplateCompat.supportSelectScript(s).equals(Files.readString(Path.of("before"))))throw new IOException("support drift");
     }
     if(p.equals("js/formation/DeckFormationUtil.js")){
       byte[] five=CNOfflineSoloPartyView.apply(raw);
       if(java.util.Arrays.equals(raw,five))throw new IOException("unrecognized formation util");
       Files.write(Path.of(p),five);continue;
     }
     if(p.equals("js/_common/backboneCommon.js"))s=CNOfflineTemplateCompat.apNotificationScript(s);
     if(p.equals("js/event/EventWitch/Model.js"))s=CNOfflineTemplateCompat.witchMapScript(s);
     Files.write(Path.of(p),apply(p,new ByteArrayInputStream(bytes(s))));
   }
 }
}
"""
 code+='class CNOfflineEffectiveView {'+Path(__file__).with_name('AndroidPages.java').read_text().split('class CNOfflineEffectiveView {')[1]
 for name in ['TemplateCompat','SoloPartyView']:
  src=a.read(prefix+name+'.java').decode()
  code+='\n'+re.sub(r'(?m)^(package |import ).*$','',src).replace('public final class','final class')
 (tmp/'Batch.java').write_text(code)
 paths=['js/formation/DeckFormation.js','js/formation/DeckFormationUtil.js','js/quest/SupportSelect.js','js/_common/backboneCommon.js','js/event/EventWitch/Model.js']
 for p in paths:
  dest=tmp/p;dest.parent.mkdir(parents=True,exist_ok=True)
  raw=z.read(WEB+p)
  if p.endswith('SupportSelect.js'):
   (tmp/'before').write_bytes(raw)
   raw=a.read('offline/quest-support-frontend/'+p)
  dest.write_bytes(raw)
 subprocess.run(['java','-Xmx512m','Batch.java',*paths],cwd=tmp,check=True)
 patch={WEB+p:(tmp/p).read_bytes() for p in paths if (tmp/p).read_bytes()!=z.read(WEB+p)}
 for n in paths[:3]:
  assert b'cnFive' in patch[WEB+n],n
 for i in (10001,10002,10003):
  raw=a.read('offline/save-editor/assets/pieces/%s.png'%i)
  assert raw.startswith(b'\x89PNG\r\n\x1a\n')
  patch[WEB+'resource/image_web/memoria/memoria_%s_s.png'%i]=raw
 return patch
def web(patch,z):
 def apply(path,changes):
  s=z.read(WEB+path).decode()
  for old,new in changes:s=once(s,old,new)
  patch[WEB+path]=s.encode()
 # Only the caller that started a clip may release it on view teardown.
 apply('talk/voice.js',[
  (' function stop(){',""" let owner=''
 function stop(scope){
  if(typeof scope==='string'&&scope!==owner)return
  owner=''"""),
  ('async function play(keys){\n  stop()',"""async function play(keys,scope=''){
  stop()
  owner=scope""")])
 apply('talk/talk.js',[
  ('window.mgVoice?.stop()',"""window.mgVoice?.stop('talk')"""),
  ('window.mgVoice?.play(k)',"""window.mgVoice?.play(k,'talk')"""),
  ('const m=ref.Motions.Tap,f=ref.Expressions',"""const m=ref.Motions?.Tap||[],f=ref.Expressions||[]"""),
  ('if(m.length)actor.motion(\'Tap\',pose>=0?pose:Math.max(index,0)%m.length,3)',"""if(pose>=0)actor.motion('Tap',pose,3)"""),
  ('if(f.length)actor.expression(face>=0?face:(index+1)%f.length)',"""if(face>=0)actor.expression(face)""")])
 # Android CNOfflineEntry stores flags per slot; this client has a single progress slot.
 apply('engine.js',[
  ('async function setupGame(P,S,catalog){',"""async function setupGame(P,S,catalog){
 const supportMode=()=>document.cookie?.match(/(?:^|; *)mgSupport_progress=(solo|own|normal)(?:;|$)/)?.[1]||'normal'
 const support=supportMode()
 if(support!=='normal')catalog={...catalog,ownQuestSupport:support==='own',soloQuestSupport:support==='solo'}"""),
  (' window.iosGame={\n   checkPreparation,',""" window.iosGame={
   support,
   async setSupport(mode){
     if(!['normal','own','solo'].includes(mode)||blocked)throw Error('无法更改支援设置')
     if(mode===support)return
     await flush()
     if(blocked||store.load('progress').profile.battleSession)throw Error('请先结束当前出击或取消出击准备')
     document.cookie='mgSupport_progress='+mode+'; Path=/magica/; Max-Age=31536000; SameSite=Strict'
     if(supportMode()!==mode)throw Error('支援设置未保存')
     location.replace('/magica/index.html?mode='+Date.now()+'#/MyPage')
   },
   checkPreparation,""")])
 apply('entry.js',[
  ("restore.disabled=!date\n    function run", """restore.disabled=!date
    const modes=document.createElement('div')
    modes.innerHTML='<p>关卡支援 · 更改后返回主页。仅对允许该模式的关卡生效。</p>'
    body.append(modes)
    for(const [id,name] of [['normal','默认支援'],['own','加入我的支援'],['solo','优先无支援']]){
      const option=document.createElement('button')
      option.textContent=name
      option.disabled=id===iosGame.support
      option.setAttribute('aria-pressed',String(option.disabled))
      if(option.disabled)option.className='primary'
      option.onclick=run(option,()=>iosGame.setSupport(id))
      modes.append(option)
    }
    function run"""),
  ("save.disabled=restore.disabled=true","""for(const button of body.querySelectorAll('button'))button.disabled=true"""),
  ("new MutationObserver(()=>{if(!host.isConnected){engine.stop();mgTalk.stop()}})", """new MutationObserver(()=>{
         if(host&&!host.isConnected){
           ++seq;pending=null;observer?.disconnect()
           host=null;wanted='';engine.stop();mgTalk.stop()
           removePartner()
         }
       })"""),
  ("const cid=id.slice(0,4),sub=pairs.get(id)||window.iosGame?.companion?.(cid)\n   return sub&&sub!==id&&available(cid).includes(sub)?sub:''",
   """const cid=id.slice(0,4),sub=String(pairs.get(id)||window.iosGame?.companion?.(cid)||'')
   return /^\\d{6}$/.test(sub)&&sub!==id&&available(sub.slice(0,4)).includes(sub)?sub:''"""),
  ('if(info.subId){\n    pairs.set(incoming,String(info.subId))',"""if(/^\\d{6}$/.test(info.subId)&&String(info.subId)!==incoming){
    pairs.set(incoming,String(info.subId))"""),
  ("offset=Number(info.subX)||-60\n   }","""offset=Number(info.subX)||-60
   }else if(!pairs.has(incoming))offset=-60"""),
  ("if(host===target&&active===id&&wanted===sub&&(target.dataset.render==='live'||target.dataset.pending==='yes'))return",
   """if(host===target&&active===id&&wanted===sub&&(target.dataset.render==='live'||target.dataset.pending==='yes')){
     if(target.dataset.pending!=='yes')resize()
     return
   }"""),
  ("if(c.startsWith(\"game:481,\")&&route()===\"CharaCollection\"){","""if(c.startsWith("game:481,")&&['CharaCollection','CollectionTop','BackgroundSet'].includes(route())){"""),
  ("try{const {voice}=JSON.parse(c.slice(9));if(/^vo_[a-zA-Z0-9_-]+$/.test(voice))","""try{const d=JSON.parse(c.slice(9)),voice=d.voice||d.key;if(/^vo_[a-zA-Z0-9_-]+$/.test(voice))"""),
  ("if(auto&&mode==='line')timer=setTimeout(()=>advance(),Math.max(2200,950+q('p').textContent.length*115))","""const token=++autoGeneration
  if(auto&&mode==='line'){
   const next=()=>{if(token===autoGeneration&&!closed&&auto&&mode==='line')advance()}
   timer=setTimeout(()=>{
     if(!speaking)return next()
     timer=setTimeout(next,30000)
     speaking.then(next,next)
   },Math.max(2200,950+q('p').textContent.length*115))
  }"""),
  ("function halt(){clearTimeout(timer);auto=false;", """let autoGeneration=0,speaking=null
 function halt(){++autoGeneration;clearTimeout(timer);auto=false;"""),
  ("if(window.mg99.prefs().voice)window.mgVoice?.play(voice)","""speaking=null
  if(window.mg99.prefs().voice){
    const playback=window.mgVoice?.play(voice)
    if(playback?.then)speaking=playback
  }else window.mgVoice?.stop()"""),
  ("if(!groups[g])return failed('缺少分支')","""if(!Object.hasOwn(groups,g)||!Array.isArray(groups[g])||!groups[g].length)return failed('缺少分支')"""),
  ("if(!line)return finish(false)","""if(!line)return i===groups[g].length?finish(false):failed('剧情位置无效')
  if(!Array.isArray(line)&&!Array.isArray(line.options))return failed('剧情数据不可用')"""),
  ("const [,next,answer]=current().options[Number(b.dataset.n)]","""const option=current().options[Number(b.dataset.n)]
   if(!Array.isArray(option))return failed('剧情选项不可用')
   const [,next,answer]=option"""),
  ("function browse(cg=false){\n   close()", """const browseState=new Map()
 function browse(cg=false){
   close()
   const scope=cg?'CG':route()
   const prior=browseState.get(scope)||{text:'',mode:0,page:0,y:0}"""),
  ("let mode=0\n   const fav=prefs()", """input.value=prior.text
   let mode=prior.mode
   const fav=prefs()"""),
  ("if(!cg&&route()!=='StoryCollection')btn(head", """filter.textContent=['全部','已收藏','已解锁','未解锁'][mode]
   if(!cg&&route()!=='StoryCollection')btn(head"""),
  ("function draw(index){\n     const k=input.value", """function remember(){
     browseState.set(scope,{text:input.value,mode,page,y:body.scrollTop})
   }
   body.addEventListener('scroll',remember,{passive:true})
   function draw(index,y=0){
     const k=input.value"""),
  ("if(cg)return show(rows,page*12+j);close();","""remember();if(cg)return show(rows,page*12+j);close();"""),
  ("return notice('收藏保存失败')","""{fav.clear();for(const id of prefs())fav.add(id);return notice('收藏保存失败')}"""),
  ("draw(page)\n         })","""draw(page,body.scrollTop)
         })"""),
  ("     })\n   }\n   input.oninput=()=>draw(0);draw(0)", """     })
     body.scrollTop=y;remember()
   }
   input.oninput=()=>draw(0);draw(prior.page,prior.y)"""),
  ("if(!name||name.includes('..')||img.dataset.still===name)return", """if(!name||name.includes('..')||img.dataset.still===name)return
   img.onerror=()=>{if(info&&img.dataset.still===name)info.textContent='图片未安装或无法读取'}""")])
 # Restore the game track on leaving music appreciation. New game commands take precedence.
 apply('music/player.js',[
  ("document.body.append(host);controls(host,()=>{host.remove();redraw=()=>{}})", """let prior=queued,wasPaused=paused
  function close(){
   host.remove();redraw=()=>{}
   window.removeEventListener('hashchange',close)
   if(!preview)return
   if(!prior)return stop()
   play(prior)
   if(wasPaused)pause()
  }
  window.addEventListener('hashchange',close)
  document.body.append(host);controls(host,close)"""),
  ("button('停止',stop)", """button('停止',()=>{stop();preview=true})""")])

def build(base,source,out):
 verify(base,BASE);verify(source,SOURCE)
 if out in (base,source):raise ValueError('output collision')
 with zipfile.ZipFile(base) as z,zipfile.ZipFile(source) as a,tempfile.TemporaryDirectory() as d:
  tmp=Path(d)
  patch=android(a,z,tmp)
  web(patch,z)
  print(list(patch))
  meta=plistlib.loads(z.read(ROOT+'Info.plist'))
  meta.update(CFBundleVersion='40',CFBundleShortVersionString='0.9.12')
  patch[ROOT+'Info.plist']=plistlib.dumps(meta)
  patch[WEB+'launcher.html']=once(z.read(WEB+'launcher.html').decode(),'0.9.11 · 39 Lite','0.9.12 · 40 Lite').encode()
  stage=tmp/'stage'
  for n,data in patch.items():
   if n.endswith('.js'):
    r=subprocess.run(['node','--check'],input=data,capture_output=True)
    if r.returncode:raise ValueError((n,r.stderr[-460:]))
   dest=stage/n;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
  shutil.copyfile(base,out)
  subprocess.run(['zip','-q',str(out),'-@'],cwd=stage,input=('\n'.join(patch)+'\n').encode(),check=True)
  with zipfile.ZipFile(out) as a:
   assert a.testzip() is None and len(a.namelist())==len(set(z.namelist())|set(patch))
   assert all(a.read(n)==data for n,data in patch.items())
   assert all(a.getinfo(n).CRC==z.getinfo(n).CRC for n in z.namelist() if n not in patch)
   print('Verified',out.stat().st_size)
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:]))
