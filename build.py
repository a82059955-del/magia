import zipfile,glob,collections,json
z=zipfile.ZipFile(__import__('sys').argv[1])
import io
a=zipfile.ZipFile(io.BytesIO(z.read('assets/magia/save-editor/core.zip')))
def get(n):return json.loads(a.read('data/'+n+'.json'))
from pathlib import Path
import base64,re
cat=get('catalog')
cards={}
messages=collections.defaultdict(list)
root=Path(__import__('sys').argv[1]).parent
js,db,j,s=[zipfile.ZipFile(root/(n+'.zip')) for n in ['cn_js_update_v2','cn_base_00_db','cn_base_01_json','cn_scenario_update']]
exec(Path('extras.py').read_text())
for r in lib('magica/js/libs/charaMessageList.json'):
 if r.get('message'):messages[str(r['charaNo'])].append(r['message'])
for key,c in get('cards-full')['cards'].items():
 p='assets/magia/save-editor/assets/cards/'+key+'.png'
 if p not in z.namelist(): continue
 n=str(c['charaNo'])
 d=cat['chara'].get(n,{})
 cards[key]=dict(id=key,n=n,name=cat['cards'].get(key,{}).get('name') or d.get('name') or c['cardName'],jp=c['cardName'],school=d.get('school'),hp=c['hp'],atk=c['attack'],defense=c['defense'],attr=c['attributeId'],pic=base64.b64encode(z.read(p)).decode())
import sqlite3
cx=sqlite3.connect(':memory:')
cx.deserialize(db.read('madomagi/madomagi.db'))
assets={r[0] for r in cx.execute('select * from download_asset')}
voice={r['path'] for r in json.loads(j.read('madomagi/asset_fullvoice.json'))}
profiles={str(v['id']):{k:v.get(k) for k in ('description','designer','voiceActor')} for v in lib('magica/js/libs/charaList.json')}
for c in cards.values():
 c.update(profiles.get(c['n'],{}))
 c['hasAsset']='resource/image_native/card/image/card_'+c['id']+'_l.png' in assets
titles={v['storyIds']:v['storyTitle'] for v in lib('magica/js/libs/eventStoryList.json')}
sections=get('stories')['sections']
def enc(o):return json.dumps(o,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
out=Path('parts');out.mkdir(exist_ok=True)
def key(f):
 cat=Path(f).parent.name
 return (0 if cat.startswith('scenario_') else 1,cat,re.sub(r'\d+',lambda m:m[0].zfill(10),Path(f).stem))
meta=[];chunk=[];no=0;tot=0;refs=0;files=set();bad=[]
def flush():
 global chunk,no
 (out/f'p{no}.js').write_text('receive('+str(no)+','+enc(chunk)+');')
 no+=1;chunk=[]
for f in sorted(s.namelist(),key=key):
 try:d=json.loads(s.read(f).decode('utf-8-sig'))
 except Exception:bad.append(f);continue
 if not isinstance(d,dict) or not isinstance(d.get('story'),dict):continue
 k=Path(f).stem;cat=Path(f).parent.name.replace('scenario_','')
 sec=sections.get(k.split('-')[0],{})
 for g,events in d['story'].items():
  if not isinstance(events,list):continue
  lines=[];names={};actors={};frame=None
  for e in events:
   if not isinstance(e,dict):continue
   frame=scene(e,frame)
   for actor in e.get('chara') or []:
    if isinstance(actor,dict) and 'pos' in actor and actor.get('id'):actors[actor['pos']]=str(actor['id'])[:-2]
   for pos,side in enumerate(['Left','Center','Right','Narration']):
    if 'name'+side in e:names[side]=e['name'+side]
    t=e.get('text'+side if pos<3 else 'narration')
    if not isinstance(t,str) or not t.strip():continue
    name=names.get(side) or ('旁白' if pos==3 else '…')
    ln=[str(name),t,actors.get(pos)]
    v=e.get('voiceFull')
    if v and 'sound_native/'+str(v)+'_hca.hca' in voice:ln.append(v);refs+=1
    if frame is not None:
     if len(ln)==3:ln.append(None)
     ln.append(frame);count+=1;used.add(frame)
     if (cat=='0' or (cat=='1' and len(embed)<85) or len(embed)<15) and frame not in embed:
      embed[frame]=uri(art,'madomagi/resource/scenario/img/'+paths[frame][0])
    lines.append(ln)
  if not lines:continue
  files.add(f);tot+=len(lines)
  title=' · '.join(dict.fromkeys(str(x) for x in [sec.get('title'),titles.get(k)] if x))
  meta.append([cat,k,g.replace('group_',''),title,len(lines),no,len(chunk),lines[0][:2],list(dict.fromkeys(l[0] for l in lines))[:20],sec.get('area'),sec.get('difficulty'),any(len(line)>4 for line in lines)])
  chunk.append(lines)
  if len(chunk)>=48:flush()
if chunk:flush()
stats=dict(files=len(files),groups=len(meta),lines=tot,voices=refs,assets=len(assets),cards=len(cards),bios=sum(bool(c.get('description')) for c in cards.values()),bad=bad)
print(stats,collections.Counter(v[0] for v in meta),meta[0],meta[7])
stats.update(illustrated=count,matched=len(used),embedded=len(embed),announcements=len(notices))
print(stats)
Path('extras.tmp').write_text(enc([notices,backgrounds,icon,paths,embed,(root/'cn_scenario_img.zip').stat().st_size]))
Path('stats.json').write_text(enc(stats))
Path('base.tmp').write_text(enc([cards,meta,messages,stats]))
exec(Path('assemble.py').read_text())
