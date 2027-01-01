# SPDX-License-Identifier: GPL-3.0-only
"""Exercise the iOS draw preparation path with cn_base_02.zip and cn_js_update_v2.zip."""
import argparse
import gzip
from io import BytesIO
import json
import os
from pathlib import Path
import plistlib
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

INCLUDE = Path(__file__).resolve().parents[1] / 'original/cn-offline'
ROOT = 'madomagi/resource/image_native/scene/'
RAW = 'Gacha.ExportJson'
GZ = RAW + '.gz'
DRIVER = r"""
#ifndef __APPLE__
#include <openssl/sha.h>
#define MG7111_SHA256 SHA256
#endif
#include "MagiaNative22.h"
int main(void){
    int scene=open(".",O_RDONLY|O_DIRECTORY);
    int ready=mg22prepare(scene,NULL,-1);
    close(scene);
    return !ready;
}
"""


def check(base, update):
    old = base.read(ROOT + 'gacha/' + RAW)
    files = {name.rsplit('/', 1)[1]: update.read(name) for name in update.namelist()
             if name.startswith(ROOT + 'gacha_v2/') and name.endswith(('.plist', '.png', '.gz'))}
    expected = gzip.decompress(files[GZ])
    current = json.loads(expected)
    assert current == json.loads(gzip.decompress(base.read(ROOT + 'gacha_v2/' + GZ)).rstrip(b'\0'))
    frames = {name: set(plistlib.loads(files[name]).get('frames', {}))
              for name in current['config_file_path']}
    assert [name for name, keys in frames.items() if 'bg0000.png' in keys] == ['Gacha5.plist']

    def missing(model):
        names = {item['name'] + '.png' for item in model['texture_data']}
        return names.difference(*(frames[name] for name in model['config_file_path']))

    assert missing(json.loads(old)) == {'bg0000.png'}
    assert not missing(current)
    with TemporaryDirectory() as temp:
        root = Path(temp)
        runner = root / 'prepare'
        libs = ['-lz'] + ([] if sys.platform == 'darwin' else ['-lcrypto'])
        subprocess.run([os.getenv('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', str(INCLUDE),
                        '-x', 'c', '-', '-o', str(runner), *libs], input=DRIVER, text=True, check=True)
        src, dst = root / 'gacha_v2', root / 'gacha'
        src.mkdir()
        dst.mkdir()
        for name, data in files.items():
            (src / name).write_bytes(data)
        raw = dst / RAW
        raw.write_bytes(old)
        backup = root / 'base'
        os.link(raw, backup)

        def prepare():
            subprocess.run([runner], cwd=root, check=True)
            assert not list(dst.glob('.mg*'))
            assert backup.read_bytes() == old and (src / GZ).read_bytes() == files[GZ]

        prepare()
        assert raw.read_bytes() == expected and not raw.samefile(backup)
        prior = raw.stat().st_ino
        prepare()
        assert raw.stat().st_ino == prior
        raw.unlink()
        prepare()
        assert raw.read_bytes() == expected

        # Detached imports and same-size local edits must survive. Replace
        # only the legacy name before each case, leaving v2 links untouched.
        raw.write_bytes(old)
        for name in (RAW, GZ, 'Gacha4.plist', 'Gacha5.plist', 'Gacha5.png'):
            target = dst / name
            original = target.read_bytes()
            target.unlink()
            custom = original[:-1] + bytes([original[-1] ^ 1])
            target.write_bytes(custom)
            inode = raw.stat().st_ino
            prepare()
            assert target.read_bytes() == custom and raw.stat().st_ino == inode, name
            target.write_bytes(original)
        target = dst / GZ
        target.unlink()
        target.symlink_to(src / GZ)
        prepare()
        assert target.is_symlink() and raw.read_bytes() == old
        target.unlink()
        target.write_bytes(files[GZ])
        prepare()
        assert raw.read_bytes() == expected
    print('Gacha.ExportJson passed: BG00 restored, warm cache, independent copies, custom edits and symlinks')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base02', type=Path)
    parser.add_argument('update', type=Path, help='cn_js_update_v2.zip or JS102 import')
    args = parser.parse_args()
    with ZipFile(args.base02) as base, ZipFile(args.update) as update:
        if 'cn_js_delta_v2.zip' in update.namelist():
            with ZipFile(BytesIO(update.read('cn_js_delta_v2.zip'))) as delta:
                check(base, delta)
        else:
            check(base, update)
