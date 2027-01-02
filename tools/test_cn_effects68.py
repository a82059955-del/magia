# SPDX-License-Identifier: GPL-3.0-only
"""Usage: test_cn_effects68.py CN92 Android.apk [cn_base_03.zip cn_base_06.zip full-js.zip JS102-import.zip]"""
from collections import Counter
from contextlib import ExitStack
import ctypes as c
import gzip
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import subprocess
import re
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from test_cn_particle621 import build, assemble
from test_cn_spfx54 import build_driver

# Exercise the exact predicate used by prepareForm34 before effect251. No
# placeholder is materialized. When a missing source appears it must win.
EXTRA = r"""
#include "MagiaReferences68.h"
int defer(int a,int b,int c,int d,const char *name){return mg68defer(a,b,c,d,name);}
int convert68(const uint8_t *bytes,size_t n,const uint8_t *tex,size_t m,unsigned *stretch){
    MG66ParticleAudit audit={0};
    MG251Span raw={bytes,n},side={tex,m};
    uint8_t *output=NULL;
    size_t len=0;
    int rc=mg66assemble(raw,side,&output,&len,&audit);
    MG251Span result=rc==2?(MG251Span){output,len}:raw;
    *stretch=audit.stretch68;
    int ok=rc&&mg26container(result)&&mg521embedded(result)&&
           !audit.flipbook&&audit.rendered68==audit.stretch68&&!audit.invalid68&&!audit.variable&&
           !audit.unknown&&!audit.fluid;
    free(output);
    return ok;
}
"""


def native(cn, apk):
    # SPFXArmature::parseConfigFile: file test, native ef_dummy and node creation.
    with ZipFile(apk) as z:
        android = z.read('lib/arm64-v8a/libmadomagi_native.so')
    for data, a, b, name, expected in (
            (Path(cn).read_bytes(), 0x159ff0, 0x15a084, b'quest',
             'a091b6b72033786d871b0f903e2443ff8bc8ea8af154d8a24654aedb701ff73e'),
            (android, 0xb8db50, 0xb8dc24, b'quest_v2',
             '959d7d21f49ce2d858fa6e3406df517322f529f80171980a084c5cb4eb8a1f28')):
        assert sha256(data[a:b]).hexdigest() == expected
        assert b'resource/image_native/effect/'+name+b'/ef_dummy.vfxb\0' in data


def providers(lib, tmp, stack):
    dirs = []
    for i in range(4):
        path = Path(tmp)/str(i)
        path.mkdir()
        fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY)
        dirs.append(fd)
        stack.callback(os.close, fd)
    lib.defer.argtypes = [c.c_int]*4+[c.c_char_p]

    def defer(name):
        return lib.defer(*dirs, name.encode())

    name = 'mini_170100_d_r_ef00.vfxb'
    assert defer(name) and not lib.defer(-1, *dirs[1:], name.encode())
    assert defer('mini_301201_r_ef02.vfxb') and defer('mini_610400_l_l_ef03.vfxb')
    for bad in ('ef_dead_item0.vfxb', 'Gacha_ef00.vfxb', 'mini_******_l_ef03.vfxb',
                '../'+name, name+'/', 'mini_000000_l_ef00.vfxb.bytes', name[:-1]):
        assert not defer(bad)
    for i in range(4):
        file = Path(tmp)/str(i)/name
        for size in (0, 12, 23, 24, 100):
            file.write_bytes(bytes(size))
            assert not defer(name)
        file.unlink()
        file.symlink_to('missing')
        assert not defer(name)
        file.unlink()
        file.mkdir()
        assert not defer(name)
        file.rmdir()
        assert defer(name)
    return defer


def cache(lib, read):
    # Reproduce the upgrade on actual hard links, including a stale V67
    # receipt, a failed publication, a successful rebuild and a warm read.
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        driver = root/'driver'
        build_driver(driver)
        src, dst = root/'anime_v2', root/'anime'
        for d in (src, dst, root/'bundle'):
            d.mkdir()
        for stem in ('105100_m_r_ef00', '105300_m_r_ef00', '230100_d_r_ef00',
                     '301300_d_r_ef00', '390100_m_r_ef00', '406100_d_r_ef00',
                     '406200_m_r_ef00', '600400_l_ef03', '700600_l_ef02',
                     '710500_l_ef01', '711200_l_ef03'):
            file = 'mini_'+stem+'.vfxb'
            side = 'mini_'+stem+'.mobile.vfxt'
            raw, tex = (read('mini/anime_v2/'+key) for key in (file, side))
            for key, data in ((file, raw), (side, tex)):
                (src/key).write_bytes(data)
                os.link(src/key, dst/key)
            expected = assemble(lib, raw, tex, True)
            def stage(mode, status):
                actual = subprocess.check_output([driver, file, mode], cwd=root, text=True)
                assert actual.strip() == status, (file, mode, actual)
            stage('rollback', 'written')
            assert (dst/file).samefile(src/file)
            stage('commit', 'written')
            before = (dst/file).stat().st_ino
            stage('v67', 'written')
            after = (dst/file).stat().st_ino
            assert before != after
            stage('commit', 'cached')
            assert after == (dst/file).stat().st_ino
            assert (dst/file).read_bytes() == expected
            assert (src/file).read_bytes() == raw and (src/side).read_bytes() == tex
            assert not any(k.name.startswith('.mg') for k in dst.iterdir())
    print('11 real resource pairs passed rollback, V67 invalidation and cache reuse', flush=True)


