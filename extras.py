import hashlib,struct,html
def delta(name,expected):
 outer=zipfile.ZipFile(next(root.glob('*'+name+'-import.zip')))
 raw=outer.read(next(f for f in outer.namelist() if f.endswith('.zip')))
 assert hashlib.sha256(raw).hexdigest()==expected
 return zipfile.ZipFile(io.BytesIO(raw))
deltaJS=delta('JS101','f4c88901ec1ac41c38a7ef104a690834841f213f6d9a9ced094821dee4e05455')
deltaPack=delta('Pack68','c2ee87b438673b9e898f479d87adee9e2c56d506bc58ec40e604d724d1acfa26')
def lib(f):return json.loads((deltaJS if f in deltaJS.namelist() else js).read(f))
art=zipfile.ZipFile(root/'cn_scenario_img.zip')
res=zipfile.ZipFile(root/'cn_magica_resource.zip')
offline=zipfile.ZipFile(root/'cn_offline_update.zip')
def uri(zipf,path):return 'data:image/'+('png' if path.endswith('png') else 'jpeg')+';base64,'+base64.b64encode(zipf.read(path)).decode()
def news(z):
 items=json.loads(z.read(next(f for f in z.namelist() if f.endswith('/announcements-history.json'))))['rows']
 return {x['id']:x for x in items}
ann=news(offline);ann.update(news(deltaPack))
def plain(x):
 x=re.sub(r'<(script|style)\b[^>]*>.*?</\1>','',str(x),flags=re.I|re.S)
 x=re.sub(r'(?i)<(?:br\s*/?|/p|/div|/tr)>','\n',x)
 return re.sub(r'\n\s*\n+', '\n\n',html.unescape(re.sub('<[^>]*>','',x))).strip()
notices=[[str(r['startAt'])[:10],plain(r['subject']),plain(r['text'])] for r in sorted(ann.values(),key=lambda r:str(r['startAt']),reverse=True)]
backgrounds=[uri(res,'magica/resource/image_web/campaign/login_bonus/'+n+'/campaign_'+n+'_bg.png') for n in ['1004','1009']]
icon=uri(res,'magica/resource/image_web/page/mypage/global_announce.png')
index={};paths=[];embed={};used=set();count=0
for entry in art.infolist():
 f=entry.filename
 if not f.endswith(('.png','.jpg')):continue
 art.fp.seek(entry.header_offset+26);a1,a2=struct.unpack('<HH',art.fp.read(4))
 index[f[9:]]=len(paths)
 paths.append([f.split('/img/')[-1],entry.header_offset+30+a1+a2,entry.compress_size,entry.file_size,entry.compress_type,entry.CRC])
def scene(e,prev):
 if e.get('bg') or str(e.get('narrationBg')).startswith('bg_'):prev=None
 for it in e.get('item') or []:
  if not isinstance(it,dict):continue
  key=index.get(it.get('path',''))
  if key is None:continue
  if it.get('visible') in ('hide','disappear','fadeOut'):
   if key==prev:prev=None
  else:prev=key
 return prev
