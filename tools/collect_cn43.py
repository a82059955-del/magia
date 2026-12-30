"""Rebuild the data-only iOS projection from the reviewed offline Android releases."""
import hashlib, io, json, re, sys, zipfile
from collections import defaultdict
from pathlib import Path

SOURCES = {
    'JS101': ('cn_js_delta_v2.zip','f4c88901ec1ac41c38a7ef104a690834841f213f6d9a9ced094821dee4e05455'),
    'Pack68': ('cn_offline_delta.zip','c2ee87b438673b9e898f479d87adee9e2c56d506bc58ec40e604d724d1acfa26'),
    'APK185': (None,'923c36b41c545b218a06a33918f4c7c47e231488460a550969d1aab0c4179e44')
}
def sha(raw):
    return hashlib.sha256(raw).hexdigest()

def relative(name):
    return re.sub(r'^(?:madomagi/|magica/(?:\.cn_offline_pack1[78]/frontend/)?)','',name)

def collect(out, sources, previous):
    out.mkdir(parents=True,exist_ok=True)
    records, payloads, history = {}, {}, defaultdict(set)
    def put(name, data, layer, policy, known):
        key=relative(name)
        if not key.startswith(('resource/','package/')): return
        if not re.fullmatch('[a-zA-Z0-9_./-]+',key) or '..' in key: raise ValueError(key)
        digest=sha(data)
        old=records.get(key)
        if old:
            if policy=='missing': return
            if layer=='shared-localization' and old['sha'] not in known and old['sha']!=digest:
                raise ValueError('unknown localization source '+key)
            history[key].add(old['sha'])
        history[key].update(known)
        records[key]=dict(sha=digest,bytes=len(data),layer=layer,policy=policy)
        payloads[key]=data
    for (layer,(inner,expected)),path in zip(SOURCES.items(),sources):
        raw=zipfile.ZipFile(path).read(inner) if inner else Path(path).read_bytes()
        if sha(raw)!=expected: raise ValueError('unexpected '+layer)
        z=zipfile.ZipFile(io.BytesIO(raw))
        if inner:
            manifest=json.loads(zipfile.ZipFile(path).read('cn_js_delta_manifest_v2.json' if layer=='JS101' else 'cn_offline_delta_manifest.json'))
            if manifest.get('deletions'): raise ValueError('review deletions')
            for item in manifest['entries']:
                name=item['path']
                data=z.read(name)
                if sha(data)!=item['sha256'] or len(data)!=item['size']: raise ValueError(name)
                known=[x['sha256'] for x in item.get('preimages',[]) if 'sha256' in x]
                put(name,data,layer,'delta' if layer=='JS101' else 'known',known)
        else:
            for name in z.namelist():
                if not name.startswith('assets/magia/return-') or not name.endswith('.tsv'):continue
                for line in z.read(name).decode().splitlines():
                    cols=line.split('\t')
                    for field in cols[:2]:
                        if '/resource/' in field:history[relative(field)].update(re.findall('[0-9a-f]{64}',line))
            for group in ('recovered-resources','atlas-repair','nanoha-native','card10052','prologue-repair',
                          'font-char-repair','spfx-repair','matsuri-motion0','shared-localization'):
                base='assets/magia/'+('' if group=='shared-localization' else 'offline/')+group+'/'
                meta={}
                for suffix in ('manifest.json','logo-manifest.json'):
                    if base+suffix not in z.namelist(): continue
                    m=json.loads(z.read(base+suffix))
                    for item in m.get('files',[m]):meta[item['path']]=item
                for name in sorted(z.namelist()):
                    if not name.startswith(base+'files/') or '/resource/' not in name: continue
                    rel=name[len(base+'files/'):]
                    data=z.read(name)
                    item=meta.get(rel,{})
                    if item and sha(data)!=item['sha256']:raise ValueError(name)
                    policy={'recovered-resources':'missing','font-char-repair':'exact','prologue-repair':'exact',
                            'matsuri-motion0':'motion'}.get(group,'known')
                    put(rel,data,group,policy,item.get('acceptedBefore',[]))
    for path in previous:
        with zipfile.ZipFile(path) as z:
            for item in z.infolist():
                key=relative(item.filename)
                if key in records:history[key].add(sha(z.read(item)))
    for key,rec in records.items():
        rec['prior']=sorted(history[key]-{rec['sha']})
    # Individual, reproducible ZIP volumes. No JS, HTML, native code or save data.
    parts={}
    pack=None
    for key in sorted(payloads):
        if not pack or pack.fp.tell()+len(payloads[key])>7600000:
            if pack:pack.close()
            name='data-%03d.zip'%len(parts)
            parts[name]=None
            pack=zipfile.ZipFile(out/name,'w')
        pack.writestr(zipfile.ZipInfo(key),payloads[key],compress_type=zipfile.ZIP_DEFLATED,compresslevel=6)
    pack.close()
    for name in parts:parts[name]=sha((out/name).read_bytes())
    (out/'index.json').write_text(json.dumps(dict(sources=SOURCES,parts=parts,files=records),sort_keys=True,separators=(',',':')))
    print(len(records),len(parts))
if __name__=='__main__':
    if len(sys.argv)<5:sys.exit('collect_cn43.py OUTPUT JS101-import.zip Pack68-import.zip 1.8.5.apk [old archives...]')
    collect(Path(sys.argv[1]),sys.argv[2:5],sys.argv[5:])
