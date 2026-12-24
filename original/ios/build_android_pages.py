"""Apply the Android 1.8.5 page adapters at packaging time (OpenJDK 21)."""
from pathlib import Path
from build_reading import story,once
from build_completion import news_view
import json,hashlib,re,zipfile,subprocess,sys,tempfile,plistlib,shutil
SOURCE='0b13d42a154d5de15748c03167aaaada8da6fac8ade64f5007af92a34c129dc0'
ROOT='Payload/Magia.app/'
WEB=ROOT+'www/magica/'
def android(source,base,tmp,original):
 with source.open('rb') as f:
  if hashlib.file_digest(f,'sha256').hexdigest()!=SOURCE:raise ValueError('Expected Android current-source 75f7c800')
 driver=tmp/'AndroidPages.java'
 code=Path(__file__).with_name(driver.name).read_text()
 with zipfile.ZipFile(source) as a:
  for suffix in ['TemplateCompat','LocalFriendUi','CharaResultCompat','RemainingDisplay','AmbientClock','MemoriaImages','EventBanners']:
   name='CNOffline'+suffix
   raw=a.read('patch/src/main/java/io/kamihama/magianative/'+name+'.java').decode()
   raw=re.sub(r'(?m)^(package |import ).*$','',raw).replace('public final class','final class')
   if suffix=='EventBanners':raw=raw.split('public static String merge(')[0]+'}'
   code+='\n'+raw
  files=a.read('patch/src/main/java/io/kamihama/magianative/CNOfflineFiles.java').decode()
  order=files.split('// A later episode',1)[1].split('script=script.replace',1)[1].split('byte[] result=bytes(script);',1)[0]
  code+='\nclass AndroidArchive { static String order(String script){script=script.replace'+order+'return script;}}'
 driver.write_text(code)
 for p in base.namelist():
  if p.startswith((WEB+'template/',WEB+'css/',WEB+'js/')) and p.endswith(('.html','.js','.css')) and '/libs/' not in p:
   if '..' in p:raise ValueError(p)
   file=tmp/'in'/p[len(WEB):];file.parent.mkdir(parents=True,exist_ok=True)
   data=base.read(p)
   if p==WEB+'js/view/system/AnnounceView.js':
    raw=original.read(p)
    assert hashlib.sha256(raw).hexdigest()=='5692d3147da283bba87a73904fb1b69e765c4c2d9973a136b9ef18082703c2c6'
    assert news_view(raw.decode()).encode()==data
    data=raw
   if p==WEB+'js/collection/StoryCollection.js':
    # Undo only the three Build 36 resume changes. Reapply them after
    # verifying both published Android article digests.
    s=data.decode()
    s=once(s,'h.startStory(a[0],{canSave:!0,queue98:q,voice98:c||""})','h.startStory(a[0],{canSave:!0})')
    s=once(s,'q=localStorage.getItem("storedStoryIds");var n=localStorage.getItem("storedVoiceTarget")','q=a;var n=localStorage.getItem("storedVoiceTarget")')
    s=once(s,'l=localStorage.getItem("continuousPlayFlag")===null?!!window.iosGame.reading()?.continuous:"1"===localStorage.getItem("continuousPlayFlag")','l="1"===localStorage.getItem("continuousPlayFlag")')
    assert story(s)==data.decode()
    data=once(s,'E=ga();window.mg97.gallery(E);F=new fa','E=ga();F=new fa').encode()
    assert hashlib.sha256(data).hexdigest()=='6d568a4ceb09d599062d0938a18c4f875c256ef17f8ef97e3fae52f373e8d323'
   file.write_bytes(data)
 subprocess.run(['java','-Xmx512m',str(driver),str(tmp/'in'),str(tmp/'out')],check=True)
 notice=tmp/'out/js/view/system/AnnounceView.js'
 notice.write_text(news_view(notice.read_text()))
 changed=tmp/'out/js/collection/StoryCollection.js'
 assert hashlib.sha256(changed.read_bytes()).hexdigest()=='fa56dc2f8a084f55940eb8497b0eb22f1df3baab7aa3839e22c4beffa6ab03a8'
 changed.write_text(once(story(changed.read_text()),'E=ga();F=new fa','E=ga();window.mg97.gallery(E);F=new fa'))
 return {WEB+p.relative_to(tmp/'out').as_posix():p.read_bytes() for p in (tmp/'out').rglob('*') if p.is_file()}

def engine(src,source):
 with zipfile.ZipFile(source) as a:
  ui=a.read('offline/src/player-input-ui.js').decode()
 src=once(src,'async function setupGame(P,S,catalog){','factories["./player-input-ui"]=function(module,exports,require){\n'+ui+'\n}\nasync function setupGame(P,S,catalog){')
 # Keep the session inside the bridge closure. Do not publish the store.
 return once(src,'window.CNOfflineHost={active:()=>true}',"""window.CNOfflineHost={active:()=>true}
 window.__MAGIA_OFFLINE_DOCUMENT__=true
 window.__MAGIACN_PLAYER__=require('./player-input-ui').install({__MAGIA_OFFLINE_DOCUMENT__:true,__MAGIA_OFFLINE_SESSION__:session})""")

def banners(z,source):
 # CNOfflineEventBanners.merge + CNOfflineTextLocalization.banners.
 n=WEB+'json/event_banner/event_banner.json'
 installed={r['bannerId']:r for r in json.loads(z.read(n))}
 with zipfile.ZipFile(source) as a:
  rows=json.loads(a.read('offline/data/event-banner-history.json'))
  mapping=json.loads(a.read('offline/data/text-localization.json'))['bannerText']
 for r in rows:
  old=installed.get(r['bannerId'],{})
  for key in ('description','bannerText'):
   if old.get(key):r[key]=old[key]
  if r['bannerId']==1211 and r['imagePath']=='/magica/resource/image_web/banner/announce/banner_0738' and r.get('bannerLink')=='#/EventDailyTowerTop':
   r['bannerLink']='#/StoryCollection/1212'
  if r.get('bannerText') in mapping:r['bannerText']=mapping[r['bannerText']]
 return {n:json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode()}

def build(base,source,original,out):
 if out in (base,source,original):raise ValueError('input collision')
 with zipfile.ZipFile(base) as z,tempfile.TemporaryDirectory() as d:
  tmp=Path(d)
  meta=plistlib.loads(z.read(ROOT+'Info.plist'))
  assert meta['CFBundleVersion']=='37'
  assert b'magiaVoice' in z.read(ROOT+'Magia')
  with zipfile.ZipFile(original) as old:patch=android(source,z,tmp,old)
  print('Android adapters',len(patch))
  patch.update(banners(z,source))
  meta.update(CFBundleVersion='38',CFBundleShortVersionString='0.9.10')
  patch[ROOT+'Info.plist']=plistlib.dumps(meta)
  patch[WEB+'engine.js']=engine(z.read(WEB+'engine.js').decode(),source).encode()
  patch[WEB+'launcher.html']=once(z.read(WEB+'launcher.html').decode(),'0.9.9 · 37 Lite','0.9.10 · 38 Lite').encode()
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
