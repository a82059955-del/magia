import glob,zipfile,collections,json,re,pathlib
from pathlib import Path
z=zipfile.ZipFile(glob.glob('../source90/*zip')[0])
src={n:z.read(n).decode('utf8','ignore') for n in z.namelist() if n.startswith('offline/src/') and n.endswith('.js')}
engine=Path('ios/build/Payload/Magia.app/www/magica/engine.js').read_text()
def routes(s):return set(re.findall(r'/magica/api/[a-zA-Z0-9_/]+',s))
a=set().union(*(routes(s) for s in src.values()));b=routes(engine)
data={'sourceFiles':len(src),'androidPaths':len(a),'iosPaths':len(b),'commonPaths':sorted(a&b),'androidOnly':sorted(a-b),'iosOnly':sorted(b-a)}
print(len(src),len(a),len(b),len(a&b),list(a-b)[:3])
Path('routes90.json').write_text(json.dumps(data,indent=1))
print([n.split('/')[-1] for n in src if any(t in n for t in ['battle','gacha','shop','quest-native','story','save'])][:26])
