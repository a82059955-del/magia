import zipfile,json,hashlib
from pathlib import Path
a=Path('../../art89/cn_scenario_img.zip')
assert hashlib.sha256(a.read_bytes()).hexdigest()=='a0ced9fbbaec00f496d745b05123c73b4d78648cb10b02151fcefa7f44c30eaa'
imgs=zipfile.ZipFile(a)
scripts=zipfile.ZipFile('../../scenario/cn_scenario_update.zip')
out=Path('build/Payload/Magia.app/www/magica/stage')
out.mkdir(exist_ok=True)
used={};size=0
for id in ['103401-1_iTr7I','000001-1','101101-1','101101-2','101102-1']:
 for n in scripts.namelist():
  if not n.endswith('/'+id+'.json') or '/adv/' not in n:continue
  for group in json.loads(scripts.read(n))['story'].values():
   for e in group:
    for i in e.get('item') or []:
     path=i.get('path','')
     if not path or path in used or 'madomagi/'+path not in imgs.NameToInfo:continue
     info=imgs.getinfo('madomagi/'+path)
     print(path,info.compress_size,i.get('visible'),i.get('posX'),i.get('posY'))
     if size+info.compress_size>2200000:continue
     size+=info.compress_size
     used[path]=str(len(used))+Path(path).suffix
     (out/used[path]).write_bytes(imgs.read(info))
(out/'art.json').write_text(json.dumps(used))
print(len(used),size)
