"""Cross-check game event identifiers against original ZIP entry names, without decoding audio."""
import hashlib,json,zipfile,collections,subprocess
from pathlib import Path
here=Path(__file__).resolve().parent
channels={'voice':'voice','voiceFull':'fullvoice','bgm':'bgm','se':'surround','surround':'surround','jingle':'jingle'}
def refs(source):
    for field,category in channels.items():
        value=source.get(field)
        if not isinstance(value,str) or not value or value=='stop':continue
        yield field,category+'/'+value.removeprefix(category+'/').removesuffix('.hca').removesuffix('_hca')
def audit(scenario,packs,apk):
    expected={r['name']:r for r in json.loads((here.parent/'verified.json').read_text())}
    entries={}
    for n,p in enumerate(packs,1):
        p=Path(p)
        with p.open('rb') as f:
            if hashlib.file_digest(f,'sha256').hexdigest()!=expected[p.name]['sha256']:raise ValueError(p)
        with zipfile.ZipFile(p) as z:
            for item in z.infolist():
                if not item.filename.endswith('.hca') or not item.file_size:continue
                name=item.filename.removeprefix('madomagi/resource/sound_native/').removesuffix('.hca').removesuffix('_hca')
                entries.setdefault(name,[]).append((n,item.filename))
    with zipfile.ZipFile(apk) as client:
        acb=client.read('assets/resource/sound_native/se/magireco.acb')
        for file in client.namelist():
            if file.startswith('assets/resource/sound_native/bgm/') and file.endswith('.hca'):
                entries[file.removeprefix('assets/resource/sound_native/').removesuffix('.hca').removesuffix('_hca')]=[(0,file)]
    seen=collections.defaultdict(set)
    with zipfile.ZipFile(scenario) as z:
        for k in z.namelist():
            if not k.endswith('.json'):continue
            doc=json.loads(z.read(k).decode('utf-8-sig'))
            if not isinstance(doc,dict):continue
            story=doc.get('story',{})
            for group in (story.values() if isinstance(story,dict) else [story]):
                if not isinstance(group,list):continue
                for event in group:
                    if not isinstance(event,dict):continue
                    for source in [event,*(event.get('chara') or [])]:
                        if not isinstance(source,dict):continue
                        for field,name in refs(source):
                            if field=='se':
                                ident=name.split('/',1)[1]
                                if b'\0'+ident.encode()+b'\0' in acb:
                                    name='se/'+ident
                                    entries[name]=[(0,'magireco.acb')]
                                elif name not in entries:
                                    name='jingle/'+ident if 'jingle/'+ident in entries else 'se/'+ident
                            seen[field].add(name)
    report={key:{'references':len(names),'matched':len(names&entries.keys()),'missing':sorted(names-entries.keys())} for key,names in seen.items()}
    return entries,report
def install(dest,scenario,packs,reader,apk):
    banks=json.loads(subprocess.check_output(['node','-e',"""const c=require(process.argv[1])(process.argv[2])
    console.log(JSON.stringify(Object.fromEntries(Object.entries(c.tables.live2d).map(([k,v])=>[k.replace(':',''),v.voicePrefixNo]))))""",Path(reader).resolve(),dest/'master.bin']))
    entries,report=audit(scenario,packs,apk)
    base=dest/'talk'
    lines=json.loads((base/'lines.js').read_text().split('=',1)[1].strip()[:-1])
    mapping={k:entries['voice/'+k][0] for k in lines if 'voice/'+k in entries}
    report['home']={'references':len(lines),'matched':len(mapping),'missing':sorted(lines.keys()-mapping.keys())}
    (here/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    assert len(mapping)==7079
    payload={'banks':banks,'cues':mapping,'packs':[Path(p).name for p in packs]}
    (base/'cues.js').write_text('window.mgVoiceIndex='+json.dumps(payload,separators=(',',':'))+';\n')
    for target in ('index.html','collection.html'):
        p=dest/target;s=p.read_text()
        if 'talk/cues.js' not in s:p.write_text(s.replace('<script src="talk/talk.js">','<script src="talk/cues.js"></script><script src="talk/talk.js">'))
    print({k:(v['references'],v['matched']) for k,v in report.items()})
