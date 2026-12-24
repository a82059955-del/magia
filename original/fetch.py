"""Fetch only absent large archives. Refuse changed release files."""
from pathlib import Path
from check import root
import hashlib,json,subprocess
base='https://github.com/HiiragiNemu/ProgettoMagius-1/releases/download/latest/'
Path('bases').mkdir(exist_ok=True)
for i,entry in enumerate(json.loads((root/'verified.json').read_text()),1):
    if i not in (5,6,7,8,9,12,13,14,15): continue
    name=entry['name']
    existing=[p for p in (Path('bases')/name,Path('upload')/name) if p.exists()]
    dest=Path('bases')/name
    path=existing[0] if existing else dest.with_suffix('.zip.part')
    if not existing:
        subprocess.run(['curl','--proto','=https','--proto-redir','=https','-fSL','--retry','3',
                        '--connect-timeout','20','-o',str(path),base+name],check=True)
    with path.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=entry['sha256']:
            raise ValueError(f'Unexpected hash: {path}')
    if not existing:path.rename(dest)
    print(name,'OK')
