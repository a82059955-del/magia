"""V51. Divide the staged build into signed code, reusable data and a data-only pack.

Only the signed IPA supplies paths. The pack is a stream of hash-addressed zlib
members, not an archive of user-selected filesystem destinations.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import tempfile
import zlib

MAGIC = b'MGPK51\r\n'
HEADER = struct.Struct('>8sI')
ENTRY = struct.Struct('>32sII')
LIMIT = 128 * 1024**2
SPLIT = 'offline-web/resources51.json'
WEB = 'offline-web/www/magica/'
UP = 'offline-web/updates43/'
BASIC = 'offline-web/base51.txt'
PAIRS = (('mini/anime','mini/anime_v2'), ('scene/gacha','scene/gacha_v2'),
         ('effect/quest','effect/quest_v2'), ('live2d','live2d_v4'))


def sha(data):
    return hashlib.sha256(data).hexdigest()


def dump(obj):
    return json.dumps(obj, sort_keys=True, separators=(',',':'), ensure_ascii=False).encode()


def safe(name):
    return bool(re.fullmatch(r'[A-Za-z0-9_/-][A-Za-z0-9_./-]{0,439}',name)
                and not name.startswith('/') and '/.' not in name and '//' not in name
                and not name.endswith('/') and '..' not in name)


def external(key):
    return 'magica/'+key if key.startswith('resource/image_web/') else key


def aliases(key):
    yield key
    if key.startswith('resource/image_web/'):
        yield 'magica/'+key
    for a,b in PAIRS:
        for left,right in ((a,b),(b,a)):
            head='resource/image_native/'+left+'/'
            if key.startswith(head):
                yield 'resource/image_native/'+right+'/'+key[len(head):]


def read_pack(file):
    """Bound both the input and output of every member, including truncated streams."""
    with Path(file).open('rb') as src:
        def take(n):
            data=src.read(n)
            if len(data)!=n:
                raise ValueError('Truncated .mgpack')
            return data
        magic,count=HEADER.unpack(take(HEADER.size))
        if magic!=MAGIC or count>100000:
            raise ValueError('Invalid .mgpack header')
        previous=''
        for _ in range(count):
            raw,n,size=ENTRY.unpack(take(ENTRY.size))
            key=raw.hex()
            if key<=previous or not 0<n<=LIMIT or not 0<size<=LIMIT+1048576:
                raise ValueError('Invalid .mgpack member')
            previous=key
            stream=zlib.decompressobj()
            try:
                data=stream.decompress(take(size),n+1)
            except zlib.error as error:
                raise ValueError('Corrupt .mgpack data '+key) from error
            if len(data)!=n or not stream.eof or stream.unused_data or stream.unconsumed_tail or sha(data)!=key:
                raise ValueError('Invalid .mgpack data '+key)
            yield key,data
        if src.read(1):
            raise ValueError('Trailing .mgpack bytes')


def write_pack(path, sources):
    """Values are readable paths or bytes. Verify the file before publishing."""
    path=Path(path)
    if len(sources)>100000:
        raise ValueError('Too many resources')
    with tempfile.TemporaryDirectory(dir=path.parent) as tmp:
        staged=Path(tmp)/'out.mgpack'
        with staged.open('wb') as dest:
            dest.write(HEADER.pack(MAGIC,len(sources)))
            for key,item in sorted(sources.items()):
                data=item if isinstance(item,bytes) else item.read_bytes()
                if not 0<len(data)<=LIMIT or sha(data)!=key:
                    raise ValueError('Mismatched .mgpack input '+key)
                body=zlib.compress(data,6)
                dest.write(ENTRY.pack(bytes.fromhex(key),len(data),len(body)))
                dest.write(body)
        if {k for k,_ in read_pack(staged)} != set(sources):
            raise ValueError('Bad .mgpack output')
        os.replace(staged,path)


def dependencies(info):
    return {row['sha'] for row in info['updates'].values() if row['source']=='delta'}


def make_upgrade(previous, current, full, output):
    """Select only new hashes. An upgrade is for a verified previous installation."""
    if Path(output).resolve() in {Path(p).resolve() for p in [previous,current,full]}:
        raise ValueError('Choose a separate patch filename')
    old,new=[json.loads(Path(p).read_bytes()) for p in [previous,current]]
    if any(x.get('schema')!=51 for x in [old,new]) or old['basis']!=new['basis']:
        raise ValueError('Base packs differ, use the new cumulative .mgpack')
    # Only count bytes previously published at the same destination. V43 can
    # preserve local customizations, so the cumulative file is always retained.
    needed={r['sha'] for k,r in new['updates'].items() if r['source']=='delta'
            and old['updates'].get(k,{}).get('sha')!=r['sha']}
    with tempfile.TemporaryDirectory(dir=Path(output).parent) as tmp:
        sources={}
        seen=set()
        for key,data in read_pack(full):
            seen.add(key)
            if key in needed:
                file=Path(tmp)/key
                file.write_bytes(data)
                sources[key]=file
        if seen!=dependencies(new):
            raise ValueError('Cumulative pack does not match this release')
        write_pack(output,sources)
    print('V51 incremental members',len(needed))


def base_files(index,updates):
    """First-install existence scan of actual regular files. Do not infer paths from CDN chunks."""
    roots=('resource/image_native/', 'resource/movie/', 'resource/scenario/',
           'resource/sound_native/', 'magica/resource/image_web/', 'package/')
    support={'madomagi.db','asset_main.json','asset_voice.json','asset_fullvoice.json',
             'asset_movieall_high.json','asset_config.json','asset_char_list.json'}
    # These destinations are checked against their final hashes separately.
    # A supplied update can repair a missing old file.
    managed={r['path'] for r in updates.values()}
    for name,(_,size) in sorted(index.items()):
        if name not in managed and (name.startswith(roots) or name in support) and size and safe(name):
            yield name


def basis_hash(index):
    basis=hashlib.sha256()
    for name,(h,n) in sorted(index.items()):
        basis.update(dump([name,h,n])+b'\n')
    return basis.hexdigest()


def stage51(app,index,dest,previous=None):
    from cn_native51 import native_candidates
    app,dest=Path(app),Path(dest)
    plan=json.loads((app/UP/'plan.json').read_bytes())
    if previous and Path(previous).resolve()==(dest/'resources51.json').resolve():
        raise ValueError('Choose a separate folder for the previous manifest')
    info=dict(schema=51,basis=basis_hash(index),
              plan=sha((app/UP/'plan.json').read_bytes()),updates={},native={},web={})
    skip=set()
    sources={}
    reserved={p for name in plan for p in aliases(name)}
    def matches(name,h,n):
        return index.get(name)==(h,n)
    def add(section,key,file,provider,source):
        data=(app/file).read_bytes()
        row=dict(path=provider,bytes=len(data),sha=sha(data),source=source)
        if not safe(key) or not safe(provider) or not 0<len(data)<=LIMIT:
            raise ValueError('Unsafe V51 resource '+file)
        if source=='base' and not matches(provider,row['sha'],row['bytes']):
            raise ValueError('Resource not proven in base '+file)
        if source=='delta':
            sources[row['sha']]=app/file
        info[section][key]=row
        skip.add(file)
    # Preserve iOS repairs, SD44, the paired native and gallery scenario files,
    # and all predicates that depend on the contents of the original bundle.
    for key,row in sorted(plan.items()):
        if row['layer'] not in ('JS101','Pack68','shared-localization') or row['policy'] not in ('delta','known'):
            continue
        if key.startswith('resource/scenario/json/general/'):
            continue
        path=external(key)
        source='base' if matches(path,row['sha'],row['bytes']) else 'delta'
        add('updates',key,UP+key,path,source)
        if info['updates'][key]['sha']!=row['sha'] or info['updates'][key]['bytes']!=row['bytes']:
            raise ValueError('Staged update changed '+key)
    for path in sorted((app/WEB/'resource/image_web').rglob('*')):
        if not path.is_file() or path.is_symlink() or path.suffix.lower() not in ('.jpg','.png','.jpeg'):
            continue
        key=path.relative_to(app/WEB).as_posix()
        provider=external(key)
        if key in reserved or not safe(provider) or not 8<=path.stat().st_size<=16*1024**2:
            continue
        # Keep anything the native mgCheckFile image reader would reject.
        data=path.read_bytes()
        if (not data.startswith((b'\x89PNG\r\n\x1a\n', b'\xff\xd8\xff')) or
                not matches(provider,sha(data),len(data))):
            continue
        add('web',key,WEB+key,provider,'base')
    for key,provider in sorted(native_candidates(app,matches,reserved).items()):
        if not key.startswith('resource/') or key in reserved or provider in reserved:
            raise ValueError('Conflicting V51 native file '+key)
        add('native',key,key,provider,'base')
    baseline=''.join(k+'\n' for k in base_files(index,info['updates'])).encode()
    (app/BASIC).write_bytes(baseline)
    info['checklist']=sha(baseline)
    report={}
    for kind in ('updates','web','native'):
        for source in ('base','delta'):
            selected=[row for row in info[kind].values() if row['source']==source]
            report[kind+'_'+source]={'files':len(selected),'bytes':sum(r['bytes'] for r in selected)}
    info['report']=report
    raw=dump(info)
    (app/SPLIT).write_bytes(raw)
    dest.mkdir(parents=True,exist_ok=True)
    (dest/'resources51.json').write_bytes(raw)
    full=dest/'MagiaDelta51.mgpack'
    write_pack(full,sources)
    if previous:
        make_upgrade(previous,dest/'resources51.json',full,dest/'MagiaUpgrade51.mgpack')
    print('V51 split',json.dumps(report),'cumulative bytes',full.stat().st_size)
    return skip


def verify51(ipa,prefix,folder,index=None):
    app=prefix.split(WEB)[0]
    raw=ipa.read(app+SPLIT)
    info=json.loads(raw)
    folder=Path(folder)
    if info.get('schema')!=51 or (folder/'resources51.json').read_bytes()!=raw:
        raise ValueError('Invalid V51 manifest')
    if sha(ipa.read(app+BASIC))!=info['checklist'] or sha(ipa.read(app+UP+'plan.json'))!=info['plan']:
        raise ValueError('Mismatched V51 baseline or update plan')
    if {h for h,_ in read_pack(folder/'MagiaDelta51.mgpack')}!=dependencies(info):
        raise ValueError('Invalid V51 cumulative update')
    if index is not None and (info['basis']!=basis_hash(index) or
            ipa.read(app+BASIC)!=''.join(k+'\n' for k in base_files(index,info['updates'])).encode()):
        raise ValueError('Bad V51 baseline index or paths')
    for kind,where in (('updates',UP),('web',WEB),('native','')):
        for key,row in info[kind].items():
            path=row['path']
            if (app+where+key in ipa.NameToInfo or not safe(key) or not safe(path)
                or row['source'] not in (('base','delta') if kind=='updates' else ('base',))
                or (kind=='native' and path not in set(aliases(key))|{key})
                or (kind!='native' and path!=external(key))):
                raise ValueError('Invalid V51 split row '+key)
            if row['source']=='base' and index is not None and index.get(path)!=(row['sha'],row['bytes']):
                raise ValueError('V51 base file mismatch '+key)
    if len(ipa.namelist())!=len(set(ipa.namelist())):
        raise ValueError('Repeated IPA path')
    return info


if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Build a V51 upgrade from two releases and the current cumulative pack')
    for field in ('previous_manifest','current_manifest','current_pack','output'):
        parser.add_argument(field,type=Path)
    make_upgrade(*vars(parser.parse_args()).values())
