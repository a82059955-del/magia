"""Run from tools with Python 3. Exercise staging without an IPA or iOS SDK."""
import hashlib
import json
from pathlib import Path
import tempfile
import zipfile
from cn_general42 import stage_general42
from cn_general50 import ARCHIVE, PREFIX, read_overlay
from cn_resources43 import stage43,verify43,valid_path

def check_js102(root, files):
    source=(root/'talk/lines.js').read_text('utf8')
    lines,_=json.JSONDecoder().raw_decode(source.split('window.mgLines=',1)[1])
    assert lines['vo_char_1042_00_03']==['untouched']
    assert lines['vo_char_1121_00_951']!=lines['vo_char_1121_00_51']
    fresh=replaced=old_groups=new_groups=0
    with zipfile.ZipFile(ARCHIVE) as old:
        for name,data in read_overlay().items():
            row=files[PREFIX+name]
            assert row['layer']=='JS102' and row['policy']=='delta'
            assert row['sha']==hashlib.sha256(data).hexdigest()
            if name in old.NameToInfo:
                replaced+=1
                assert hashlib.sha256(old.read(name)).hexdigest() in row['prior']
            else:
                fresh+=1
            if name[:6] not in ('111800','112100','112500','113300'):
                continue
            before=json.loads(old.read(name))['story']
            for group,frames in json.loads(data)['story'].items():
                if before.get(group)==frames:
                    continue
                if group in before:old_groups+=1
                else:new_groups+=1
                actor=frames[0]['chara'][0]
                assert lines[actor['voice']][0]==actor['textHome']
    assert (fresh,replaced,old_groups,new_groups)==(8,29,11,47)

def test43():
    assert not any(valid_path(path) for path in ('resource/../a.png','resource/.x/foo.json',
        '/resource/a.png','resource/image_web/b.js','magica/db.json','resource/x.dylib'))
    with tempfile.TemporaryDirectory() as td:
        web=Path(td)/'offline-web'
        root=web/'www/magica'
        (root/'talk').mkdir(parents=True)
        (root/'talk/lines.js').write_text('window.mgLines={"vo_char_1121_00_951":["stale"],"vo_char_1042_00_03":["untouched"]};')
        stage_general42(root)
        stage43(web)
        output=web/'updates43'
        files=json.loads((output/'plan.json').read_bytes())
        assert len(files)==2851
        assert sum(row['layer']=='JS102' for row in files.values())==37
        check_js102(root,files)
        assert sum(row['layer']=='CN-SD44' for row in files.values())==22
        general=output/'resource/scenario/json/general'
        for p in general.glob('*.json'):
            assert p.read_bytes()==(root/'talk/general42'/p.name).read_bytes()
        report=json.loads((output/'voice-report.json').read_bytes())
        assert len(report['aliases'])==41 and len(report['unavailable'])==46
        for k,v in report['aliases'].items():
            assert k[:13]==v[:13] and k[15:]==v[15:] and v[13:15]=='00'
            data=(general/(k[8:12]+k[13:15]+'.json')).read_text()
            assert k not in data and v in data
        assert len([k for k in files if files[k]['layer']=='nanoha-native'])==14
        assert files['resource/image_native/mini/anime_v2/mini_405200_d_r0.png']['bytes']==561196
        model=output/'resource/image_native/live2d_v4/403200'
        assert (model/'mtn/motion_000.motion3.json').stat().st_size==6147
        assert 'motion_000.motion3.json' in (model/'model.model3.json').read_text()
        assert sum('/scenario/json/adv/' in k for k in files)>=719
        dest=Path(td)/'fixture.ipa'
        prefix='Payload/Test.app/offline-web/www/magica/'
        with zipfile.ZipFile(dest,'w') as z:
            for p in web.rglob('*'):
                if p.is_file():z.write(p,'Payload/Test.app/'+p.relative_to(td).as_posix())
            from cn_sd44 import native44,verify_native44
            for path,key in native44('Payload/Test.app/').items():
                z.write(output/key,path)
        with zipfile.ZipFile(dest) as z:
            verify43(z,prefix)
            verify_native44(z,'Payload/Test.app/')
        print('V43 fixture verified')
if __name__=='__main__':test43()
