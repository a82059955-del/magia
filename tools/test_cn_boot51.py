"""Exercise the production import routine on a POSIX temp tree, then check boot wiring."""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import subprocess

SRC = Path(__file__).resolve().parents[1] / 'original/cn-offline'
HARNESS = r"""
#include "MagiaReadiness51.h"
#include <assert.h>
int main(int argc,char **argv){
    assert(argc==2);
    int src=mgOpen(argv[1],"Documents/madomagi",1);
    int dst=mgOpen(argv[1],"Support/madomagi",1);
    MGImport51 r={0};
    r.markers=mgOpen(argv[1],"Support/MagiaUpdates43",1);
    assert(src>=0 && dst>=0 && r.markers>=0);
    mergeInto(src,dst,&r,0);
    printf("%u %u %u\n",r.moved,r.failed,r.skipped);
    close(dst);close(r.markers);
}
"""


def main():
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        runner = root / 'import-test'
        subprocess.run([os.environ.get('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', str(SRC),
                        '-x', 'c', '-', '-o', str(runner)], input=HARNESS, text=True, check=True)
        src = root / 'Documents/madomagi'
        dst = root / 'Support/madomagi'
        state = root / 'Support/MagiaUpdates43'
        for d in (src, dst, state):
            d.mkdir(parents=True)
        markers = [state / f'{name}.plist' for name in ('installed', 'verified51', 'aliases51')]
        for p in markers:
            p.write_text('cached')

        def run():
            out = subprocess.check_output([runner, root], text=True)
            return tuple(map(int, out.split()))

        (src / 'empty').mkdir()
        assert run() == (0, 0, 0)
        assert all(p.is_file() for p in markers)
        old = dst / 'resource' / 'item'
        old.parent.mkdir()
        old.write_text('old')
        alias = dst / 'alias'
        os.link(old, alias)
        new = src / 'resource' / 'item'
        new.parent.mkdir()
        new.write_text('new')
        # A failed cache invalidation must not destroy either file.
        markers[0].unlink()
        markers[0].mkdir()
        assert run() == (0, 1, 0)
        assert new.read_text() == 'new' and old.read_text() == 'old'
        markers[0].rmdir()
        assert run() == (1, 0, 0)
        assert not any(p.exists() for p in markers)
        assert not new.exists() and old.read_text() == 'new' and alias.read_text() == 'old'
        assert run() == (0, 0, 0)

        # No filename whitelist: the native packs include a database,
        # a root-level manifest and artwork with non-identifier names.
        names = ['madomagi.db', 'asset_main.json', 'magica/asset_config.json',
                 'magica/resource/image_web/item/main/.png', 'resource/sound_native/语音 01_2.hca',
                 'magica/resource/image_web/item/event/event_arenamission_1006_defup(1).png',
                 'magica/resource/image_web/gacha/gacha_026_banner%20.png']
        for name in names:
            path = src / name
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(name.encode())
        assert run() == (len(names), 0, 0)
        assert all((dst / name).read_bytes() == name.encode() for name in names)
        assert run() == (0, 0, 0)

        # Reject source and destination links, including intermediate folders.
        save = dst.parent / 'magia-slots.sqlite'
        save.write_text('save')
        (src / 'source').symlink_to(save)
        (src / 'nested').symlink_to(dst.parent, target_is_directory=True)
        (dst / 'dest').symlink_to(save)
        (src / 'dest').write_text('item')
        (dst / 'linked').symlink_to(dst.parent, target_is_directory=True)
        (src / 'linked').mkdir()
        (src / 'linked' / save.name).write_text('item')
        new.parent.mkdir()
        new.touch()
        (src / '.partial').write_text('temporary')
        (src / 'ok').write_text('complete')
        assert run() == (1, 5, 1)
        assert save.read_text() == 'save' and old.read_text() == 'new'
        assert not (dst / 'source').exists() and (dst / 'dest').is_symlink()
        assert (dst / 'ok').read_text() == 'complete' and (src / 'dest').exists()
        assert run() == (0, 5, 1)

    boot = (SRC / 'MagiaOffline.m').read_text()
    order = ['magiaPrepare51(dst.path,imported)', 'if(!apply43(dst.path,imported||prepared==2,',
             'if(!magiaFinish51(dst.path))', 'if(!magiaPublish51(']
    assert [boot.index(k) for k in order] == sorted(boot.index(k) for k in order)
    assert boot.index('if(slim51&&failure51)') < boot.index('magiaEngineSetReady(YES)')
    assert 'dispatch_group_wait(' not in boot and '.mgpack' in boot
    spy = (SRC / 'MagiaSpy.mm').read_text()
    assert spy.index('if(magiaDeferBoot51(') < spy.index('NSString *ticket=magiaWebTicket()')
    inv = (SRC / 'MagiaInventory.m').read_text().split('BOOL magiaPublish51(BOOL changed)')[1]
    assert inv.index('if(!cached)') < inv.index('publishPaths51(&writes,mask,&retryQuest)') < inv.index('scheduleInventory51(')
    print('V51 import, failed replacement, links, interruption markers and boot ordering passed')


if __name__ == '__main__':
    main()
