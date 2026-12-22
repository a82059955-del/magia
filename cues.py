import zipfile,json,sys,re,gzip
from pathlib import Path
z=zipfile.ZipFile(sys.argv[1])
m=json.loads(Path('base.tmp').read_text())[1]
out=[];bgset=set()
for cat,k,group,*rest in m:
 path=f'madomagi/resource/scenario/json/adv/scenario_{cat}/{k}.json'
 events=json.loads(z.read(path).decode('utf-8-sig'))['story']['group_'+group]
 bg='';actors={};last={};lines=[];old=None
 for e in events:
  if not isinstance(e,dict):continue
  v=e.get('bg') or e.get('narrationBg')
  if isinstance(v,str) and v not in ['narration','none']:
   bg=v.split('/')[-1];bgset.add(bg)
  for a in e.get('chara') or []:
   if not isinstance(a,dict) or not a.get('id'):continue
   n=str(a['id'])
   if 'pos' in a:actors[a['pos']]=n
   if 'face' in a:last[n]=str(a['face']).replace('.exp.json','.exp3.json')
  for pos,t in enumerate(['textLeft','textCenter','textRight','narration']):
   if not isinstance(e.get(t),str) or not e[t].strip():continue
   n=actors.get(pos,'')
   cue=[bg,n,last.get(n,'')]
   lines.append(cue if old!=cue else 0)
   old=cue
 assert len(lines)==rest[1]
 out.append([[i,*p] for i,p in enumerate(lines) if p])
with gzip.open('cues.gz','wb') as f:f.write(json.dumps(out,separators=(',',':')).encode())
print(len(out),len(bgset))
