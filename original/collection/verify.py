"""Validate every compressed slice against the source ZIP before release."""
import json,sys,zlib,zipfile
from pathlib import Path
dest=Path(sys.argv[1])
index=json.loads((dest/'collection/ranges.json').read_text())
rows=json.loads((dest/'collection/list.json').read_text())
count=0
with open('bases/cn_base_05.zip','rb') as f,zipfile.ZipFile(f.name) as z:
 for row in rows:
    for id,label,built in row['models']:
        if built:
            home=dest/'home'/id
            r=json.loads((home/'model.model3.json').read_text())['FileReferences']
            assert all((home/k).stat().st_size>0 for k in [r['Moc'],*r['Textures']])
            continue
        cfg,files=index[id]
        for name,(offset,n,size,method) in files.items():
            f.seek(offset);data=f.read(n)
            if method==8:data=zlib.decompress(data,-15)
            src=z.getinfo(f'madomagi/resource/image_native/live2d_v4/{id}/{name}')
            assert len(data)==size and zlib.crc32(data)==src.CRC
            count+=1
print('Checked',count,'ranges')
