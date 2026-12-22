from pathlib import Path
import hashlib,zipfile,json
folder=Path('Assets')
folder.mkdir(exist_ok=True)
with zipfile.ZipFile('build-data.tmp','w',zipfile.ZIP_DEFLATED) as z:
 for p in [Path('base.tmp'),Path('extras.tmp'),*sorted(Path('parts').glob('p*.js')),*sorted(Path('Icons').glob('*.png'))]:
  z.write(p)
data=Path('build-data.tmp').read_bytes()
for f in folder.glob('data-*.bin'): f.unlink()
step=2*1024*1024
for i in range(0,len(data),step):
 (folder/f'data-{i//step:03d}.bin').write_bytes(data[i:i+step])
(folder/'sha256.txt').write_text(hashlib.sha256(data).hexdigest()+'\n')
