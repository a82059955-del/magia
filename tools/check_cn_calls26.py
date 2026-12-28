"""Compare literal resource references with actual V24 TSV paths, not manifest entries."""
from collections import Counter
import gzip
import sys

def compare(calls, audit):
    with gzip.open(audit,'rt',encoding='utf8') as src:
        actual={row[3] for row in (line.split('\t') for line in src)
                if row[0]=='actual' and int(row[4])>0}
    tally=Counter()
    legacy=Counter()
    pairs=('image_native/mini/anime_v2/','image_native/scene/gacha_v2/',
           'image_native/effect/quest_v2/','image_native/live2d_v4/')
    with open(calls,encoding='utf8') as src:
        for line in src:
            path=line.strip().removeprefix('/magica/resource/')
            kind=path.partition('/')[0]
            if kind not in {'image_native','image_web','sound_native','scenario','movie'}:
                continue
            hit='resource/'+path in actual
            tally[kind,hit]+=1
            if path.startswith(pairs):
                prefix=next(p for p in pairs if path.startswith(p))
                dest='resource/'+prefix[:-4]+'/'+path[len(prefix):]
                legacy[prefix,dest in actual]+=1
                if dest not in actual:print('legacy absent',dest)
            if not hit:print('unmatched',path)
    for prefix in pairs:
        print(prefix,'legacy matched',legacy[prefix,True],'unmatched',legacy[prefix,False])
    for kind in sorted({k for k,_ in tally}):
        print(kind,'matched',tally[kind,True],'unmatched',tally[kind,False])
if __name__=='__main__':
    compare(*sys.argv[1:])
