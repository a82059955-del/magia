import hashlib, io, re, subprocess, sys, zipfile
from pathlib import Path
folder=Path('Assets')
data=b''.join(p.read_bytes() for p in sorted(folder.glob('data-*.bin')))
if hashlib.sha256(data).hexdigest()!=(folder/'sha256.txt').read_text().strip():
 raise ValueError('Incomplete or modified offline data')
with zipfile.ZipFile(io.BytesIO(data)) as z:
 for name in z.namelist():
  if not re.fullmatch(r'(?:base|extras)\.tmp|parts/p[0-9]+\.js|Icons/AppIcon[0-9.@x]+\.png',name):
   raise ValueError(name)
  z.extract(name)
subprocess.run([sys.executable,'assemble.py'],check=True)
