"""Compare runtime paths only. Does not read saves, change assets or infer missing packs."""
import collections
import gzip
import json
import re
import sys
import zipfile


def audit(inventory, archive):
    actual=set()
    with gzip.open(inventory,'rt',encoding='utf-8-sig') as rows:
        for line in rows:
            fields=line.rstrip('\r\n').split('\t')
            if len(fields)>=4 and fields[0]=='actual':
                actual.add(fields[3])
    prefix='resource/image_native/bg/'
    counts=collections.Counter(p[len(prefix):].partition('/')[0] for p in actual if p.startswith(prefix))
    print('Background directories',dict(sorted(counts.items())))
    adv='resource/scenario/json/adv/'
    stats=collections.Counter()
    with zipfile.ZipFile(archive) as z:
        for name in z.namelist():
            if adv not in name or not name.endswith('.json'):
                continue
            path=adv+name.split(adv,1)[1]
            file=path.rsplit('/',1)[1]
            stats['scripts']+=1
            if path in actual:
                stats['exact']+=1
            elif adv+file in actual:
                stats['flat']+=1
            else:
                stats['not_in_snapshot']+=1
            if not re.fullmatch(r'[0-9][a-zA-Z0-9_-]{1,179}\.json',file):
                stats['unexpected_name']+=1
            try:
                groups=json.loads(z.read(name)).get('story')
                first=groups.get('group_1') if isinstance(groups,dict) else None
                if not isinstance(first,list) or not first:
                    stats['no_group_1']+=1
            except (ValueError,AttributeError):
                stats['invalid']+=1
    print('Scripts',dict(stats))


if __name__=='__main__':
    audit(*sys.argv[1:])
