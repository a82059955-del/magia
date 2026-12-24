"""Incremental Build 37 Lite from Build 36, unchanged native voice host and Android supplement."""
from pathlib import Path
import sys,zipfile,plistlib,subprocess,shutil,tempfile
def once(s,old,new):
 if s.count(old)!=1:raise ValueError(old)
 return s.replace(old,new)
def news(z,web,source,patch):
 # Android CNOfflineAnnouncementHistory priority: installed translations,
 # reviewed text, then the dated archive. Preserve the source archive.
 import json,re
 base=web+'json/announcements/'
 rows={r['id']:r for r in json.loads(z.read(base+'history.json'))['rows']}
 with zipfile.ZipFile(source) as a:
  for name in ['restored','localized']:
   for r in json.loads(a.read('offline/data/announcements-'+name+'.json')):
    old=rows.setdefault(r['id'],r)
    old.update(subject=r['subject'],text=r['text'])
 for r in json.loads(z.read(base+'announcements.json')):
  if r.get('text'):rows[r['id']]=r
 def put(name,obj):patch[base+name+'.json']=json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()
 chunks={};summary=[];light=[]
 for r in sorted(rows.values(),key=lambda r:r['startAt']):
  if not r.get('text'):continue
  chunk=len(summary)//48
  body=r.pop('text')
  if re.search(r'<(?:script|iframe|object|embed)\b|\son\w+\s*=|javascript:',body,re.I):raise ValueError(r['id'])
  chunks.setdefault(chunk,{})[r['id']]=body
  r.update(sortKey=int(re.sub(r'\D','',r['startAt'])),chunk99=chunk)
  summary.append(r)
  light.append({k:r[k] for k in ['id','displayOs','startAt','endAt']})
 for num,obj in chunks.items():put('body99_'+str(num),obj)
 put('announcements',summary);put('light_top50',light)
 print('announcement rows',len(summary),'chunks',len(chunks))
def news_view(s):
 marker='h.getElementsByClassName("newsTextField")[0].innerHTML=c+a.text'
 s=s.replace('innerHTML=\nc+a.text','innerHTML=c+a.text')
 assert s.count(marker)==4
 s=s.replace(marker,'window.mg99.news(h.getElementsByClassName("newsTextField")[0],c,a,b,p)')
 s=once(s,'this.template({model:this.newestList,','this.template({model:window.mg99.visible(this.newestList,this.currentTime,d),')
 i=s.index('andMore:function(a){');j=s.index('},passPortAnnounce:',i)
 return s[:i]+'''andMore:function(a){
 a.preventDefault()
 if(!b.isScrolled()){
   window.mg99.more(a.currentTarget,this.newestList,this.currentTime,this.platForm,this.readDay)
   b.scrollRefresh()
 }
 '''+s[j:]
def engine(s,source):
 # Same projection and revision-checked relation write as offline/src/offline-service.js.
 with zipfile.ZipFile(source) as z:
  module=z.read('offline/src/archived-friends.js').decode()
 s=once(s,'async function setupGame(P,S,catalog){','''factories["./archived-friends"]=function(module,exports,require){
'''+module+'''
}
async function setupGame(P,S,catalog){
 const friends=require('./archived-friends')
 function saveRelation(userId,following){
   const latest=store.load('progress'),state=latest.profile.state
   state.archivedFriendRelations??={}
   state.archivedFriendRelations[userId]=following
   store.save('progress',latest.profile,latest.revision)
 }
''')
 return once(s,'const result=dispatch(...args);window.mg97.response','''const result=friends.dispatch({dispatch},args[0],args[1],args[2],()=>store.load('progress').profile,catalog,Date.now(),saveRelation,S.peerProfiles);window.mg97.response''')
