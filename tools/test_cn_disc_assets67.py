# SPDX-License-Identifier: GPL-3.0-only
"""Check supplemental frame identities, V51 deltas and cold/hot cache parity."""
from hashlib import sha256
from pathlib import Path
import plistlib
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import cn_cache53 as cache
from cn_disc_assets67 import FILES, FRAMES, stage_icons67, verify_icons67
from cn_split51 import UP, WEB, stage51, read_pack, verify51, sha


def compare(apk, files):
    with ZipFile(apk) as z:
        original = plistlib.loads(z.read('assets/package/quest/quest_image0.plist'))['frames']
        assert sha256(z.read('assets/package/quest/quest_image0.png')).hexdigest() == (
            'c70cd2bc94cc95ee0d68e1eb760d520cffbca5fdc2d77f011e3d4820fb7d7c29')
    small = plistlib.loads(files[FILES[1]])
    assert small['metadata']['size'] == '{256,256}' and small['metadata']['format'] == 2
    assert set(small['frames']) == set(FRAMES)
    for key, (x, y, w, h) in FRAMES.items():
        assert small['frames'][key] == dict(original[key], frame='{{%d,%d},{%d,%d}}' % (x, y, w, h))


def fixture(app):
    (app/UP).mkdir(parents=True)
    (app/UP/'plan.json').write_bytes(b'{}')
    (app/WEB/'resource/image_web').mkdir(parents=True)
    (app/'resource').mkdir()


def verify(root, app, out, omitted, files, index):
    prefix = 'Payload/CN.app/'
    for slim in (True, False):
        with ZipFile(root/'check.ipa', 'w') as z:
            for f in app.rglob('*'):
                key = f.relative_to(app).as_posix()
                if f.is_file() and not (slim and key in omitted):
                    z.write(f, prefix + key)
        with ZipFile(root/'check.ipa') as z:
            if slim:
                verify51(z, prefix+WEB, out, index)
            verify_icons67(z, prefix, files, slim)


def run(root, apk):
    app, out, old = root/'app', root/'out', root/'old'
    fixture(app)
    stage51(app, {}, old)
    files = stage_icons67(app)
    compare(apk, files)
    assert stage_icons67(app) == files
    omitted = stage51(app, {}, out, old/cache.MANIFEST)
    assert omitted == set(FILES)
    for pack in (cache.PACK, 'MagiaUpgrade51.mgpack'):
        assert dict(read_pack(out/pack)) == {sha(data): data for data in files.values()}
    verify(root, app, out, omitted, files, {})

    # A V55 code-only build has no staged source tree. Generated assets
    # must still be present in the identities checked against the receipt.
    class Inputs:
        hot = False
        omitted_updates = {}
        receipt = {'files': {}}
        def seal(self, checked, base, native_digest):
            self.digest = native_digest
        def attach(self, checked):
            return self.digest
        def stage_kept(self, removed):
            assert set(FILES) == removed

    native = Inputs()
    cold = cache.split_key(app, 'base', {}, native)
    archive = root/'cache.zip'
    members = cache._members(app, out)
    stamps = {k: cache._identity(p.lstat()) for k,p in members.items()}
    cache._save(archive, cold, members, stamps, native.receipt)
    hot = root/'hot'
    fixture(hot)
    native.hot = True
    assert cache.split_key(hot, 'base', {}, native) != cold
    assert stage_icons67(hot) == files
    checked = {}
    assert cache.split_key(hot, 'base', checked, native) == cold
    (root/'hit').mkdir()
    assert cache._restore(archive, cold, hot, root/'hit', checked, {}, native) == omitted
    verify(root, hot, root/'hit', omitted, files, {})

    # A pre-existing byte-identical base image does not enter the pack.
    data = files[FILES[0]]
    index = {FILES[0]: (sha(data), len(data))}
    verify(root, app, out, stage51(app, index, out), files, index)
    assert dict(read_pack(out/cache.PACK)) == {sha(files[FILES[1]]): files[FILES[1]]}

    stock = root/'stock'
    folder = stock/'package/quest'
    folder.mkdir(parents=True)
    frames = plistlib.loads(files[FILES[1]])['frames']
    for i in (0, 1):
        dest = folder/f'quest_image{i}.plist'
        dest.with_suffix('.png').write_bytes(data)
        dest.write_bytes(plistlib.dumps({'frames': dict(list(frames.items())[2*i:2*i+2])}))
    assert not stage_icons67(stock) and not (stock/'resource').exists()
    dest.unlink()
    rest = stage_icons67(stock)
    assert list(plistlib.loads(rest[FILES[1]])['frames']) == list(frames)[2:]
    (stock/FILES[0]).write_bytes(b'conflicting data')
    try:
        stage_icons67(stock)
    except ValueError:
        pass
    else:
        raise AssertionError('Conflicting file replaced')


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        run(Path(tmp), sys.argv[1])
    print('V67 original, partial, missing and conflicting atlases, cold/hot V51 split and upgrade passed')
