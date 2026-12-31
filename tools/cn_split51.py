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
import stat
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


GROUPS = ('updates', 'native', 'web')


def delta_sizes(info):
    result = {}
    for kind in GROUPS:
        for row in info[kind].values():
            h, n = row['sha'], row['bytes']
            if not re.fullmatch('[a-f0-9]{64}', h) or type(n) is not int or not 0 < n <= LIMIT:
                raise ValueError('Invalid resource identity')
            if row['source'] == 'delta' and result.setdefault(h, n) != n:
                raise ValueError('Inconsistent resource size')
    return result


def dependencies(info):
    return set(delta_sizes(info))


def make_upgrade(previous, current, full, output, *, verified=None):
    """Copy verified compressed records without recompressing the cumulative pack."""
    if Path(output).resolve() in {Path(p).resolve() for p in [previous, current, full]}:
        raise ValueError('Choose a separate patch filename')
    old, new = [json.loads(Path(p).read_bytes()) for p in [previous, current]]
    if any(x.get('schema') != 51 for x in [old, new]) or old['basis'] != new['basis']:
        raise ValueError('Base packs differ, use the new cumulative .mgpack')
    needed = set()
    for kind in GROUPS:
        for key, row in new[kind].items():
            prior = old[kind].get(key, {})
            if row['source'] == 'delta' and any(prior.get(k) != row[k] for k in ('path', 'sha', 'bytes', 'source')):
                needed.add(row['sha'])
    sizes = delta_sizes(new)
    if verified is None:
        verified = {k: len(data) for k, data in read_pack(full)}
    if verified != sizes:
        raise ValueError('Cumulative pack does not match this release')
    with tempfile.TemporaryDirectory(dir=Path(output).parent) as tmp:
        staged = Path(tmp) / 'upgrade.mgpack'
        with Path(full).open('rb') as src, staged.open('wb') as out:
            if src.read(HEADER.size) != HEADER.pack(MAGIC, len(sizes)):
                raise ValueError('Invalid cumulative header')
            out.write(HEADER.pack(MAGIC, len(needed)))
            for h, n in sorted(sizes.items()):
                header = src.read(ENTRY.size)
                if len(header) != ENTRY.size:
                    raise ValueError('Truncated member')
                raw, size, remaining = ENTRY.unpack(header)
                if raw.hex() != h or size != n or not 0 < remaining <= LIMIT + 1048576:
                    raise ValueError('Wrong cumulative member')
                if h not in needed:
                    src.seek(remaining, 1)
                    continue
                out.write(header)
                while remaining:
                    data = src.read(min(remaining, 1 << 20))
                    if not data:
                        raise ValueError('Truncated member data')
                    out.write(data)
                    remaining -= len(data)
            if src.tell() != os.fstat(src.fileno()).st_size:
                raise ValueError('Incorrect cumulative length')
        if {k: len(data) for k, data in read_pack(staged)} != {k: sizes[k] for k in needed}:
            raise ValueError('Bad incremental pack')
        os.replace(staged, output)
    print('V51 incremental members', len(needed))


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


def reusable55(path):
    return safe(path) and path.startswith(('resource/image_native/', 'resource/scenario/',
            'resource/sound_native/', 'resource/movie/', 'magica/resource/image_web/'))


def reuse55(info, index, reserved):
    """After direct matches, find byte-identical data under another stable name.

    The donor name is only used on import. Never change an engine path, reuse
    a staged overwrite, infer content from a filename, or adopt a CDN chunk.
    """
    pending = {}
    for kind in GROUPS:
        for row in info[kind].values():
            if row['source'] == 'delta':
                pending.setdefault((row['sha'], row['bytes']), []).append(row)
    if not pending:
        return
    for path in sorted(index):
        identity = index[path]
        if identity not in pending or path.casefold() in reserved or not reusable55(path):
            continue
        for row in pending.pop(identity):
            row.update(source='base', reuse=path)
        if not pending:
            break


def alias_inputs551(app, retained):
    """Hash the retained bundle inputs to mg221install and mg34movies.

    The signed split manifest already covers all removed files and staged
    overrides. Reuse the cold planner's path list. Hot builds reuse the
    resulting manifest without walking any native directories here.
    """
    prefixes = tuple('resource/image_native/'+old+'/' for old,_ in PAIRS) + (
        'resource/movie/char/', 'resource/movie/other/')
    digest = hashlib.sha256()
    for key in sorted(retained):
        if not key.startswith(prefixes) or not safe(key):
            continue
        path = app/key
        st = path.lstat()
        if stat.S_ISLNK(st.st_mode):
            digest.update(dump([key,'link',os.readlink(path)])+b'\n')
            continue
        if not stat.S_ISREG(st.st_mode):
            raise ValueError('Unexpected alias input '+key)
        content = hashlib.sha256()
        with os.fdopen(os.open(path,os.O_RDONLY|os.O_NOFOLLOW),'rb') as src:
            if not os.path.samestat(st,os.fstat(src.fileno())):
                raise ValueError('Changed alias input '+key)
            for chunk in iter(lambda:src.read(1 << 20), b''):
                content.update(chunk)
            if src.tell() != st.st_size:
                raise ValueError('Changed alias length '+key)
        digest.update(dump([key,st.st_size,content.hexdigest()])+b'\n')
    return digest.hexdigest()


def external_update51(key, row):
    return (row['layer'] in ('JS101','Pack68','shared-localization')
            and row['policy'] in ('delta','known')
            and not key.startswith('resource/scenario/json/general/'))


