import zipfile,json,sys
from pathlib import Path
s=zipfile.ZipFile(sys.argv[1])
meta=json.loads(Path('base.tmp').read_text())[1]
idx={(m[0],m[1],'group_'+m[2]):i for i,m in enumerate(meta)}
routes={};positions=['']*len(meta);missing=[];interior=[]
for f in s.namelist():
 if '/adv/' not in f:continue
 d=json.loads(s.read(f).decode('utf-8-sig'))
 if not isinstance(d,dict) or not isinstance(d.get('story'),dict):continue
 prefix=(Path(f).parent.name.replace('scenario_',''),Path(f).stem)
 for g,events in d['story'].items():
  i=idx.get((*prefix,g))
  if i is None:continue
  out=[];line=0
  for e in events:
   if not isinstance(e,dict):continue
   for k,p in zip(['textLeft','textCenter','textRight','narration'],'LCRN'):
    if isinstance(e.get(k),str) and e[k].strip():positions[i]+=p
   if 'select'in e or 'changeGroup'in e:
    line=len(positions[i])
    for o in e.get('select') or [{'group':e.get('changeGroup'),'textSelect':''}]:
     to=idx.get((*prefix,o['group']))
     if to is None:
      missing.append((i,o))
      to=i+1
      while to<len(meta) and tuple(meta[to][:2])==prefix:to+=1
      if to>=len(meta):to=-1
     out.append([o.get('textSelect',''),to])
  if out:
   if line!=meta[i][4]:interior.append((i,line,meta[i][4]))
   else:routes[i]=out
assert all(len(p)==m[4] for p,m in zip(positions,meta))
print(len(routes),sum(1 for x in routes.values() if len(x)>1),len(missing),missing[:2],interior[:6])
Path('routes.json').write_text(json.dumps([routes,positions],ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c'))
