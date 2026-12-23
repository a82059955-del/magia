"""Build the 0.9.1 (28) compatibility IPA using existing, unsigned release archives."""
from pathlib import Path
import hashlib,plistlib,shutil,subprocess,sys,tempfile,zipfile

HOST='2ebaf9d09013a30262266f8e365692a15cf29694245b7061434591ed4ed487b9'
ROOT='Payload/Magia.app/'
WEB=ROOT+'www/magica/'

def build(folder):
    old=folder/'Magia-0.9.0-unsigned.ipa'
    base=folder/'Magia-0.9.1-unsigned.ipa'
    target=folder/'Magia-0.9.1-28-unsigned.ipa'
    with tempfile.TemporaryDirectory(dir=folder) as scratch, zipfile.ZipFile(old) as original, zipfile.ZipFile(base) as app:
        tmp=Path(scratch)
        out=tmp/target.name
        host=original.read(ROOT+'Magia')
        assert hashlib.sha256(host).hexdigest()==HOST
        info=plistlib.loads(app.read(ROOT+'Info.plist'))
        assert info['CFBundleVersion']=='25' and info['CFBundleIdentifier']=='local.kamihama.notebook'
        info['CFBundleVersion']='28'
        launcher=original.read(ROOT+'index.html').replace(b'0.9.0','0.9.1 · 28'.encode())
        entry=app.read(WEB+'entry.js')
        # The stable host lets gameplay query pack status, but only the gallery may read pack data.
        hook=b'async function ready(key){'
        assert entry.count(hook)==1
        entry=entry.replace(hook,hook+b"\n  if(key==='4'||key==='5')return false")
        edits={ROOT+'Magia':host,ROOT+'Info.plist':plistlib.dumps(info),ROOT+'index.html':launcher,
               WEB+'collection.js':original.read(WEB+'collection.js'),WEB+'entry.js':entry}
        for name,data in edits.items():
            dest=tmp/name
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(data)
            dest.chmod(0o755 if name==ROOT+'Magia' else 0o644)
        shutil.copyfile(base,out)
        subprocess.run(['zip','-q',out.name,*edits],cwd=tmp,check=True)
        with zipfile.ZipFile(out) as z:
            assert z.testzip() is None
            assert len(z.infolist())==len(set(z.namelist()))==len(app.infolist())
            assert z.getinfo(ROOT+'Magia').external_attr>>16 & 0o111
            for name,data in edits.items():assert z.read(name)==data
            for item in app.infolist():
                if item.filename not in edits:assert z.getinfo(item.filename).CRC==item.CRC
            for key in (b'magia-start://open',b'magia-start://collection'):
                assert key in host and key in launcher
            for page in ['index.html','collection.html']:
                assert z.getinfo(WEB+page).file_size
            for js in ['collection.js','entry.js']:
                subprocess.run(['node','--check'],input=z.read(WEB+js),check=True)
        out.replace(target)
        print(target,target.stat().st_size)
if __name__=='__main__':build(Path(sys.argv[1]).resolve())