def entry(s):
 s=once(s,'22:{voice:0,movie:0}', '22:window.mg99.prefs()')
 s=once(s,'if(window.mgReading.command(c)','if(window.mg99.command(c)||window.mgReading.command(c)')
 s=once(s,'window.mgVoice?.play(voice)','if(window.mg99.prefs().voice)window.mgVoice?.play(voice)')
 s=once(s,'w*[.265,.5,.735][r.slot]','w*(panel.offsets99||[.265,.5,.735])[r.slot]')
 s=once(s,'f.slice(start,start+n).arrayBuffer()', '(f.chunk?await f.chunk(start,n):f.slice(start,start+n)).arrayBuffer()')
 s=once(s,'let stream=file.slice(pos,pos+size).stream()', 'let stream=(file.chunk?await file.chunk(pos,size):file.slice(pos,pos+size)).stream()')
 s=once(s,'if(key){img.dataset.mgMissing=key;request(img)}','''if(key){
     img.dataset.mgMissing=key;request(img)
     if(!packs.has(key))installed()
   }''')
 s=once(s,'window.mgArt97={index,picture,missing,choose,clean}',"""let pending
 async function attach(){
   const st=await window.webkit.messageHandlers.magiaPacks.postMessage({key:'2',op:'status'})
   if(!st.ready||st.file!=='cn_base_02.zip'||st.size!==957669887)return 0
   const file={size:st.size,chunk:(pos,n)=>mgStagePacks.blob('2',[pos,n,n,0],'application/octet-stream',()=>true)}
   const rows=await index(file)
   for(const [key,row] of rows)if(!packs.has(key))packs.set(key,{file,row})
   document.querySelectorAll('img[data-mg-missing]').forEach(request)
   return rows.size
 }
 function installed(){return pending??=attach().catch(e=>{pending=null;console.warn('图鉴图片',e);return 0})}
 window.mgArt97={index,picture,missing,choose,clean,installed}""")
 s=once(s,'function bind(){\n   if(!document.body)', 'function bind(){\n   window.addEventListener("hashchange",window.mg99.clear)\n   if(!document.body)')
 # Remove superseded movie skip handlers so there is just one completion path.
 for a,b in [('  if(/^game:35[13],','  const set='),('   if(routes.includes(route())&&/^game:(351','\n   }')]:
  i=s.index(a);j=s.index(b,i)
  s=s[:i]+s[j+(len(b) if b.startswith('\n') else 0):]
 i=s.rindex(';(()=>{')
 return s[:i]+Path(__file__).with_name('client99.js').read_text()+'\n'+s[i:]
def config(s):
 s=once(s,'<br><br><span class=\'c_red\'>※玩家名每天只能更改一次。<br>※更改后将返回标题画面</span>', '<br>仅更改本机玩家名，不修改玩家 ID。')
 s=once(s,'closeBtnText:"返回标题画面",popupType:"typeC"},null,null,c)','closeBtnText:"确定",popupType:"typeC"})')
 s=once(s,',a.addClass(a.doc.getElementById("nameChange"),"off"))})',')})')
 s=once(s,'d.copyClipboard(b),new a.PopupClass({title:"玩家ID",content:"已复制到剪贴板。",closeBtnText:"确定",popupType:"typeC"})','window.mg99.copy(b)')
 s=once(s,'switchShow:function(b){','''switchShow:function(b){
 if(['transfer','inputCode'].includes(b.currentTarget.dataset.type)){
   b.preventDefault()
   if(!a.isScrolled())b.currentTarget.dataset.type==='transfer'?window.manageSaves():window.iosGame.notice('离线版不连接兑换码服务器')
   return
 }
 ''')
 for names,body in [
  ('fullVoiceDownload cacheClear allDownloadPopHandler allDataDownload','window.mg99.packs()'),
  ('voicePopHandler moviePopHandler','window.mg99.setting(b.currentTarget,this)'),
  ('fullMovieDownload movieAddBtn','window.mg99.help()'),
  ('dataDeletePopHandler','window.iosGame.notice("离线资源会保留，移除请进入资源管理")'),
  ('pushApToggle pushEventToggle','window.iosGame.notice("离线版未接入系统推送")')]:
  for n in names.split():
   a=n+':function(b){';i=s.index(a);j=s.index('},',i)
   import re
   m=re.search(r'\},[a-zA-Z]+:function\(',s[i:])
   assert m
   s=s[:i]+a+'b.preventDefault();if(!a.isScrolled())'+body+s[i+m.start():]
 return once(s,'deleteUserData:function(){u.init()}','deleteUserData:function(){window.manageSaves()}')
