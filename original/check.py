from pathlib import Path
import hashlib, json, zipfile, collections
root = Path(__file__).resolve().parent
patterns = ['cn_scenario_update','cn_js_update_v2','cn_base_00_db','cn_base_01_json',
            *[f'cn_base_{i:02}' for i in range(2,7)], 'cn_magica_resource','cn_scenario_img',
            'cn_voice_01','cn_voice_02_done','movie','movie2','*JS101-import','cn_offline_update','*Pack68-import']
def locate(pattern):
    paths = [p for d in ('upload','bases') for p in Path(d).glob(pattern)]
    if len(paths)!=1: raise ValueError((pattern,paths))
    return paths[0]
def packs():
    return [locate(p+'.zip') for p in patterns]
if __name__=='__main__':
    report=[]
    for path,expected in zip(packs(),json.loads((root/'hashes.json').read_text()),strict=True):
        with path.open('rb') as f:
            digest=hashlib.file_digest(f,'sha256').hexdigest()
        if digest!=expected: raise ValueError(str(path))
        with zipfile.ZipFile(path) as archive:
            files=[x for x in archive.infolist() if not x.is_dir()]
            types=collections.Counter(Path(x.filename).suffix for x in files)
            report.append(dict(name=path.name,sha256=digest,bytes=path.stat().st_size,files=len(files),
                               hca=types['.hca'],usm=types['.usm']))
            print(path.name,'OK',flush=True)
    (root/'verified.json').write_text(json.dumps(report,indent=2))
