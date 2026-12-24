from pathlib import Path
story=Path('story.js').read_text()
code=story.replace('let advIndex',Path('resources.js').read_text()+'\n'+Path('pictures.js').read_text()+'\n'+Path('stage.js').read_text()+'\nlet advIndex')
for f in ['../bridge.js','build/Payload/Magia.app/www/magica/entry.js']:
 p=Path(f);s=p.read_text();i=s.index('const advLoad=');end=s.find(';(function(){',i)
 p.write_text(s[:i]+code+'\n'+(s[end:] if end>=0 else ''))

# Refresh both home modules when building from an already expanded IPA.
import json
root=Path('build/Payload/Magia.app/www/magica')
rows=[x for x in json.loads((root/'collection/list.json').read_text()) if x['name']]
assert len(rows)==230 and all(any(m[2] for m in r['models']) for r in rows)
p=root/'entry.js'
s=p.read_text()
a=s.index(';(function(){',s.index('const advLoad='))
b=s.index('window.clientHTML=',a)
home=Path('home.js').read_text().replace('/*HOME_CATALOG*/[]',json.dumps(rows,ensure_ascii=False,separators=(',',':')))
p.write_text(s[:a]+home+'\n'+Path('picker.js').read_text()+'\n'+s[b:])
from route_models import enable_model_blobs
engine=root/'engine.js'
engine.write_text(enable_model_blobs(engine.read_text()))