def corpus(lib, stack, defer, apk, mini, quest, full, patch):
    # Lookup by logical path, in installation order. Read in place without
    # extracting the corpus. User-provided archives never go into the repo.
    sources = {}
    for path in (mini, quest, full, patch, apk):
        archive = stack.enter_context(ZipFile(path))
        if path == patch and 'cn_js_delta_v2.zip' in archive.namelist():
            archive = stack.enter_context(ZipFile(BytesIO(archive.read('cn_js_delta_v2.zip'))))
        for n in archive.namelist():
            key = n.partition('/resource/image_native/')[2]
            if key.startswith(('mini/anime_v2/', 'effect/quest_v2/')):
                sources[key] = archive, n

    def read(key):
        archive, member = sources[key]
        return archive.read(member)

    cache(lib, read)
    lib.convert68.argtypes = [c.c_char_p, c.c_size_t]*2 + [c.POINTER(c.c_uint)]
    complete = set()
    stretch = Counter()
    for key in sources:
        if not key.endswith('.vfxb') or key.endswith('/ef_dummy.vfxb'):
            continue
        raw = read(key)
        side = key[:-5]+'.mobile.vfxt'
        texture = read(side) if side in sources else b''
        count = c.c_uint()
        assert lib.convert68(raw, len(raw), texture, len(texture), c.byref(count)), key
        if count.value:
            stretch[Path(key).name] += count.value
        complete.add(key)
    assert len(complete) == 1998
    assert stretch == {'mini_105300_m_r_ef00.vfxb': 3, 'mini_301300_d_r_ef00.vfxb': 1}
    print(len(complete), 'assembled containers, Stretch records converted to native Mass:', dict(stretch), flush=True)
    configs = retained = mixed = affected = 0
    gallery = set()
    missing = Counter()
    for key in sources:
        if not key.startswith('mini/anime_v2/') or not key.endswith('.vfxj'):
            continue
        configs += 1
        groups = json.loads(read(key).rstrip(b'\0'))['spark_gear_data']
        doc = json.loads(gzip.decompress(read(key[:-5]+'.ExportJson.gz')).rstrip(b'\0').decode('utf-8-sig'))
        events = {e[4:] for a in doc['animation_data'] for m in a['mov_data']
                  for b in m['mov_bone_data'] for f in b['frame_data']
                  for e in f.get('evt', '').split(',') if e.startswith('vfx_')}
        good, absent = set(), []
        for g in groups:
            for item in g.get('ef_list', []):
                name = item['name']
                if 'mini/anime_v2/'+name in complete:
                    good.add(name)
                elif g.get('keyframe') in events:
                    assert defer(name) or (key.endswith('/mini_710300_l.vfxj') and
                                           name == 'mini_******_l_ef03.vfxb'), (key, name)
                    absent.append(name)
        # Non-battle mini requests also prepare every listed effect,
        # including references that have no active animation keyframe.
        if re.fullmatch(r'mini/anime_v2/mini_[0-9]{6}_r\.vfxj', key):
            deps = {e['name'] for g in groups for e in g.get('ef_list', [])}
            if 'トリガー.vfxb' in deps:
                assert all(g.get('keyframe') == '' for g in groups for e in g.get('ef_list', [])
                           if e['name'] == 'トリガー.vfxb')
                assert good
                gallery.add(Path(key).stem)
                deps.remove('トリガー.vfxb')
            if deps - good:
                assert good and all(defer(n) for n in deps - good), (key, deps - good)
                gallery.add(Path(key).stem)
            if key.endswith('/mini_301201_r.vfxj'):
                assert 'mini_301201_r_ef03.vfxb' in good and 'mini_301201_r_ef00.vfxb' in deps - good
        if absent:
            missing.update(absent)
            retained += len(good)
            mixed += bool(good)
            affected += 1
    assert {'mini_301201_r', 'mini_103250_r', 'mini_103251_r'} <= gallery
    print(len(gallery), 'ordinary mini models keep their real programs with missing siblings')
    assert (configs, len(missing), sum(missing.values()), affected, mixed, retained) == (1320, 93, 409, 101, 100, 378)
    print(configs, 'configurations,', affected, 'with native fallback,', mixed,
          'with available siblings,', retained, 'independent dependencies')


if __name__ == '__main__':
    if not __debug__ or len(sys.argv) not in (3, 7):
        raise SystemExit(__doc__)
    native(*sys.argv[1:3])
    with TemporaryDirectory() as tmp, ExitStack() as stack:
        lib = build(tmp, EXTRA)
        defer = providers(lib, tmp, stack)
        print('V68 CN92 and Android fallback plus absent, corrupt and restored files verified', flush=True)
        if len(sys.argv) == 7:
            corpus(lib, stack, defer, *sys.argv[2:])
