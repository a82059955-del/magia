"""Exercise the production C mini loader. Optional offline cross-check:
python3 tools/test_cn_mini54.py --inputs <archives> --web <staged www/magica> --log <device.log>
"""
import argparse
import ctypes as c
import gzip
import json
import os
from pathlib import Path
import plistlib
import re
import subprocess
import tempfile
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
CN = HERE.parent / 'original/cn-offline'
PNG = bytes.fromhex('89504e470d0a1a0a0000000d49484452') + (1).to_bytes(4, 'big') * 2
STEM = r'mini_(\d{6})_([md]_)?([lr])'
EXPORT = re.compile(STEM + r'\.ExportJson(?:\.gz)?')
PLAYERS = ('405300', '121700', '150200', '220200', '350300')


def native(tmp):
    wrapper = tmp / 'mini.c'
    wrapper.write_text('''
#include "MagiaResources.h"
#include <stdio.h>
static int failZip;
void failNextZip(void){failZip=1;}
static int renameForTest(int a,const char *from,int b,const char *to){
    if(failZip&&strstr(to,".ExportJson.gz")){failZip=0;return -1;}
    return renameat(a,from,b,to);
}
#define renameat renameForTest
#include "MagiaNative22.h"
int form(int parent,int bundle,const char *id,int enemy,int variant){
    return mg54form(parent,bundle,id,enemy,variant);
}
int pages(int dir,const char *name,const char *stem){return mg54pages(dir,name,stem);}
''')
    so = tmp / 'mini.so'
    subprocess.run([os.getenv('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-shared', '-fPIC',
                    '-I', CN, wrapper, '-lz', '-o', so], check=True)
    lib = c.CDLL(str(so))
    lib.form.argtypes = [c.c_int, c.c_int, c.c_char_p, c.c_int, c.c_int]
    lib.pages.argtypes = [c.c_int, c.c_char_p, c.c_char_p]
    return lib


def skeleton(stem, count):
    return json.dumps({'config_file_path': [f'{stem}{i}.plist' for i in range(count)],
                       'config_png_path': [f'{stem}{i}.png' for i in range(count)]}, indent=2).encode()


def gzip_refresh(lib, p, b, src, dst, bundle, stem):
    raw, zipped = dst / (stem + '.ExportJson'), dst / (stem + '.ExportJson.gz')
    source = src / zipped.name
    stage = lambda: lib.form(p, b, b'405300', 0, 2)
    def replace(data):
        temp = src / 'import'
        temp.write_bytes(data)
        temp.replace(source)
    def snapshot():
        assert not list(dst.glob('.mg54-*'))
        return [(f.stat().st_ino, f.read_bytes()) for f in (raw, zipped)]
    before = snapshot()
    assert source.samefile(zipped)
    newer = b'{"revision":"' + b'x'*20000 + b'",' + skeleton(stem, 3)[1:]
    data = gzip.compress(b'\xef\xbb\xbf \t\n' + newer)
    for invalid in (data[:-5], gzip.compress(b'{"truncated":'), gzip.compress(b'{}'), newer, data):
        replace(invalid)
        assert not stage() and snapshot() == before
    (src / (stem + '2.plist')).write_bytes(b'bplist00')
    (src / (stem + '2.png')).write_bytes(PNG)
    lib.failNextZip()  # Restore the previous raw if publishing the second name fails.
    assert not stage() and snapshot() == before
    assert stage() and raw.read_bytes() == newer and source.samefile(zipped)
    changed = snapshot()
    assert stage() and snapshot() == changed
    replace(gzip.compress(skeleton(stem, 2)))
    for independent in (src / raw.name, bundle / raw.name, bundle / zipped.name):
        independent.write_bytes(data if independent.name.endswith('.gz') else newer)
        assert stage() and snapshot() == changed
        independent.unlink()
    for different in (newer.replace(b'xxx",', b'xxy",'), newer + b'\0'):
        assert different != newer
        raw.write_bytes(different)
        local = snapshot()
        assert stage() and snapshot() == local
    raw.write_bytes(newer)
    assert stage() and source.samefile(zipped) and raw.read_bytes() == skeleton(stem, 2)


def fixtures(tmp, lib):
    bundle, writable = tmp / 'bundle', tmp / 'writable'
    src, dst = writable / 'anime_v2', writable / 'anime'
    bundle.mkdir()
    src.mkdir(parents=True)
    b, p = os.open(bundle, os.O_RDONLY), os.open(writable, os.O_RDONLY)
    try:
        for side, ident in [(0, '405100'), (1, '710300')]:
            for kind, tag in enumerate(('', 'm_', 'd_')):
                stem = f'mini_{ident}_{tag}' + ('l' if side else 'r')
                form = (ident.encode(), side, kind)
                assert lib.form(-1, b, *form) == -1
                raw = skeleton(stem, 2)
                export = bundle / (stem + '.ExportJson')
                export.write_bytes(raw + b'\0')
                (bundle / (stem + '0.plist')).write_bytes(b'bplist00')
                (bundle / (stem + '0.png')).write_bytes(PNG)
                assert lib.form(-1, b, *form) == 0  # Declared page 1 entirely absent.
                (bundle / (stem + '1.png')).write_bytes(PNG)
                assert lib.form(-1, b, *form) == 0
                (bundle / (stem + '1.plist')).write_bytes(b'bplist00')
                assert lib.form(-1, b, *form) == 1
                assert lib.form(-1, b, ident.encode(), 1-side, kind) == -1
                export.write_bytes(raw.replace(b'1.png', b'2.png'))
                assert lib.form(-1, b, *form) == 0
                export.write_bytes(skeleton('mini_999999_l', 1))
                assert lib.form(-1, b, *form) == 0
                export.write_bytes(raw[:-1])
                assert lib.form(-1, b, *form) == 0
                export.write_bytes(raw)
        assert not dst.exists()
        stem = 'mini_405300_d_r'
        (src / (stem + '.ExportJson.gz')).write_bytes(gzip.compress(skeleton(stem, 2)))
        for i in range(2):
            (src / f'{stem}{i}.plist').write_bytes(b'bplist00')
            (src / f'{stem}{i}.png').write_bytes(PNG)
        src_fd = os.open(src, os.O_RDONLY)
        try:
            assert lib.form(-1, src_fd, b'405300', 0, 2) == 0
        finally:
            os.close(src_fd)
        assert not (src / (stem + '.ExportJson')).exists()
        assert lib.form(p, b, b'405300', 0, 2) == 1
        raw = dst / (stem + '.ExportJson')
        assert raw.read_bytes() == skeleton(stem, 2)
        inode = raw.stat().st_ino
        for _ in range(3):
            assert lib.form(p, b, b'405300', 0, 2) == 1
            assert raw.stat().st_ino == inode
            assert (dst / (stem + '1.png')).samefile(src / (stem + '1.png'))
        gzip_refresh(lib, p, b, src, dst, bundle, stem)
        (bundle / 'mini_699999_l.ExportJson').write_bytes(skeleton('mini_699999_l', 0))
        assert lib.form(-1, b, b'699999', 1, 0) == 1
        stem = 'mini_750100_l'
        (bundle / (stem + '.ExportJson')).write_bytes(b'{}')
        (bundle / (stem + '0.png')).write_bytes(PNG)
        (bundle / (stem + '0.plist')).write_bytes(b'bplist00')
        assert lib.form(-1, b, b'750100', 1, 0) == 1
        (bundle / (stem + '1.png')).write_bytes(PNG)
        assert lib.form(-1, b, b'750100', 1, 0) == 0
        (src / 'mini_220200_m_r.ExportJson').symlink_to(raw)
        assert lib.form(p, -1, b'220200', 0, 1) == 0
        assert lib.form(p, -1, b'../123', 0, 0) == 0
    finally:
        os.close(b)
        os.close(p)
    print('Mini loader passed: independent sides and forms, declared pages, bundle, gzip and repeated loads')


def inventory(path):
    files, scene = set(), set()
    with gzip.open(path, 'rt') as rows:
        for row in rows:
            kind, _, name, *_ = row.rstrip('\n').split('\t')
            if kind != 'actual':
                continue
            if '/mini/anime' in name:
                files.add(Path(name).name)
            if '/scene/quest/ef_skill_01/' in name:
                scene.add(Path(name).name)
    forms = {name.split('.')[0] for name in files if EXPORT.fullmatch(name)}
    assert {s for s in forms if s + '.vfxj' not in files} == {'mini_699999_l', 'mini_750100_l'}
    assert {s for s in forms if s + '0.plist' not in files} == {'mini_699999_l'}
    assert not any(n.startswith(('mini_699999_l_ef', 'mini_750100_l_ef')) for n in files)
    def pages(ext):
        return {s.rsplit('.', 1)[0] for s in files if re.fullmatch(STEM + r'\d+\.' + ext, s)}
    assert pages('png') == pages('plist')
    for ident in (*PLAYERS, '405100', '405200', '101700'):
        assert all(f'mini_{ident}_{tag}r' in forms for tag in ('', 'm_', 'd_'))
    assert 'mini_101950_m_r' in forms and 'mini_101950_r' not in forms
    assert 'mini_710300_l' in forms
    assert all(f'mini_710300_l_ef{i:02}.vfxb' in files for i in range(4))
    assert {'ef_skill_01.ExportJson', 'ef_skill_010.png', 'ef_skill_010.plist'} <= scene
    print('Manifest:', len(forms), 'forms,', len(pages('png')), 'PNG/plist page pairs')
    return forms, files


def assets(tmp, lib, inputs, files):
    # Most recovered APK models contain only a skeleton. Count their exports
    # separately from the models whose entire atlas can be tested here.
    root = tmp / 'models'
    root.mkdir()
    fd = os.open(root, os.O_RDONLY)
    exports, complete, missing = 0, set(), set()
    try:
        for package in (inputs / 'cn_js_update_v2.zip', next(inputs.glob('*.apk'))):
            with ZipFile(package) as z:
                names = set(z.namelist())
                if package.suffix == '.apk':
                    scene = json.loads(z.read('assets/package/quest/ef_skill_01/ef_skill_01.ExportJson').rstrip(b'\0'))
                    assert {'text_01', 'text_02'} <= {x['name'] for x in scene['armature_data'][0]['bone_data']}
                    assert 'action' in {x['name'] for x in scene['animation_data'][0]['mov_data']}
                    catalog = json.loads(z.read('assets/magia/offline/catalog.js').split(b'=', 1)[1].rstrip(b';\r\n'))
                    for quest in ('1013074', '10130754'):
                        teaching = catalog['battle']['quests'][quest]['temporaryDoppel']['doppelList'][0]
                        assert teaching['doppelId'] == 100100 and 'name' not in teaching
                for path in sorted(names):
                    prefix, _, name = path.rpartition('/')
                    match = EXPORT.fullmatch(name)
                    if '/mini/anime' not in path or not match:
                        continue
                    exports += 1
                    ident, tag, side = match.groups()
                    stem = name.split('.')[0]
                    data = z.read(path)
                    if name.endswith('.gz'):
                        data = gzip.decompress(data)
                    doc = json.loads(data.rstrip(b'\0'))
                    (root / (stem + '.ExportJson')).write_bytes(data)
                    atlas = doc['config_file_path']
                    assert lib.pages(fd, (stem + '.ExportJson').encode(), stem.encode()) == len(atlas), name
                    arm = doc['armature_data'][0]
                    assert arm['name'] == stem
                    moves = {m['name'] for m in doc['animation_data'][0]['mov_data']}
                    required = {'action_in','action_out','name_l','name_r'} if tag else {
                        'wait','stance','damage','dead','attack_in','attack_out'}
                    assert required <= moves, (name, required - moves)
                    pages = atlas + doc['config_png_path']
                    if not all(prefix + '/' + f in names for f in pages):
                        continue
                    for f in pages:
                        (root / f).write_bytes(z.read(prefix + '/' + f))
                    assert lib.form(-1, fd, ident.encode(), side == 'l', (None, 'm_', 'd_').index(tag)) == 1
                    frames = set()
                    for f, png in zip(atlas, doc['config_png_path'], strict=True):
                        page = plistlib.loads((root / f).read_bytes())
                        assert page['metadata']['textureFileName'] == png
                        frames.update(page['frames'])
                    absent = {t['name'] for t in doc['texture_data'] or [] if t['name'] + '.png' not in frames}
                    missing.update(absent)
                    # Three original exports contain unused display slots. A
                    # default pose or action that selects one is a separate failure.
                    if absent:
                        for bone in arm['bone_data']:
                            slots = {i for i, part in enumerate(bone.get('display_data') or [])
                                     if part['name'] in {t + '.png' for t in absent}}
                            if not slots:
                                continue
                            assert bone['dI'] not in slots
                            for move in doc['animation_data'][0]['mov_data']:
                                for track in move['mov_bone_data']:
                                    if track['name'] == bone['name']:
                                        assert not any(f['dI'] in slots for f in track['frame_data'])
                    config = prefix + '/' + stem + '.vfxj'
                    if config in names:
                        bones = {x['name'] for x in arm['bone_data']}
                        for group in json.loads(z.read(config).rstrip(b'\0'))['spark_gear_data']:
                            for item in group['ef_list']:
                                assert item['parent_bone'] in bones
                                assert item['name'] in files or prefix + '/' + item['name'] in names
                    complete.add(stem)
    finally:
        os.close(fd)
    assert {'mini_405100_d_r','mini_405300_d_r','mini_405200_r','mini_699999_l'} <= complete
    assert missing <= {'301100r_parts99b', '301109r_parts99b', '403300r_parts11a'}, missing
    print('Source exports:', exports, 'including gzip copies,', len(complete), 'distinct complete page sets')
    print('Source texture declarations absent from the supplied frame lists:', sorted(missing))


def log_check(path):
    log = path.read_text(errors='replace')
    for ident in PLAYERS:
        for tag in ('', 'm_', 'd_'):
            assert f'event=player_sd32 ok=1 {ident}{tag}\n' in log
    assert 'event=enemy_sd32 ok=1 710300' in log
    assert 'event=spfx_siblings34 ok=1 mini_710300_l.vfxj' in log
    for i in range(4):
        assert f'event=spfx_file251 ok=1 name=mini_710300_l_ef{i:02}.vfxb' in log
    print('Device log: 15 player forms, 710300 and four native effect siblings observed')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for flag in ('inputs', 'web', 'log'):
        parser.add_argument('--' + flag, type=Path)
    args = parser.parse_args()
    if args.web and not args.inputs:
        parser.error('--web needs --inputs for the asset inventory')
    with tempfile.TemporaryDirectory() as directory:
        tmp = Path(directory)
        lib = native(tmp)
        fixtures(tmp, lib)
        if args.inputs:
            forms, files = inventory(args.inputs / 'magia_audit_v24.tsv.gz')
            assets(tmp, lib, args.inputs, files)
            if args.web:
                subprocess.run(['node', HERE / 'test_cn_mini54.cjs', args.web],
                               input=json.dumps(sorted(forms)), text=True, check=True)
        if args.log:
            log_check(args.log)
