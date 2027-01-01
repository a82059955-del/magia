"""Validate the data volumes and stage an immutable, offline resource plan."""
import gzip
from cn_sd44 import sd44
from cn_general50 import update_plan
from cn_caption_data7114 import stage_native_groups
from cn_split51 import external_update51
import hashlib
import json
import os
import re
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]/'original/cn-offline/Resources43'

def digest(data):
    return hashlib.sha256(data).hexdigest()

def valid_path(path):
    return (len(path)<400 and path.startswith(('resource/', 'package/')) and
            re.fullmatch(r'[a-zA-Z0-9_./-]+',path) and '/.' not in path and '//' not in path and '..' not in path and
            path.rsplit('.',1)[-1] in {'json','jpg','png','plist','ExportJson','gz','vfxj','vfxt','vfxb','txt'})

def voices43(dest, files):
    # Physical recording keys agree between the Android reference and the iOS
    # inventory. Never substitute by suffix or between different characters.
    with gzip.open(ROOT.parent/'VoiceKeys43.json.gz','rt') as source:
        recorded=set(json.load(source))
    if len(recorded)!=21307:raise ValueError('invalid physical cue table')
    folder=dest/'resource/scenario/json/general'
    aliases={}
    unavailable=set()
    def actors(data):
        for group,rows in data['story'].items():
            for row in rows:
                for actor in row.get('chara',[]):
                    if actor.get('voice','').startswith('vo_char_'):
                        yield group,actor
    for path in sorted(folder.glob('*.json')):
        data=json.loads(path.read_bytes())
        standard=folder/(path.stem[:4]+'00.json')
        base=dict(((g,a['voice']),a) for g,a in actors(json.loads(standard.read_bytes()))) if standard.exists() else {}
        edited=False
        for group,actor in actors(data):
            cue=actor['voice']
            if cue in recorded:continue
            unavailable.add(cue)
            match=re.fullmatch(r'vo_char_([0-9]{4})_([0-9]{2})_([0-9]{2,3})',cue)
            if not match or match[2]=='00' or match[1]+match[2]!=path.stem:continue
            key='vo_char_'+match[1]+'_00_'+match[3]
            original=base.get((group,key))
            if not original or key not in recorded:continue
            if str(actor.get('id'))!=path.stem or str(original.get('id'))!=standard.stem:continue
            text=actor.get('textHome')
            if text and text!=original.get('textHome'):continue
            actor['voice']=key
            aliases[cue]=key
            edited=True
        if edited:
            row=files[path.relative_to(dest).as_posix()]
            row['prior'].append(row['sha'])
            raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
            path.write_bytes(raw)
            row.update(bytes=len(raw),sha=digest(raw))
    return aliases, sorted(unavailable-set(aliases))

def stage43(web, root=ROOT, *, snapshot=None):
    dest=Path(web)/'updates43'
    dest.mkdir(parents=True,exist_ok=False)
    raw_index=(root/'index.json').read_bytes()
    manifest=json.loads(raw_index)
    index_id=digest(raw_index)
    files=manifest['files']
    seen=set()
    for name,expected in manifest['parts'].items():
        if not re.fullmatch(r'data-[0-9]{3}\.zip',name):raise ValueError(name)
        volume=root/name
        reuse=False
        if snapshot is not None:
            reuse=snapshot.verified_volume(volume,index_id,expected)
        elif digest(volume.read_bytes())!=expected:
            raise ValueError('V43 corrupt volume '+name)
        with ZipFile(volume) as z:
            for item in z.infolist():
                path=item.filename
                if not valid_path(path) or path in seen or path not in files:raise ValueError(path)
                seen.add(path)
                row=files[path]
                if row['policy'] not in ('delta','known','exact','missing','motion'):raise ValueError(path)
                if reuse and external_update51(path,row):
                    if item.file_size!=row['bytes']:raise ValueError('V43 length mismatch '+path)
                    snapshot.omitted_updates[path]=(row['sha'],row['bytes'])
                    continue
                data=z.read(item)
                if len(data)!=row['bytes'] or digest(data)!=row['sha']:raise ValueError(path)
                target=dest/path
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(data)
    if seen!=files.keys() or len(seen)!=2821:raise ValueError('V43 incomplete payload')
    if snapshot and snapshot.omitted_updates:
        print('V55.1 external update files skipped',len(snapshot.omitted_updates))
    update_plan(files, dest)
    files.update(sd44(dest))
    aliases,unavailable=voices43(dest,files)
    (dest/'voice-report.json').write_text(json.dumps({'aliases':aliases,'unavailable':unavailable},sort_keys=True))
    webroot=Path(web)/'www/magica/talk'
    with (webroot/'lines.js').open('a',encoding='utf8') as f:
        models=sorted({key.split('/')[3] for key in files if key.startswith('resource/image_native/live2d_v4/') and key.endswith('/model.model3.json')})
        f.write('\n;window.mgPatchedModels43=new Set('+json.dumps(models)+');\n')
        f.write('\n;window.mgVoiceAliases43='+json.dumps(aliases,sort_keys=True)+';\n')
    for model in {key[8:12]+key[13:15] for key in aliases}:
        name=model+'.json'
        (webroot/'general42'/name).write_bytes((dest/'resource/scenario/json/general'/name).read_bytes())
    stage_native_groups(webroot)
    gaps = os.environ.get('MG_VOICE_GAPS_TSV')
    if gaps and (webroot.parent / 'master.bin').is_file():
        from audit_cn_captions7114 import audit
        audit(webroot.parent, Path(gaps).expanduser())
    print('V43 same-group costume aliases',len(aliases),'unrecorded',len(unavailable))
    raw=json.dumps(files,sort_keys=True,separators=(',',':')).encode()
    (dest/'plan.json').write_bytes(raw)
    print('V43',len(files),'verified resources',digest(raw))

def verify43(ipa,prefix):
    base=prefix.split('/www/')[0]+'/updates43/'
    plan=json.loads(ipa.read(base+'plan.json'))
    manifest=prefix.split('/www/')[0]+'/resources51.json'
    removed=json.loads(ipa.read(manifest))['updates'] if manifest in ipa.NameToInfo else {}
    if not removed.keys()<=plan.keys():raise ValueError('Unknown V51 update')
    expected=json.loads((ROOT/'index.json').read_bytes())['files']
    update_plan(expected)
    expected.update(sd44())
    if set(plan)!=set(expected):raise ValueError('V43 plan mismatch')
    for key,original in expected.items():
        if original['layer']=='JS102' and (original!=plan[key] or
                ipa.read(base+key)!=ipa.read(prefix+'talk/general42/'+Path(key).name)):
            raise ValueError('JS102 web/native mismatch '+key)
        if original!=plan[key] and not (key.startswith('resource/scenario/json/general/') and
                original['sha'] in plan[key]['prior'] and ipa.read(base+key)==ipa.read(prefix+'talk/general42/'+Path(key).name)):
            raise ValueError('V43 unexpected edit '+key)
    for path,row in plan.items():
        if path in removed:
            claim=removed[path]
            if (row['layer'] not in ('JS101','Pack68','shared-localization') or
                    row['policy'] not in ('known','delta') or base+path in ipa.NameToInfo or
                    path.startswith('resource/scenario/json/general/') or
                    any(row[k]!=claim[k] for k in ('sha','bytes'))):
                raise ValueError('Bad external resource '+path)
            continue
        if digest(ipa.read(base+path))!=row['sha']:raise ValueError('V43 data mismatch '+path)
