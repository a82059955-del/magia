"""Exercise the production alias stamp and change mask against real files."""
import gzip
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

SRC = Path(__file__).resolve().parents[1] / 'original/cn-offline'
LIBS = ['-lz'] + ([] if sys.platform == 'darwin' else ['-lcrypto'])
HARNESS = r"""
#include <assert.h>
#include <stddef.h>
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
    if(!strcmp(argv[1],"story")){
        MGStoryStats717 stats={0};
        storyExports717("data","bundle",&stats);
        assert(aliasStamp52("data","state",&after));
        assert(aliasStable52(&now,&after,MGStory717));
        if(stats.made){
            assert(aliasMask52(&now,&after)==MGStory717);
            assert(!aliasStable52(&now,&after,0));
            MGAliases52 moved=after;
            moved.story[0][1]++;
            assert(!aliasStable52(&now,&moved,MGStory717));
        }
        printf("%u %u %u\n",stats.made,stats.kept,stats.failed);
        return 0;
    }
    FILE *f=fopen("stamp","rb");
    assert(f&&fread(&old,sizeof old,1,f)==1);
    fclose(f);
    unsigned mask=aliasMask52(&old,&now);
    assert(aliasMask52(NULL,&now)==MGAll52);
    assert(now.rules==MGAliasRules551);
    MGAliases52 upgrade={0};
    memcpy(&upgrade,&now,offsetof(MGAliases52,story));
    upgrade.rules=1;
    assert(aliasMask52(&upgrade,&now)==MGStory717);
    upgrade.rules=2;
    assert(aliasMask52(&upgrade,&now)==MGStory717);
    upgrade.movies[0][2]++;
    assert(aliasMask52(&upgrade,&now)==(MGStory717|MGMovies52));
    upgrade.common[0][1]++;
    assert(aliasMask52(&upgrade,&now)==MGAll52);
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
                        '-x', 'c', '-', '-o', str(runner), *LIBS], check=True, text=True,
                       input='#include "MagiaNative22.h"\n' + logic + HARNESS)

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
        # Both import prefixes contain literal story paths and an optional
        # general subdirectory. A change there must not rescan other families.
        story = image / 'effect/story'
        second = other / 'effect/story'
        for folder in [story, second]:
            (folder / 'general').mkdir(parents=True)
        check(32)
        original = b'{"armature_data":[{"name":"action"}]}'
        archive = gzip.compress(b'\xef\xbb\xbf \n' + original)
        outputs = [story / 'adv_eve_1191.ExportJson', story / 'general/adv_common.ExportJson',
                   second / 'adv_eve_1199.ExportJson', second / 'general/adv_wind.ExportJson']
        for path in outputs:
            path.with_suffix('.ExportJson.gz').write_bytes(archive)
        outputs[0].with_suffix('.ExportJson.gz').write_bytes(gzip.compress(original + b'\x00'))
        check(32)
        assert run('story') == '4 0 0'
        assert all(path.read_bytes() == original for path in outputs)
        check(32)
        assert run('story') == '0 4 0'
        check(0)
        outputs[-1].unlink()
        check(32)
        assert run('story') == '1 3 0'
        check(32)
        # Original raw files always win, even in the other search root or bundle.
        outputs[0].write_bytes(b'{"original":true}')
        (second / 'adv_eve_1191.ExportJson.gz').write_bytes(archive)
        bundled = root / 'bundle/resource/image_native/effect/story'
        bundled.mkdir(parents=True)
        (bundled / 'native.ExportJson').write_bytes(original)
        (story / 'native.ExportJson.gz').write_bytes(archive)
        assert run('story') == '0 6 0'
        assert outputs[0].read_bytes() == b'{"original":true}'
        assert not (second / 'adv_eve_1191.ExportJson').exists()
        assert not (story / 'native.ExportJson').exists()
        # Reject directory links, input/output links, plain masquerading as
        # gzip, incomplete streams and non-JSON without sacrificing good files.
        outside = root / 'outside'
        outside.mkdir()
        (outside / 'external.ExportJson.gz').write_bytes(archive)
        (story / 'general').rename(story / 'elsewhere')
        (story / 'general').symlink_to(outside, target_is_directory=True)
        (story / 'src.ExportJson.gz').symlink_to(outside / 'external.ExportJson.gz')
        (story / 'dst.ExportJson.gz').write_bytes(archive)
        (story / 'dst.ExportJson').symlink_to(outside / 'out')
        (story / 'plain.ExportJson.gz').write_bytes(original)
        (story / 'short.ExportJson.gz').write_bytes(archive[:-4])
        (story / 'bad.ExportJson.gz').write_bytes(gzip.compress(b'not JSON'))
        (story / 'works.ExportJson.gz').write_bytes(archive)
        check(32)
        assert run('story') == '1 5 6'
        assert (story / 'works.ExportJson').read_bytes() == original
        assert (story / 'dst.ExportJson').is_symlink()
        assert not list(story.glob('.mg22-*'))
        assert not any((story / (n+'.ExportJson')).exists() for n in ['src','dst','plain','short','bad'])
        assert [p.name for p in outside.iterdir()] == ['external.ExportJson.gz']
        check(32)
        for p in (state / 'installed.plist', state / 'verified51.plist', base / 'new.json'):
            p.write_text('new version')
            check(63)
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
    assert 'if([receipt[@"retryStory717"] isEqual:@YES])mask|=MGStory717;' in boot
    assert 'BOOL retryStory=(mask&MGStory717)&&publishStory717(&writes);' in boot
    assert '@"retryStory717":@(retryStory)' in boot
    assert 'data.length==offsetof(MGAliases52,story)' in boot
    full = code.split('static void scheduleInventory51(')[1].split('void magiaInventoryStart(')[0]
    assert full.index('if(!slim)') < full.index('unlink(receipt.fileSystemRepresentation)') < full.index('publishPaths51(')
    print('V52 aliases, V71.7 and V71.8 migration, both story roots, gzip errors, links and concurrent changes passed')


if __name__ == '__main__':
    main()