def stage51(app,index,dest,previous=None):
    from cn_native51 import native_sources55
    app,dest=Path(app),Path(dest)
    plan=json.loads((app/UP/'plan.json').read_bytes())
    if previous and Path(previous).resolve()==(dest/'resources51.json').resolve():
        raise ValueError('Choose a separate folder for the previous manifest')
    info=dict(schema=51,basis=basis_hash(index),
              plan=sha((app/UP/'plan.json').read_bytes()),updates={},native={},web={})
    skip=set()
    sources={}
    reserved={p for name in plan for p in aliases(name)}
    folded={p.casefold() for p in reserved}
    def matches(name,h,n):
        return index.get(name)==(h,n)
    def add(section,key,file,provider,source,identity=None):
        if identity is None:
            data=(app/file).read_bytes()
            identity=sha(data),len(data)
        row=dict(path=provider,bytes=identity[1],sha=identity[0],source=source)
        if not safe(key) or not safe(provider) or not 0<row['bytes']<=LIMIT:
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
        if not external_update51(key,row):
            continue
        path=external(key)
        source='base' if matches(path,row['sha'],row['bytes']) else 'delta'
        add('updates',key,UP+key,path,source)
        if info['updates'][key]['sha']!=row['sha'] or info['updates'][key]['bytes']!=row['bytes']:
            raise ValueError('Staged update changed '+key)
    images=sorted((app/WEB/'resource/image_web').rglob('*'))
    seen=set()
    for path in images:
        key=path.relative_to(app/WEB).as_posix().casefold()
        if key in seen:
            folded.add(key)
        seen.add(key)
    for path in images:
        if not path.is_file() or path.is_symlink() or path.suffix.lower() not in ('.jpg','.png','.jpeg'):
            continue
        key=path.relative_to(app/WEB).as_posix()
        provider=external(key)
        if key.casefold() in folded or provider.casefold() in folded or not safe(provider) or not 8<=path.stat().st_size<=16*1024**2:
            continue
        # Keep anything the native mgCheckFile image reader would reject.
        data=path.read_bytes()
        if not data.startswith((b'\x89PNG\r\n\x1a\n', b'\xff\xd8\xff')):
            continue
        identity=sha(data),len(data)
        add('web',key,WEB+key,provider,'base' if matches(provider,*identity) else 'delta',identity)
    input_paths=set()
    for key,provider,source,identity in native_sources55(app,index,reserved,input_paths=input_paths):
        if not key.startswith('resource/') or key in reserved or provider in reserved:
            raise ValueError('Conflicting V51 native file '+key)
        add('native',key,key,provider,source,identity)
    info['aliasInputs551']=alias_inputs551(app,input_paths-skip)
    reuse55(info,index,folded)
    sources={h:sources[h] for h in dependencies(info)}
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
        make_upgrade(previous,dest/'resources51.json',full,dest/'MagiaUpgrade51.mgpack',verified=delta_sizes(info))
    print('V51 split',json.dumps(report),'cumulative bytes',full.stat().st_size)
    return skip


def verify51(ipa,prefix,folder,index=None,*,verified=None):
    from cn_native51 import movable55
    app=prefix.split(WEB)[0]
    raw=ipa.read(app+SPLIT)
    info=json.loads(raw)
    folder=Path(folder)
    if info.get('schema')!=51 or (folder/'resources51.json').read_bytes()!=raw:
        raise ValueError('Invalid V51 manifest')
    if sha(ipa.read(app+BASIC))!=info['checklist'] or sha(ipa.read(app+UP+'plan.json'))!=info['plan']:
        raise ValueError('Mismatched V51 baseline or update plan')
    reserved={p.casefold() for name in json.loads(ipa.read(app+UP+'plan.json')) for p in aliases(name)}
    if verified is None:
        verified={h:len(data) for h,data in read_pack(folder/'MagiaDelta51.mgpack')}
    if verified!=delta_sizes(info):
        raise ValueError('Invalid V51 cumulative update')
    if index is not None and (info['basis']!=basis_hash(index) or
            ipa.read(app+BASIC)!=''.join(k+'\n' for k in base_files(index,info['updates'])).encode()):
        raise ValueError('Bad V51 baseline index or paths')
    for kind,where in (('updates',UP),('web',WEB),('native','')):
        for key,row in info[kind].items():
            path=row['path']
            if (app+where+key in ipa.NameToInfo or not safe(key) or not safe(path)
                or row['source'] not in ('base','delta')
                or (kind!='updates' and (key.casefold() in reserved or path.casefold() in reserved))
                or (kind=='native' and row['source']=='delta' and (path!=key or not movable55(key)))
                or (kind=='web' and (not key.startswith('resource/image_web/') or
                    not key.lower().endswith(('.png','.jpg','.jpeg'))))
                or (kind=='native' and path not in set(aliases(key))|{key})
                or (kind!='native' and path!=external(key))):
                raise ValueError('Invalid V51 split row '+key)
            donor=row.get('reuse',path)
            if 'reuse' in row and (row['source']!='base' or not reusable55(donor)
                    or donor.casefold() in reserved or path!=external(key)):
                raise ValueError('Unsafe V55 provider '+key)
            if row['source']=='base' and index is not None and index.get(donor)!=(row['sha'],row['bytes']):
                raise ValueError('V51 base file mismatch '+key)
    if len(ipa.namelist())!=len(set(ipa.namelist())):
        raise ValueError('Repeated IPA path')
    return info


if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Build a V51 upgrade from two releases and the current cumulative pack')
    for field in ('previous_manifest','current_manifest','current_pack','output'):
        parser.add_argument(field,type=Path)
    make_upgrade(*vars(parser.parse_args()).values())
