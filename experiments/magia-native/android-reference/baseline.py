"""Read Android 1.8.5 artifacts. No APK installation or network access."""
from pathlib import Path
import json, sys, io, plistlib, re, hashlib
from zipfile import ZipFile

folder=Path(sys.argv[1])
apk=ZipFile(folder/'magireco-legacy-client-1.8.5-b1713001087.apk')
base=ZipFile(folder/'cn_base_02.zip')
web=ZipFile(folder/'cn_js_update_v2.zip')
pack=ZipFile(folder/'magia-1.8.0-b1713001077-Pack68-import.zip')
patch=ZipFile(io.BytesIO(pack.read('cn_offline_delta.zip')))
quests='madomagi/resource/image_native/scene/quest/'
scene=json.loads(base.read(quests+'prologueBattle1.json'))
wave,=scene['naviWaveList']
guide=json.loads(base.read(quests+'anime/prologue10.ExportJson'))
sheet=plistlib.loads(base.read(quests+'anime/prologue100.plist'))['frames']
button=json.loads(apk.read('assets/package/quest/ui_button_disk/ui_button_disk.ExportJson'))
atlas=plistlib.loads(apk.read('assets/package/quest/quest_image0.plist'))['frames']
top=web.read('magica/js/top/TopPage.js').decode()
native=patch.read('magica/.cn_offline_pack18/frontend/js/_common/nativeCommand.js').decode()
def digest(f):return hashlib.sha256(Path(f.filename).read_bytes()).hexdigest()
def cues(clip):
    bones={b['name']:b['display_data'] for b in guide['armature_data'][0]['bone_data']}
    used=set()
    for track in clip['mov_bone_data']:
        frames=bones[track['name']]
        for f in track['frame_data']:
            if f.get('dI',-1)>=0:
                name=frames[f['dI']]['name']
                if name.startswith('m_'):used.add(name)
    return sorted(used)
clips={c['name']:c for c in guide['animation_data'][0]['mov_data']}
timeline=[]
for phase in ['naviPreview','naviMain']:
    for number,row in enumerate(wave[phase],1):
        item=dict(phase=phase,line=number,op=row['command'],sub=row['commandSub'],value=row.get('parameter'))
        if item['op']=='anime':
            clip=clips[item['value'].split(',')[0]]
            item['textFrames']=cues(clip)
            assert set(item['textFrames'])<=sheet.keys()
        timeline.append(item)
result=dict(apkSha256=digest(apk),field=scene['waveList'][0]['field'],
    hands=[[h['type'+str(i)] for i in range(5)] for h in wave['openDisk']],
    entry=dict(register='prologueRegister' in top,begin='startPrologue(' in top,
        code=int(re.search(r'SCENE_PUSH_PROLOGUE:(\d+)',native)[1])),
    questAtlasFrames=len(atlas),buttonMotions=[x['name'] for x in button['animation_data'][0]['mov_data']],
    timeline=timeline)
print(json.dumps(result,indent=2))
