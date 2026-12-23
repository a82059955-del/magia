import zipfile,json,re,collections,hashlib
from pathlib import Path
zpath=Path('../../scenario/cn_scenario_update.zip')
assert hashlib.sha256(zpath.read_bytes()).hexdigest()==json.load(open('../verified.json'))[0]['sha256']
z=zipfile.ZipFile(zpath)
root=Path('build/Payload/Magia.app/www/magica')
out=root/'adv';out.mkdir(exist_ok=True)
pics={p.name for p in (root/'resource/image_native/bg/story').glob('*.jpg')}
fields={'narration':'Narration','Fnarration':'Fnarration','text':'Center',**{'text'+p:p for p in ('Left','Right','Center','AvLeft','AvRight','AvCenter')}}
index={};batch={};part=0;size=0;stats=collections.Counter()
def dump(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def flush():
 global part,size
 (out/f'{part}.json').write_text(dump(batch))
 batch.clear();part+=1;size=0
for n in z.namelist():
 if '/adv/' not in n or not n.endswith('.json'):continue
 id=Path(n).stem
 raw=json.loads(z.read(n))['story']
 if type(raw)!=dict:stats['nonmap']+=1;continue
 groups={}
 for group,events in raw.items():
  lines=[];names={};bg='';actors={}
  for e in events:
   if 'bg' in e:
    bg=Path(str(e['bg'])).name
    if bg not in pics and bg not in ('black','white'):bg=''
   cues=[e.get('voiceFull') or e.get('voice')]
   for c in e.get('chara') or []:
    if not isinstance(c,dict):continue
    cues.append(c.get('voiceFull') or c.get('voice'))
    if c.get('effect')=='fadeout':actors={k:v for k,v in actors.items() if v!=c.get('id')}
    elif 'pos' in c and 'id' in c:actors[c['pos']]=c['id']
   cues=list(dict.fromkeys(v for v in cues if isinstance(v,str) and v.split('/')[-1].startswith('vo_')))
   for k,s in fields.items():
    if 'name'+s in e:names[s]=str(e['name'+s] or '')
   for k,s in fields.items():
    if not isinstance(e.get(k),str) or not e[k].strip():continue
    pos={'Left':0,'Center':1,'Right':2}.get(s.removeprefix('Av'))
    lines.append([names.get(s,''),e[k],bg,actors.get(pos),pos,cues])
    stats['lines']+=1
   if e.get('select'):
    lines.append({'options':[[v.get('textSelect',''),v['group'],v.get('alternativeId')] for v in e['select'] if v.get('group')]})
    stats['choice']+=1
   if e.get('changeGroup'):lines.append({'jump':e['changeGroup']})
  if lines or len(raw)>1:groups[group]=lines
 if not groups:stats['empty']+=1;continue
 assert id not in index,id
 if size>440000:flush()
 index[id]=part;batch[id]=groups;size+=len(dump(groups).encode())
 stats['stories']+=1
 if len(groups)>1:stats['branch']+=1
 if id=='103401-1_iTr7I':print('intro',len(groups['group_1']))
if batch:flush()
(out/'index.json').write_text(dump(index))
print(stats,part)
