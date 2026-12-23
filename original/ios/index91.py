from pathlib import Path
import json,zipfile,hashlib,struct
root=Path('build/Payload/Magia.app/www/magica')
verified=json.load(open('../verified.json'))
p=Path('../../resources91/cn_base_04.zip')
with p.open('rb') as f:
 assert hashlib.file_digest(f,'sha256').hexdigest()==verified[6]['sha256']
 z=zipfile.ZipFile(p)
 rows={}
 for i in z.infolist():
  if not i.filename.startswith('madomagi/resource/image_native/bg/story/') or not i.filename.endswith(('.jpg','.png')):continue
  f.seek(i.header_offset+26)
  start=i.header_offset+30+sum(struct.unpack('<HH',f.read(4)))
  assert i.compress_type in (0,8)
  rows[Path(i.filename).name]=[start,i.compress_size,i.file_size,i.compress_type]
 print('Backgrounds',len(rows))
 (root/'stage/bg.json').write_text(json.dumps(rows,separators=(',',':')))
