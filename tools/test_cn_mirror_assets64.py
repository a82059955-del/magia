# SPDX-License-Identifier: GPL-3.0-only
"""Run the production web split, diff, readback and native .mgpack reader.

Pass a base51.json to also audit the real donor paths in the supplied packs.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import os
import subprocess
import sys

from cn_mirror_assets64 import images64, stage_images64, verify_images64
from cn_split51 import WEB, UP, SPLIT, BASIC, stage51, read_pack, sha, verify51
from test_cn_pack51 import HARNESS

DONORS = {
    'event/arenaMission/1006/bp_base.png': 'page/arena/bp_base.png',
    'event/arenaMission/1006/confirm/bg_formation_ll_on.png': 'page/arena/confirm/bg_formation_ll_on.png',
    'page/arena/matching/enemy_select_mask.png': 'page/arena/matching/enemy_select_mask_a.png',
    **{'event/arenaMission/common/quest_state_'+s+'.png': 'page/quest/quest_state_'+s+'.png'
       for s in ('clear', 'comp', 'new')},
}


def check(index):
    images = dict(images64())
    with TemporaryDirectory() as tmp:
        d = Path(tmp)
        app, out = d/'Game.app', d/'out'
        (app/UP).mkdir(parents=True)
        (app/'resource').mkdir()
        (app/WEB).mkdir(parents=True)
        (app/UP/'plan.json').write_text('{}')
        stage51(app, index, d/'v63')
        stage_images64(app/WEB)
        stage_images64(app/WEB)
        removed = stage51(app, index, out, d/'v63/resources51.json')
        prefix = 'Payload/Game.app/'
        with ZipFile(d/'slim.ipa','w') as z:
            for f in app.rglob('*'):
                if f.is_file() and f.relative_to(app).as_posix() not in removed:
                    z.write(f, prefix+f.relative_to(app).as_posix())
        with ZipFile(d/'slim.ipa') as z:
            info = verify51(z, prefix+WEB, out, index)
            verify_images64(z, prefix+WEB, info)
            assert prefix+BASIC in z.NameToInfo and prefix+SPLIT in z.NameToInfo
        pack = out/'MagiaUpgrade51.mgpack'
        wanted = dict(read_pack(pack))
        assert wanted == dict(read_pack(out/'MagiaDelta51.mgpack'))
        for key, raw in images.items():
            row = info['web'][key]
            if row['source']=='base':
                assert index[row.get('reuse',row['path'])] == (sha(raw),len(raw))
            else:
                assert wanted[sha(raw)] == raw
        root = Path(__file__).resolve().parents[1]/'original/cn-offline'
        tool = d/'reader'
        subprocess.run([os.environ.get('CC','cc'),'-Wall','-Wextra','-Werror','-I',str(root),
                        '-x','c','-','-lz','-o',str(tool)],input=HARNESS,text=True,check=True)
        lines = subprocess.check_output([tool,pack,'1'],text=True).splitlines()
        assert len(lines)==len(wanted)
        path = d/'decoded'
        path.touch()
        for line in lines:
            key, size, packed, offset = line.split()
            subprocess.run([tool,pack,offset,packed,size,path,'1'],check=True)
            assert path.read_bytes()==wanted[key]
        print('Mirrors V64 native readback', len(lines), 'members', pack.stat().st_size, 'bytes')
        return info, pack.read_bytes()


if __name__=='__main__':
    if len(sys.argv)>1:
        from cn_base51 import load_base
        check(load_base(Path(sys.argv[1])))
    else:
        source = dict(images64())
        base = {}
        for image, donor in DONORS.items():
            data = source['resource/image_web/'+image]
            base['magica/resource/image_web/'+donor] = sha(data), len(data)
        info, _ = check(base)
        assert len(info['web'])==101 and info['report']['web_base']['files']==6
        assert len({v['sha'] for v in info['web'].values() if v['source']=='delta'})==89
