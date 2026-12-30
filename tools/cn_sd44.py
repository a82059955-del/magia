"""CN js_update_v2 SD sets missing from JS101. Keep native CN effect binaries."""
import gzip, hashlib, json, plistlib, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]/'original/cn-offline/SD44.zip'
DIR = 'resource/image_native/mini/anime_v2/'
FORMS = ['405100','405200','405300','405100_m','405100_d']
SHA = 'ca8a41f0daacf27de44fef8e92c2090e4d1c8bf4003c81f2e8e2fed702e8d9de'

def collect(source):
    if hashlib.sha256(Path(source).read_bytes()).hexdigest()!='26a5c951bcda0261ef4211888abdd7a2d719fe12cd77fb523ae293e7a2a641ec':
        raise ValueError('Unexpected cn_js_update_v2.zip')
    with zipfile.ZipFile(source) as src, zipfile.ZipFile(ROOT,'w') as out:
        for form in FORMS:
            stem='mini_'+form+'_r'
            names=[stem+'.ExportJson.gz']
            for i in range(2 if form=='405100_d' else 1):
                names.extend([stem+str(i)+ext for ext in ('.plist','.png')])
            for name in names:
                out.writestr(zipfile.ZipInfo(name),src.read('madomagi/'+DIR+name),zipfile.ZIP_DEFLATED)
    print(hashlib.sha256(ROOT.read_bytes()).hexdigest())

def sd44(dest=None):
    if hashlib.sha256(ROOT.read_bytes()).hexdigest()!=SHA:raise ValueError('SD44 archive mismatch')
    records={}
    with zipfile.ZipFile(ROOT) as z:
        for form in FORMS:
            stem='mini_'+form+'_r'
            gz=z.read(stem+'.ExportJson.gz')
            raw=gzip.decompress(gz).rstrip(b'\0')
            spec=json.loads(raw)
            if spec['armature_data'][0]['name']!=stem or not spec['animation_data'][0]['mov_data']:
                raise ValueError(stem)
            files={stem+'.ExportJson':raw,stem+'.ExportJson.gz':gz}
            frames=set()
            for i,page in enumerate(spec['config_file_path']):
                png=stem+str(i)+'.png'
                if page!=stem+str(i)+'.plist':raise ValueError(page)
                files[page]=z.read(page)
                files[png]=z.read(png)
                atlas=plistlib.loads(files[page])
                if atlas['metadata']['textureFileName']!=png or not files[png].startswith(b'\x89PNG\r\n\x1a\n'):
                    raise ValueError(png)
                frames.update(atlas['frames'])
            if any(t['name']+'.png' not in frames for t in spec['texture_data']):raise ValueError(stem+' atlas')
            for name,data in files.items():
                key=DIR+name
                records[key]=dict(bytes=len(data),sha=hashlib.sha256(data).hexdigest(),layer='CN-SD44',policy='delta',prior=[])
                if dest is not None:
                    path=Path(dest)/key
                    path.parent.mkdir(exist_ok=True,parents=True)
                    with path.open('xb') as f:f.write(data)
    if len(records)!=22:raise ValueError('Incomplete SD44')
    return records

if __name__=='__main__':collect(sys.argv[1])

def native44(app_prefix):
    # CN can resolve directly from the app before consulting writable aliases.
    return {app_prefix+key.replace('/anime_v2/','/'+folder+'/'):key
            for key in sd44() for folder in ('anime','anime_v2')}

def verify_native44(z,app_prefix):
    records=sd44()
    for path,key in native44(app_prefix).items():
        if hashlib.sha256(z.read(path)).hexdigest()!=records[key]['sha']:
            raise ValueError('Native SD44 mismatch '+path)
