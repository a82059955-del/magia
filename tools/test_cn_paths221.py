"""Run with an optional asset_main.json to validate every known path using synthetic payloads."""
from pathlib import Path
from tempfile import TemporaryDirectory
import ctypes as c
import json, os, subprocess, sys

families = [('scene/gacha','scene/gacha_v2'),('effect/quest','effect/quest_v2'),
            ('mini/anime','mini/anime_v2'),('live2d','live2d_v4')]
def content(name):
    if name.endswith('.png'):return b'\x89PNG\r\n\x1a\n\0\0\0\rIHDR'+b'\0\0\0\x01'*2
    if name.endswith('.moc3'):return b'MOC3'+bytes(8)
    if name.endswith('.gz'):return b'\x1f\x8b\x08'+bytes(10)
    if name.endswith('.plist'):return b'bplist00'
    if name.endswith('.vfxb'):return b'diuG0000XFPS'
    if name.endswith(('.json','.vfxj')):return b'{}'
    return b'fixture'
paths=['scene/gacha_v2/Txt_Back.png','scene/gacha_v2/debug/normalCard.json',
       'effect/quest_v2/ef_art1100.vfxb','mini/anime_v2/mini_101400_r0.png',
       'live2d_v4/101700/model.1024/texture_00.png','live2d_v4/101700/model.moc3']
if len(sys.argv)>1:
    paths=[r['path'][13:] for r in json.loads(Path(sys.argv[1]).read_text())
           if any(r['path'].startswith('image_native/'+new+'/') for old,new in families)]
    assert len(paths)==33039,len(paths)
with TemporaryDirectory() as td:
    tmp=Path(td)
    (tmp/'wrap.c').write_text('''
#include "MagiaResources.h"
int run(const char *root,int i,const char *prefix){
    MG221Stats r={0};
    return mg221install(root,prefix,"bundle",i,&r)&&!r.failed;
}
int check(const char *root,const char *name){
    int f=mg221fallback(root,name);
    if(f<0)return 0;
    close(f);return 1;
}
''')
    so=tmp/'lib.so'
    subprocess.run([os.getenv('CC','cc'),'-Wall','-Wextra','-Werror','-fPIC','-shared','-I',
        str(Path(__file__).resolve().parents[1]/'original/cn-offline'),str(tmp/'wrap.c'),'-o',str(so)],check=True)
    lib=c.CDLL(str(so))
    original=Path.cwd()
    root=tmp/'resource/image_native'
    def put(name,data):
        path=root/name
        assert path.resolve().is_relative_to(root.resolve())
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(data)
    os.chdir(tmp)
    bundle=tmp/'bundle/resource/image_native/effect/quest'
    bundle.mkdir(parents=True)
    (bundle/'only.vfxb').write_bytes(b'original')
    put('effect/quest_v2/only.vfxb',b'diuG0000XFPS')
    put('effect/quest_v2/corrupt.vfxb',b'bad format')
    pairs=[]
    for name in paths:
        old,new=next(t for t in families if name.startswith(t[1]+'/'))
        put(name,content(name))
        pairs.append((root/name,root/(old+name[len(new):])))
    put('live2d_v4/999999/model.moc3',b'wrong version')
    put('effect/quest_v2/keep.vfxb',b'replacement')
    put('effect/quest/keep.vfxb',b'original')
    put('mini/anime_v2/unsafe.js',b'ignored')
    (root/'mini/anime_v2/link.png').symlink_to(tmp/'wrap.c')
    (root/'live2d_v4/999998').symlink_to(tmp)
    def check(name):return lib.check(os.fsencode(td),('resource/image_native/'+name).encode())
    assert check('live2d/101700/model.2048/texture_00.png')
    assert check('effect/quest/ef_art1100.vfxb')
    assert not check('live2d/999999/model.moc3')
    assert not check('live2d/../101700/model.moc3')
    for _ in range(2):
        for i in range(4):assert lib.run(os.fsencode(td),i,b'')
        for a,b in pairs:assert a.samefile(b),(a,b)
    assert not (root/'effect/quest/only.vfxb').exists()
    assert not (root/'effect/quest/corrupt.vfxb').exists()
    assert (root/'effect/quest/keep.vfxb').read_bytes()==b'original'
    assert (root/'live2d/101700/model.2048/texture_00.png').samefile(root/'live2d_v4/101700/model.1024/texture_00.png')
    for name in ['live2d/999999/model.moc3','mini/anime/unsafe.js','mini/anime/link.png','live2d/999998']:
        assert not (root/name).exists()
    put('scene/gacha/old.json',b'{}')
    assert check('scene/gacha_v2/old.json')
    put('effect/quest_v2/test.vfxb',b'diuG0000XFPS')
    (tmp/'magica').mkdir()
    (tmp/'resource').rename(tmp/'magica/resource')
    assert lib.run(os.fsencode(td),1,b'magica/')
    assert (tmp/'magica/resource/image_native/effect/quest/test.vfxb').exists()
    os.chdir(original)
    print('V22.1 paths passed:',len(pairs),'synthetic aliases')
