"""Exercise the production alias stamp and change mask against real files."""
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

SRC = Path(__file__).resolve().parents[1] / 'original/cn-offline'
HARNESS = r"""
#include <assert.h>
int main(int argc,char **argv){
    assert(argc==2);
    MGAliases52 old,now,after;
    if(!aliasStamp52("data","state",&now)){puts("invalid");return 0;}
    if(!strcmp(argv[1],"save")){
        FILE *f=fopen("stamp","wb");
        assert(f&&fwrite(&now,sizeof now,1,f)==1);
        fclose(f);
        return 0;
    }
    FILE *f=fopen("stamp","rb");
    assert(f&&fread(&old,sizeof old,1,f)==1);
    fclose(f);
    unsigned mask=aliasMask52(&old,&now);
    assert(aliasMask52(NULL,&now)==MGAll52);
    assert(now.rules==MGAliasRules551);
    MGAliases52 stale=now;
    stale.rules++;
    assert(aliasMask52(&stale,&now)==MGAll52);
    assert(!aliasStable52(&stale,&now,MGAll52));
    printf("%u\n",mask);
    if(!strcmp(argv[1],"repair")){
        assert(mask==(1u<<2));
        MG221Stats stats={0};
        assert(mg221install("data","","bundle",2,&stats)==1);
        assert(stats.linked==1&&!stats.failed);
        assert(aliasStamp52("data","state",&after));
        assert(aliasStable52(&now,&after,mask));
        assert(!aliasStable52(&now,&after,0));
        MGAliases52 concurrent=after;
        concurrent.legacy[3][0][2]++;
        assert(!aliasStable52(&now,&concurrent,mask));
        concurrent=after;
        concurrent.legacy[2][0][1]++;
        assert(!aliasStable52(&now,&concurrent,mask));
        concurrent=after;
        concurrent.source[2][0][2]++;
        assert(!aliasStable52(&now,&concurrent,mask));
        concurrent=after;
        concurrent.common[1][1]++;
        assert(!aliasStable52(&now,&concurrent,MGAll52));
    }
    return 0;
}
"""


def main():
    code = (SRC / 'MagiaInventory.m').read_text()
    logic = code[code.index('enum { MGMovies52='):code.index('// Run the path publication pass')]
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        runner = root / 'check'
        subprocess.run([os.environ.get('CC', 'cc'), '-Wall', '-Wextra', '-Werror', '-I', str(SRC),
                        '-x', 'c', '-', '-o', str(runner)], check=True, text=True,
                       input='#include "MagiaPaths221.h"\n' + logic + HARNESS)

        def run(op='check'):
            return subprocess.check_output([runner, op], cwd=root, text=True).strip()

        def check(mask):
            assert run() == str(mask)
            run('save')
            assert run() == '0'

        state, base = root / 'state', root / 'data'
        state.mkdir()
        (root / 'bundle').mkdir()
        for name in ['installed.plist', 'verified51.plist']:
            (state / name).write_text('v1')
        image = base / 'resource/image_native'
        other = base / 'magica/resource/image_native'
        source = image / 'mini/anime_v2'
        legacy = image / 'mini/anime'
        for folder in [source, legacy, other, image / 'scene/gacha', image / 'live2d']:
            folder.mkdir(parents=True)
        asset = source / 'mini_100600_r.ExportJson'
        asset.write_text('{}')
        alias = legacy / asset.name
        os.link(asset, alias)
        run('save')
        check(0)
        # A staged mini file must not invalidate Live2D or USM.
        (legacy / 'mini_100600_r0.png').write_bytes(b'image')
        check(4)
        (image / 'scene/gacha/Gacha.ExportJson').write_text('{}')
        (legacy / 'mini_100600_r0.png').unlink()
        check(5)
        (other / 'effect/quest_v2').mkdir(parents=True)
        check(2)
        (image / 'live2d').rmdir()
        check(8)
        (base / 'magica/resource/movie/char/high').mkdir(parents=True)
        check(16)
        (source / 'other.json').write_text('{}')
        os.link(source / 'other.json', legacy / 'other.json')
        check(4)
        alias.unlink()
        assert run('repair') == '4'
        assert alias.samefile(asset)
        run('save')
        check(0)
        for p in (state / 'installed.plist', state / 'verified51.plist', base / 'new.json'):
            p.write_text('new version')
            check(31)
        (state / 'verified51.plist').unlink()
        assert run() == 'invalid'

    # Foundation receipt handling and dispatch stay in the iOS translation unit.
    boot = code.split('BOOL magiaPublish51(BOOL changed)')[1]
    assert 'MAGIA_BUILD_ID' not in boot
    for marker in ('receipt=changed?nil:', 'unsigned mask=MGAll52',
                   'data.length==sizeof old', 'crc32(0,data.bytes,sizeof old)', 'mask=aliasMask52(&old,&before)',
                   'if(writes)changed=YES'):
        assert marker in boot, marker
    assert boot.index('unlink(') < boot.index('publishPaths51(&writes,mask,&retryQuest)') < boot.index('aliasStable52(') < boot.index('writeToFile:')
    pub = code.split('static BOOL publishPaths51(')[1].split('static void scheduleInventory51')[0]
    assert pub.index('if(!(mask&(1u<<i)))continue;') < pub.index('mg221install(')
    assert pub.index('if(!(mask&MGMovies52))return ok;') < pub.index('mg34movies(')
    assert pub.index('mg221install(base.fileSystemRepresentation,"magica/"') < pub.index('publishQuest521(base,bundle,retryQuest)')
    assert 'if([receipt[@"retryQuest521"] isEqual:@YES])mask|=1u<<1;' in boot
    assert '@"retryQuest521":@(retryQuest)' in boot
    full = code.split('static void scheduleInventory51(')[1].split('void magiaInventoryStart(')[0]
    assert full.index('if(!slim)') < full.index('unlink(receipt.fileSystemRepresentation)') < full.index('publishPaths51(')
    print('V52 alias families, both prefixes, hard-link repair and concurrent changes passed')


if __name__ == '__main__':
    main()
