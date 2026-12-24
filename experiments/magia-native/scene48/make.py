"""Build an isolated local demo from the CN client and optionally Build 47 Preview."""
import base64,json,plistlib,sys,zipfile
from pathlib import Path
here=Path(__file__).resolve().parent
out=Path(sys.argv[2])
out.mkdir(exist_ok=True)
z=zipfile.ZipFile(sys.argv[1])
prefix,=[p[:-10] for p in z.namelist() if p.endswith('.app/Info.plist') and p.count('/')==2]
def read(p):return z.read(prefix+'resource/image_native/'+p)
def png(p):return 'data:image/png;base64,'+base64.b64encode(read(p+'.png')).decode()
def model(stem):
    p='mini/anime/mini_'+stem
    m=json.loads(read(p+'.ExportJson'))
    bones=m['armature_data'][0]['bone_data']
    clips={v['name']:v for v in m['animation_data'][0]['mov_data'] if v['name'] in ['wait','stance','attack_in','attackv_in','attackh_in','damage']}
    return dict(bones=bones,clips=clips,frames=plistlib.loads(read(p+'0.plist'))['frames'],img=png(p+'0'))
scene=json.loads(read('scene/quest/prologueBattle1.json'))
wave=scene['waveList'][0]
assets=dict(hero=model('200100_r'),foe=model('740000_l'),bg=png('bg/quest/bg_quest_'+str(wave['field'])),portrait=png('card/image/card_20014_f'),
    enemies=[dict(pos=e['pos'],align=e['align']) for e in wave['enemyList']],
    hands=[[h['type'+str(i)] for i in range(5)] for h in scene['naviWaveList'][0]['openDisk']])
html=(here/'scene.html').read_text(encoding='utf8').replace('/*ASSETS*/',json.dumps(assets,separators=(',',':')))
(out/'Magia-Scene01.html').write_bytes(html.encode('utf8'))

if len(sys.argv)>3:
    source=zipfile.ZipFile(sys.argv[3])
    app='Payload/Magia.app/'
    info=plistlib.loads(source.read(app+'Info.plist'))
    if (info['CFBundleIdentifier'],info['CFBundleVersion'])!=('local.kamihama.notebook.preview45','47'):
        raise ValueError('Expected unsigned Build 47 Preview')
    info.update(CFBundleDisplayName='Magia 演练',CFBundleVersion='48',
        CFBundleShortVersionString='0.10.0',CFBundleIdentifier='local.kamihama.notebook.scene48',
        UIFileSharingEnabled=False,LSSupportsOpeningDocumentsInPlace=False)
    with zipfile.ZipFile(out/'Magia-0.10.0-48-Scene.ipa','w',zipfile.ZIP_DEFLATED) as dest:
        for entry in source.infolist():
            key=entry.filename.removeprefix(app)
            if key in ('LICENSE','LICENSE.additional-terms','THIRD-PARTY-NOTICES.md','Magia') or key.startswith('AppIcon'):
                dest.writestr(entry,source.read(entry))
        dest.writestr(app+'Info.plist',plistlib.dumps(info))
        dest.writestr(app+'www/magica/launcher.html',html.encode())
        dest.writestr(app+'www/magica/index.html','<meta http-equiv="refresh" content="0;url=launcher.html">')
