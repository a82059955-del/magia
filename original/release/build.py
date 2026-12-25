"""Extract a reusable, host-free asset set once, then assemble an unsigned IPA."""
import hashlib, json, plistlib, subprocess, sys, zipfile, os
from pathlib import Path
from patch import (bind_engine, patch_quest101, patch_home, patch_collection,
                   patch_consent, patch_music, patch_voice)

HERE = Path(__file__).resolve().parent
V = json.loads((HERE/'version.json').read_text())
ROOT = 'Payload/Magia.app/'
WEB = 'www/magica/'

def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()

def extract(ipa, dest):
    if digest(ipa) != V['base']:
        raise ValueError('Expected the original Build 46 preview')
    with zipfile.ZipFile(ipa) as src, zipfile.ZipFile(dest, 'x', zipfile.ZIP_DEFLATED,compresslevel=1) as out:
        for key in sorted(src.namelist()):
            path = key.removeprefix(ROOT)
            if path in ('Info.plist','Magia') or path.startswith('_CodeSignature/'):
                continue
            out.writestr(zipfile.ZipInfo(path,(2026,1,1,0,0,0)),src.read(key),zipfile.ZIP_DEFLATED,1)
    print(digest(dest))

def once(s, old, new):
    if s.count(old)!=1:
        raise ValueError('Unexpected template: '+old)
    return s.replace(old,new)

def transform(name, data, channel):
    if name==WEB+'engine.js':
        s=data.decode().replace('\r\n','\n')
        code=(HERE/'profiles_ui.js').read_text(encoding='utf8')
        if channel=='lab':
            code=(HERE/'lab.js').read_text(encoding='utf8')+'\n'+code.replace(' const fail=', ' io=labStorage(io)\n const fail=').replace('导出的 JSON 在「文件」→「我的 iPhone / iPad」→ Magia。','独立测试版仅提供文本导出，所有档案合计上限 40 MB。')
        s=once(s,'async function connectStorage()',code+'\nasync function connectStorage()')
        s=once(s,' const io=await connectStorage()',""" const profiles=await profileStore(P,catalog,await connectStorage())
 const io=profiles.gameIO""")
        s=once(s,' const session=await setupGame(P,S,catalog)',""" if(location.search==='?profiles')return manageProfiles(await profileStore(P,catalog,await connectStorage()))
 const session=await setupGame(P,S,catalog)""")
        s=bind_engine(s)
        return s.encode()
    if name==WEB+'entry.js':
        s=patch_quest101(data.decode().replace('\r\n','\n'))
        s=patch_home(s)
        return s.encode()
    if name==WEB+'collection.js':
        return patch_collection(data.decode().replace('\r\n','\n')).encode()
    if name==WEB+'js/etc/ConsentRules.js':
        return patch_consent(data.decode().replace('\r\n','\n')).encode()
    if name==WEB+'music/player.js':
        return patch_music(data)
    if name==WEB+'talk/voice.js':
        return patch_voice(data.decode().replace('\r\n','\n')).encode()
    if name==WEB+'launcher.html':
        tag='独立测试' if channel=='lab' else '预览' if channel=='preview' else '标准'
        s=once(data.decode(),'离线测试版 · 0.9.16 · 46 Rebuilt · 2bd8742',f"{tag} · {V['version']} · {V['build']}")
        s=once(s,'<p id="hint">测试包独立存档','<a href="./index.html?profiles">档案管理</a><p id="hint">每份档案独立保存')
        return s.encode()
    return data

def build(assets,host,channel,dest):
    if channel not in ('standard','preview','lab') or dest.exists():
        raise ValueError('Choose lab, preview or standard and a new output filename')
    binary=host.read_bytes()
    if not binary.startswith(bytes.fromhex('cffaedfe0c000001')) or not all(x in binary for x in (b'magiaSaves',b'magiaPacks',b'magiaVoice',b'profiles',b'export')):
        raise ValueError('Expected an updated ARM64 player')
    if channel=='lab':
        if digest(host)!=V['labHost']:
            raise ValueError('Use the pinned lab host')
    elif b'auto|backup' not in binary:
        raise ValueError('Independent native slots required')
    info=dict(CFBundleName='Magia',CFBundleDisplayName='Magia',CFBundleExecutable='Magia',
        CFBundleIdentifier=V[channel],CFBundleVersion=str(V['build']),CFBundleShortVersionString=V['version'],
        CFBundlePackageType='APPL',CFBundleInfoDictionaryVersion='6.0',MinimumOSVersion='16.0',
        UISupportedInterfaceOrientations=['UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight'],
        UIDeviceFamily=[1,2],UIRequiresFullScreen=True,UILaunchScreen={},LSRequiresIPhoneOS=True,
        UIFileSharingEnabled=True,LSSupportsOpeningDocumentsInPlace=True,
        NSAppTransportSecurity={'NSAllowsLocalNetworking':True},CFBundleSupportedPlatforms=['iPhoneOS'],
        UIRequiredDeviceCapabilities=['arm64'])
    for suffix,icons in [('', ['AppIcon60']),('~ipad',['AppIcon76','AppIcon83.5'])]:
        info['CFBundleIcons'+suffix]={'CFBundlePrimaryIcon':{'CFBundleIconFiles':icons}}
    tmp=dest.with_suffix('.ipa.partial')
    with zipfile.ZipFile(assets) as src:
        manifest=hashlib.sha256()
        with zipfile.ZipFile(tmp,'x',zipfile.ZIP_DEFLATED,compresslevel=1) as out:
            for name in sorted(src.namelist()):
                data=src.read(name)
                manifest.update(name.encode()+b'\0'+hashlib.sha256(data).digest())
                patched=transform(name,data,channel)
                if patched!=data and name.endswith('.js'):
                    r=subprocess.run(['node','--check'],input=patched,capture_output=True)
                    if r.returncode: raise ValueError((name, r.stderr[-460:]))
                out.writestr(ROOT+name,patched)
            out.writestr(ROOT+'Info.plist',plistlib.dumps(info))
            out.writestr(ROOT+'magireco.acf',(HERE/'magireco.acf').read_bytes())
            exe=zipfile.ZipInfo(ROOT+'Magia')
            exe.create_system=3
            exe.external_attr=0o100755<<16
            out.writestr(exe,binary)
    if manifest.hexdigest()!=V['assets']:
        tmp.unlink()
        raise ValueError('Wrong resource set')
    with zipfile.ZipFile(tmp) as z:
        if z.testzip() or z.read(ROOT+'Magia')!=binary:
            raise ValueError('Incomplete IPA')
    os.replace(tmp,dest)
    print(dest,digest(dest))

if __name__=='__main__':
    if sys.argv[1]=='extract':
        extract(Path(sys.argv[2]),Path(sys.argv[3]))
    else:
        build(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3],Path(sys.argv[4]))