def template(s):
 s=once(s,'id="userName" class="black"><%= gameUser.inviteCode','id="inviteCode99" class="black" style="-webkit-user-select:text;user-select:text"><%= gameUser.inviteCode')
 s=s.replace("删除数据","本地存档").replace("彻底删除玩家数据。","备份或恢复本机游戏存档。").replace("※数据删除后将无法恢复。","※恢复前请先备份当前进度。").replace("删除玩家数据","存档管理")
 for a,b in [('数据转移<span','本地存档<span'),('下载全部剧情语音','语音包管理'),('视频数据下载','影片包说明'),('下载全部数据','资源管理'),('清除缓存','校验与移除'),('删除用户数据','存档管理'),('删除账号','存档管理')]:s=s.replace(a,b)
 return s
def collection(s):
 return once(s,"const keys=['5','4','11','12','13']", """catalog['2']=['图鉴图片','cn_base_02.zip',957669887,'可选补充包 · 按文件路径查找图鉴原图，未匹配时保留缺图提示。']
const keys=['5','4','11','12','13','2']""")
def keyboard(s):
 a='a.nativeKeyBoard=function(b,c,d,e,g){'
 return once(s,a,a+'if(window.mg99?.input(b,c,e))return;')
def build(base,source,out,host=None):
 assert out not in [base,host,source]
 root='Payload/Magia.app/';web=root+'www/magica/'
 with zipfile.ZipFile(base) as z:
  meta=plistlib.loads(z.read(root+'Info.plist'))
  assert meta['CFBundleVersion']=='36'
  native=host.read_bytes() if host else z.read(root+'Magia')
  for k in [b'magiaVoice',b'magiaPacks',b'magiaSaves',b'cn_scenario_img.zip',b'launcher.html']:assert k in native,k
  assert b'magiaMovies' not in native
  meta.update(CFBundleVersion='37',CFBundleShortVersionString='0.9.9')
  patch={root+'Info.plist':plistlib.dumps(meta),root+'Magia':native}
  with zipfile.ZipFile(source) as android:
   for f in android.namelist():
    if 'frontend-supplement/files/resource/image_web/' not in f:continue
    path=f.split('/files/')[-1]
    if path.split('/')[2] in ['common','page','item','campaign'] and '..' not in path and path.endswith(('.png','.jpg')) and web+path not in z.NameToInfo:
     patch[web+path]=android.read(f)
  print('added images',len(patch)-2)
  news(z,web,source,patch)
  for n,fn in [('entry.js',entry),('js/view/system/AnnounceView.js',news_view),('engine.js',lambda s:engine(s,source)),('js/_common/backboneCommon.js',keyboard),('js/view/config/ConfigTopView.js',config),('template/config/ConfigTop.html',template),('collection.js',collection),('collection.css',lambda s:s+'\n#tabs{flex-wrap:wrap}#tabs button{min-width:76px}'),('launcher.html',lambda s:once(s,'0.9.8 · 36 Lite','0.9.9 · 37 Lite'))]:
   if not host and n=='collection.js':continue
   raw=fn(z.read(web+n).decode()).encode()
   if n.endswith('.js'):
    check=subprocess.run(['node','--check'],input=raw,capture_output=True)
    if check.returncode:raise ValueError((n,check.stderr[-650:]))
   patch[web+n]=raw
  shutil.copyfile(base,out)
  with tempfile.TemporaryDirectory() as tmp:
   for n,data in patch.items():
    p=Path(tmp)/n;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
    if n==root+"Magia":p.chmod(0o755)
   subprocess.run(['zip','-q',str(out),'-@'],cwd=tmp,input=('\n'.join(patch)+'\n').encode(),check=True)
  with zipfile.ZipFile(out) as a:
   assert a.testzip() is None and a.read(root+'Magia')==native
   assert all(a.read(k)==v for k,v in patch.items())
   assert all(a.getinfo(n).CRC==z.getinfo(n).CRC for n in z.namelist() if n not in patch)
  print(out.stat().st_size)
if __name__=='__main__':build(*(Path(x).resolve() for x in sys.argv[1:]))
