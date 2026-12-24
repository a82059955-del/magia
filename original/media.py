"""Compare unique scenario cues to filenames, without decoding or modifying any media."""
from check import root,packs,locate
from pathlib import Path
from collections import defaultdict
import json, re, zipfile
archives=packs()
found=defaultdict(list)
for path in archives[11:15]:
    with zipfile.ZipFile(path) as z:
        for k in z.namelist():
            if k.endswith(('_hca.hca','.usm')):
                key=k.split('/sound_native/')[-1].removesuffix('_hca.hca') if k.endswith('.hca') else Path(k).name
                found[key].append((path.name,k))
cues=defaultdict(set)
pattern=re.compile(rb'"(voiceFull|voiceFullAuto|voice|movie|bgm|se)"\s*:\s*"([^"]+)"')
with zipfile.ZipFile(archives[0]) as z:
    for k in z.namelist():
        if not k.endswith('.json'): continue
        for field,value in pattern.findall(z.read(k)):
            field,value=field.decode(),value.decode()
            if value in ('stop','off','none',''):continue
            if field in ('bgm','voice','se') and '/' not in value:
                value=field+'/'+value
            cues[field].add(value)
with zipfile.ZipFile(locate('*.apk')) as apk:
    bank='assets/resource/sound_native/se/magireco.acb'
    data=apk.read(bank)
    for cue in cues['se']:
        if cue[3:].encode()+b'\x00' in data:
            found[cue].append((Path(apk.filename).name,bank))
report={}
for field,keys in cues.items():
    missing=sorted(keys-found.keys())
    report[field]=dict(unique=len(keys),matched=len(keys)-len(missing),unresolved=len(missing))
    print(field,report[field],missing[:3])
(root/'media-report.json').write_text(json.dumps(report,indent=2))
Path('media-index.json').write_text(json.dumps(found,separators=(',',':')))
