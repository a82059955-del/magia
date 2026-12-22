from pathlib import Path
import zipfile,shutil,json
def include_home(dest,models,cards,ids,vendor=Path('Vendor')):
    root=Path(__file__).parent
    base=dest/'home'
    base.mkdir(parents=True,exist_ok=True)
    shutil.copytree(vendor,base/'vendor',dirs_exist_ok=True)
    with zipfile.ZipFile(cards) as z:
        (base/'portrait.png').write_bytes(z.read('madomagi/resource/image_native/card/image/card_10145_m.png'))
    with zipfile.ZipFile(models) as z:
        available=[]
        for k in z.namelist():
            if not k.endswith('/model.model3.json'):continue
            path,ident,_=k.rsplit('/',2)
            if not (ident.isdigit() and ident[:-2] in ids): continue
            data=json.loads(z.read(k))
            refs=data['FileReferences']
            prefix=path+'/'+ident+'/'
            if not all(prefix+f in z.NameToInfo for f in [refs["Moc"],*refs["Textures"]]):continue
            available.append(ident)
            moves=[m for items in refs.get('Motions',{}).values() for m in items if prefix+m['File'] in z.NameToInfo]
            refs['Motions']={'Idle':moves[:1],'Tap':moves[1:]}
            refs['Expressions']=[e for e in refs.get('Expressions',[]) if prefix+e['File'] in z.NameToInfo]
            refs.pop('DisplayInfo',None)
            names=[refs['Moc'],*refs['Textures'],refs.get('Pose'),refs.get('Physics')]+[m['File'] for m in moves+refs['Expressions']]
            for name in set(filter(None,names)):
                out=base/ident/name
                assert (base/ident).resolve() in out.resolve().parents
                out.parent.mkdir(exist_ok=True,parents=True)
                out.write_bytes(z.read(prefix+name))
            (base/ident/'model.model3.json').write_text(json.dumps(data))
    assert '101450' in available
    (base/'models.js').write_text('window.magiaModels='+json.dumps(sorted(available))+';')
    print('home models',available)
