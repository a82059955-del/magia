import json,hashlib,struct,zipfile
from pathlib import Path
root=Path('build/Payload/Magia.app/www/magica')
zpath=Path('../../art89/cn_scenario_img.zip')
with zpath.open('rb') as f:assert hashlib.file_digest(f,'sha256').hexdigest()==json.load(open('../verified.json'))[10]['sha256']
z=zipfile.ZipFile(zpath)
idx={};lookup={}
with zpath.open('rb') as f:
 for it in z.infolist():
  if not it.filename.endswith(('.jpg','.png')):continue
  f.seek(it.header_offset+26)
  off=it.header_offset+30+sum(struct.unpack('<HH',f.read(4)))
  assert it.compress_type==8
  name=it.filename.removeprefix('madomagi/')
  key=len(idx);lookup[name]=key
  idx[key]=[off,it.compress_size,it.file_size,hashlib.sha256(z.read(it)).hexdigest(),name.endswith('.png')]
 f.seek(z.start_dir)
 meta=dict(size=zpath.stat().st_size,start=z.start_dir,digest=hashlib.sha256(f.read()).hexdigest(),entries=idx)
(root/'stage/zip.json').write_text(json.dumps(meta,separators=(',',':')))
Path('art_lookup.json').write_text(json.dumps(lookup,ensure_ascii=False))
print(len(idx),max(x[2] for x in idx.values()))
