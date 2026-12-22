import base64
import json
from pathlib import Path
base=Path('base.tmp').read_text()
pages=[]
for n in range((len(json.loads(base)[1])+47)//48):
 text=Path(f'parts/p{n}.js').read_text().split(',',1)[1][:-2]
 pages.append(f'<script type="application/json" id="p{n}">'+text+'</script>')
Path('index.html').write_text(Path('template.html').read_text().replace('/*LOBBYSTYLE*/',Path('lobby.css').read_text()).replace('/*LOBBY*/',Path('lobby.js').read_text()).replace('/*PACKS*/',Path('packs.js').read_text()).replace('/*LIVE*/',Path('live.js').read_text().replace('/*CUES*/',base64.b64encode(Path('cues.gz').read_bytes()).decode())).replace('/*STYLES*/',Path('reader.css').read_text()).replace('/*READER*/',Path('reader.js').read_text()).replace('/*STORAGE*/',Path('storage.js').read_text()).replace('/*ROUTES*/',Path('routes.json').read_text()).replace('<!--PARTS-->',''.join(pages)).replace('/*DATA*/',base).replace('/*EXTRAS*/',Path('extras.tmp').read_text()))
