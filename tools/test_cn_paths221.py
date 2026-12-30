"""Run with an optional asset_main.json to validate every known path using synthetic payloads."""
from pathlib import Path
from tempfile import TemporaryDirectory
import ctypes as c
import gzip, json, os, subprocess, sys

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
#include "MagiaNative22.h"
int movies(const char *root){
    MG221Stats r={0};
    mg34movies(root,"","bundle","char",&r);
    mg34movies(root,"magica/","bundle","other",&r);
    return r.failed?-1:(int)r.linked;
}
int form(int d,int b,int side,int kind){return mg34battle(d,b,"150200",side,kind);}
int stage(int d,int b,const char *id){return mg32battle(d,b,id,1);}
int player(int d,int b,const char *id){return mg32battle(d,b,id,0);}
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
        str(Path(__file__).resolve().parents[1]/'original/cn-offline'),str(tmp/'wrap.c'),'-o',str(so),"-lz"],check=True)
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
    for scale in ['512','4096']:
        name='live2d_v4/220100/model.'+scale+'/texture_01.png'
        put(name,content(name))
        assert check('live2d/220100/model.2048/texture_01.png')
        assert check('live2d_v4/220100/model.2048/texture_01.png')
        assert not check('live2d/220100/model.2048/texture_02.png')
        (root/name).unlink()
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
    f=lib.stage
    p=tmp/'enemy'
    p.mkdir()
    src=p/'anime_v2';src.mkdir()
    app=p/'bundle';app.mkdir()
    dst=p/'anime'
    a=os.open(p,os.O_RDONLY);b=os.open(app,os.O_RDONLY)
    name='mini_710200_l'
    (app/(name+'.ExportJson')).write_bytes(b'{}')
    (app/(name+'.vfxj')).write_bytes(b'{}')
    (app/(name+'0.plist')).write_bytes(b'bplist00')
    (app/(name+'0.png')).write_bytes(bytes.fromhex('89504e470d0a1a0a0000000d49484452')+b'0'*8)
    assert f(a,b,b'710200')==1
    assert len(list(dst.iterdir()))==4
    for x in app.iterdir():assert (dst/x.name).read_bytes()==x.read_bytes()
    (dst/(name+'.ExportJson')).write_bytes(b'{"existing":1}')
    assert f(a,b,b'710200')==1 and (dst/(name+'.ExportJson')).read_bytes()==b'{"existing":1}'
    for x in app.iterdir():
     if '0.' in x.name and not x.name.endswith('ExportJson'):(src/x.name.replace('710200','710201')).write_bytes(x.read_bytes())
    (src/'mini_710201_l.ExportJson.gz').write_bytes(gzip.compress(b'{"ok":true}'))
    assert f(a,b,b'710201')==1
    assert (dst/'mini_710201_l.ExportJson').read_bytes()==b'{"ok":true}'
    assert f(a,b,b'710202')==0 and f(a,b,b'../123')==0
    # Bundled collaboration with a second atlas. An incomplete pair is unsafe.
    stem='mini_405100_r'
    (app/(stem+'.ExportJson')).write_bytes(b'{}')
    for suffix in ('0.plist','0.png','1.plist','.vfxj'):
        (app/(stem+suffix)).write_bytes(content(suffix))
    assert not lib.player(a,b,b'405100')
    (app/(stem+'1.png')).write_bytes(content('.png'))
    assert lib.player(a,b,b'405100')
    assert (dst/(stem+'1.png')).read_bytes()==content('.png')
    # Imported support and Doppel resources may exist only in anime_v2.
    for ident in ('150200','150209'):
        stem='mini_'+ident+'_r'
        (src/(stem+'.ExportJson.gz')).write_bytes(gzip.compress(b'{"player":1}'))
        for suffix in ('0.plist','0.png','1.plist','1.png','.vfxj'):
            (src/(stem+suffix)).write_bytes(content(suffix))
        for _ in range(2):
            assert lib.player(a,b,ident.encode())
            assert (dst/(stem+'.ExportJson')).read_bytes()==b'{"player":1}'
            assert (dst/(stem+'1.png')).samefile(src/(stem+'1.png'))
            assert (dst/(stem+'.vfxj')).exists()
            assert not f(a,b,ident.encode())
    for side,tag,kind in [(0,'m_r',1),(0,'d_r',2),(1,'m_l',1)]:
        stem='mini_150200_'+tag
        assert lib.form(a,b,side,kind)==-1
        (src/(stem+'.ExportJson.gz')).write_bytes(gzip.compress(b'{"form":1}'))
        for suffix in ('0.plist','0.png','1.plist','.vfxj'):
            (src/(stem+suffix)).write_bytes(content(suffix))
        assert lib.form(a,b,side,kind)==0
        (src/(stem+'1.png')).write_bytes(content('1.png'))
        assert lib.form(a,b,side,kind)==1
        assert (dst/(stem+'.ExportJson')).read_bytes()==b'{"form":1}'
        assert (dst/(stem+'1.png')).samefile(src/(stem+'1.png'))
    os.close(a);os.close(b)
    char=tmp/'resource/movie/char'
    story=tmp/'magica/resource/movie/other'
    (char/'low').mkdir(parents=True)
    (story/'high').mkdir(parents=True)
    payload=b'CRID'+bytes(60)
    (char/'movie_1502.usm').write_bytes(payload)
    (char/'low/movie_1502.usm').write_bytes(payload+b'low')
    (story/'high/story.usm').write_bytes(payload)
    (story/'high/bad.usm').write_bytes(b'invalid')
    (story/'high/part.usm.aaa').write_bytes(payload)
    (story/'high/link.usm').symlink_to(story/'high/story.usm')
    assert lib.movies(os.fsencode(tmp))==3
    assert lib.movies(os.fsencode(tmp))==0
    assert (char/'high/movie_1502.usm').samefile(char/'movie_1502.usm')
    assert (char/'low/movie_1502.usm').read_bytes()==payload+b'low'
    assert (story/'story.usm').samefile(story/'high/story.usm')
    assert not any((story/x).exists() for x in ('bad.usm','link.usm','part.usm.aaa'))
    os.chdir(original)
    print('V22.1 paths passed:',len(pairs),'synthetic aliases')
