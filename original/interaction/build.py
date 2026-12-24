from pathlib import Path
import json,zipfile,shutil,re,hashlib
here=Path(__file__).resolve().parent
def install(dest,scenario,images):
    base=dest/'talk';base.mkdir(exist_ok=True)
    lines={}
    ids={r['id'] for r in json.loads((dest/'collection/list.json').read_text()) if r['name']}
    with zipfile.ZipFile(scenario) as z:
        for k in z.namelist():
            if '/general/' not in k or not k.endswith('.json'):continue
            for events in json.loads(z.read(k).decode('utf-8-sig')).get('story',{}).values():
                for e in events:
                    for c in e.get('chara',[]):
                        v=c.get('voice','')
                        if v[8:12] in ids and re.fullmatch(r'vo_char_\d{4}_\d{2}_\d{2}',v) and c.get('textHome'):
                            lines[v]=[c['textHome'],c.get('face','').replace('.exp.json','.exp3.json'),c.get('motion',0)]
    print(len(lines),len({v[8:12] for v in lines}),ids-{v[8:12] for v in lines})
    (base/'lines.js').write_text('window.mgLines='+json.dumps(lines,ensure_ascii=False,separators=(',',':'))+';\n')
    with zipfile.ZipFile(images) as z:
        for i in [11011,11012,11013,11021,11022,11023,11041,11042,11043,11051,11052,11053,11061,11062,11063,11071,11072,11073]:
            (base/f'{i}.jpg').write_bytes(z.read(f'madomagi/resource/image_native/bg/story/bg_adv_{i}.jpg'))
    shutil.copy(here/'talk.js',base/'talk.js')
    for target in ('index.html','collection.html'):
        p=dest/target;s=p.read_text()
        if 'talk/talk.js' not in s:p.write_text(s.replace('<script src=', '<script src="talk/lines.js"></script><script src="talk/talk.js"></script><script src=',1))
if __name__=='__main__':install(here.parent/'ios/build/Payload/Magia.app/www/magica','bases/cn_scenario_update.zip','bases/cn_base_04.zip')
