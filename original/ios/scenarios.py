import zipfile,json,re,collections,hashlib
from pathlib import Path
zpath=Path('../../scenario/cn_scenario_update.zip')
assert hashlib.sha256(zpath.read_bytes()).hexdigest()==json.load(open('../verified.json'))[0]['sha256']
z=zipfile.ZipFile(zpath)
root=Path('build/Payload/Magia.app/www/magica')
out=root/'adv';out.mkdir(exist_ok=True)
for old in out.glob('[0-9]*.json'):old.unlink()
pics={p.name for p in (root/'resource/image_native/bg/story').glob('*.jpg')}
extras=set(json.loads((root/'collection/ranges.json').read_text()))
talk={f'bg_adv_{p.name}' for p in (root/'talk').glob('*.jpg')}
externalBG=set(json.loads((root/'stage/bg.json').read_text()))
extraUsed=set();extBGUsed=set()
art=json.loads((root/'stage/art.json').read_text()) if (root/'stage/art.json').exists() else {}
models={p.parent.name for p in (root/'home').glob('*/model.model3.json')}
allart=json.loads(Path('art_lookup.json').read_text())
art={**allart,**art}
missing=collections.Counter();matched=set();used=set();missingBG=collections.Counter()
def outfit(mid):
 v=str(mid)
 if v in models:return int(v)
 if v in extras:return int(v)
 if len(v)==6 and v[:4]+'00' in extras and v[:4]+'00' not in models:return int(v[:4]+'00')
 if len(v)==6 and v[:4]+'00' in models:return int(v[:4]+'00')
def number(value):
 try:return int(value)
 except (ValueError,TypeError):return -1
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
 if type(raw)==list:
  raw={'group_1':raw}
  stats['listWrapped']+=1
 if type(raw)!=dict:stats['nonmap']+=1;continue
 groups={}
 for group,events in raw.items():
  lines=[];names={};bg='';actors={};states={};items={};previous=None;transition=0
  for e in events:
   effect=e.get('turnChangeIn') or e.get('bgChangeEffect')
   transition={'fadeIn':1,'fade':1,'whiteIn':2,'rollInFast':3,'rollIn':3}.get(str(effect),transition)
   if 'bg' in e:
    actors.clear();states.clear();items.clear()
    bg=Path(str(e['bg'])).name
    aliases={'white.jpg':'white','White':'white','blackFrame':'black','narration':'bg_adv_narration.jpg','bllack':'black','balck':'black','blaxk':'black','blac[textRed:K]':'black'}
    if bg in aliases:stats['bgAliases']+=1;bg=aliases[bg]
    if bg=='103104_baby_ao.jpg':bg='!'+str(allart['resource/scenario/img/part2_chapter10/103104_baby_ao.jpg'])
    elif bg in pics or bg in ('black','white',''):pass
    elif bg in talk:bg='@'+bg[7:]
    elif bg in externalBG:extBGUsed.add(bg);bg='#'+bg
    else:missingBG[bg]+=1;bg=''
   for obj in e.get('item') or []:
    if not isinstance(obj,dict):continue
    path=obj.get('path','')
    if path and obj.get('visible')=='appear':
     if path in art:matched.add(path)
     else:missing[path]+=1
    if obj.get('visible')=='hide':items.pop(path,None)
    elif path in art and obj.get('visible')=='appear':
     items[path]=[art[path],number(obj.get('posX',0)),number(obj.get('posY',0))]
   cues=[e.get('voiceFull') or e.get('voice')]
   for c in e.get('chara') or []:
    if not isinstance(c,dict):continue
    cues.append(c.get('voiceFull') or c.get('voice'))
    mid=c.get('id')
    if not isinstance(mid,int):continue
    if c.get('effect')=='fadeout':
     actors={k:v for k,v in actors.items() if v!=mid}
     states.pop(mid,None);continue
    if c.get('pos') in (0,1,2):
     actors={k:v for k,v in actors.items() if v!=mid}
     actors[c['pos']]=mid
     used.add(str(mid))
    if mid not in actors.values():continue
    face,motion=states.get(mid,(-1,-1))
    if 'face' in c:
     match=re.search(r'mtn_ex_(\d+)',str(c['face']))
     if match:face=int(match[1])
    if 'motion' in c:motion=number(c['motion'])
    states[mid]=face,motion
   cues=list(dict.fromkeys(v for v in cues if isinstance(v,str) and v.split('/')[-1].startswith('vo_')))
   for k,s in fields.items():
    if 'name'+s in e:names[s]=str(e['name'+s] or '')
   hasText=any(isinstance(e.get(k),str) and e[k].strip() for k in fields)
   if not hasText and not e.get('select') and not e.get('changeGroup'):
    # 无对白演出（armatureList 特效/自动推进/转场，113 项差集的主体）：
    # 保留帧与转场的空文本行，特效与计时由原生播放层处理（不引入新条目类型）
    if e.get('armatureList') is not None or e.get('autoTurnLast') is not None or transition:
     cast=[[slot,outfit(mid),*states.get(mid,(-1,-1))] for slot,mid in sorted(actors.items()) if outfit(mid)]
     frame=[cast,list(items.values())]
     line=['','',bg,None,None,cues]
     if transition or frame!=previous:
      line.append(frame);previous=frame
     if transition:line.append(transition);stats['transitions']+=1;transition=0
     lines.append(line)
     stats['presentation']+=1
    continue
   for k,s in fields.items():
    if not isinstance(e.get(k),str) or not e[k].strip():continue
    pos={'Left':0,'Center':1,'Right':2}.get(s.removeprefix('Av'))
    cast=[[slot,outfit(mid),*states.get(mid,(-1,-1))] for slot,mid in sorted(actors.items()) if outfit(mid)]
    frame=[cast,list(items.values())]
    line=[names.get(s,''),e[k],bg,actors.get(pos),pos,cues]
    if transition or frame!=previous:
     line.append(frame);previous=frame
    if transition:line.append(transition);stats['transitions']+=1;transition=0
    if any(str(x[1]) in extras for x in cast):
     extraUsed.update(x[1] for x in cast if str(x[1]) in extras)
     stats['extraLines']+=1
    if bg.startswith('#'):stats['extraBgLines']+=1
    if cast:stats['liveLines']+=1
    if len(cast)>1:stats['multi']+=1
    if items:
     stats['artLines']+=1
     if any(isinstance(v[0],int) for v in items.values()):stats['externalLines']+=1
    lines.append(line)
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

audit=dict(stats=stats,models=len(models),extraModels=len(extras),extraUsed=len(extraUsed),externalBackgrounds=len(extBGUsed),exact=len((models|extras)&used),fallback=sorted(k for k in used-models-extras if outfit(k)),unavailable=sorted(k for k in used if not outfit(k)),missingBackgrounds=dict(missingBG.most_common()),imageMatches=len(matched),missingImages=dict(missing.most_common()))
Path('coverage.json').write_text(json.dumps(audit,ensure_ascii=False,indent=1))
