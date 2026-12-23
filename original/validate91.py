import hashlib,zipfile,struct,json,pathlib
root=pathlib.Path('ios/build/Payload/Magia.app/www/magica')
spec=json.load(open('verified.json'))
for i,path in [(6,'../resources91/cn_base_04.zip'),(7,'../resources91/cn_base_05.zip'),(10,'../art89/cn_scenario_img.zip')]:
 with open(path,'rb') as f:
  assert hashlib.file_digest(f,'sha256').hexdigest()==spec[i]['sha256']
  table={}
  for zi in zipfile.ZipFile(f).infolist():
   f.seek(zi.header_offset+26)
   off=zi.header_offset+30+sum(struct.unpack('<HH',f.read(4)))
   table[off]=[zi.compress_size,zi.file_size,zi.compress_type]
  if i==6:rows=json.load(open(root/'stage/bg.json')).values()
  if i==7:rows=[r for cfg,files in json.load(open(root/'collection/ranges.json')).values() for r in files.values()]
  if i==10:rows=[[*r[:3],8] for r in json.load(open(root/'stage/zip.json'))['entries'].values()]
  for a,*rest in rows:assert table[a]==rest,(a,table[a],rest)
  print(path,len(rows),'OK')
