from pathlib import Path
story=Path('story.js').read_text()
code=story.replace('let advIndex',Path('resources.js').read_text()+'\n'+Path('pictures.js').read_text()+'\n'+Path('stage.js').read_text()+'\nlet advIndex')
for f in ['../bridge.js','build/Payload/Magia.app/www/magica/entry.js']:
 p=Path(f);s=p.read_text();i=s.index('const advLoad=');end=s.find(';(function(){',i)
 p.write_text(s[:i]+code+'\n'+(s[end:] if end>=0 else ''))
