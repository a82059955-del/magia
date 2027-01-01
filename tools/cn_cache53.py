"""Reusable, data-only V51 split. Never cache a signed file or a staged web app."""
import hashlib
import json
import os
from pathlib import Path
import stat
from tempfile import NamedTemporaryFile
from zipfile import BadZipFile, ZipFile

from cn_incremental55 import NativeInputs, Rebuild55, RECEIPT, previous_pack
from cn_base51 import base_fingerprint, load_base, validate_base
from cn_split51 import (BASIC, ENTRY, HEADER, LIMIT, MAGIC, SPLIT, UP, WEB, dump, make_upgrade,
                        safe, sha, stage51, write_pack)

PACK = 'MagiaDelta51.mgpack'
MANIFEST = 'resources51.json'
RULES = ('cn_cache53.py', 'cn_incremental55.py', 'cn_base51.py', 'cn_native51.py', 'cn_split51.py',
         'cn_sd44.py', 'cn_resources43.py', 'cn_general50.py', 'cn_disc_assets67.py')
CHUNK = 1 << 20


def _stream(src, dest=None):
    digest = hashlib.sha256()
    for block in iter(lambda: src.read(CHUNK), b''):
        digest.update(block)
        if dest is not None:
            dest.write(block)
    return digest.hexdigest()


def _resources(root, digest, checked=None):
    # Staging creates new inodes on every build. Compare real bytes, including
    # new files in a model group, without keying on temporary paths or dates.
    def scan(folder):
        with os.scandir(folder) as entries:
            for item in sorted(entries, key=lambda e: e.name):
                digest.update(os.fsencode(item.name) + b'\0')
                if item.is_symlink():
                    digest.update(b'L' + os.fsencode(os.readlink(item.path)) + b'\0')
                elif item.is_dir(follow_symlinks=False):
                    digest.update(b'D')
                    scan(item.path)
                elif item.is_file(follow_symlinks=False):
                    with open(item.path, 'rb') as src:
                        h = _stream(src)
                        digest.update(b'F' + h.encode())
                        if checked is not None:
                            checked[Path(item.path)] = (h, src.tell())
                else:
                    raise ValueError('Unexpected staged resource ' + item.path)
        digest.update(b'\0')
    if root.is_symlink():
        raise ValueError('Linked resource root ' + str(root))
    if root.is_dir():
        scan(root)
    else:
        digest.update(b'-')


def split_rules():
    digest = hashlib.sha256()
    for file in RULES:
        digest.update(hashlib.sha256(Path(__file__).with_name(file).read_bytes()).digest())
    return digest.hexdigest()


def split_key(app, base_id, checked=None, native=None):
    digest = hashlib.sha256((base_id+split_rules()).encode())
    # stage43 has already checked the update volumes. Include the exact staged
    # plan, which covers JS101, Pack68, localization and all reserved names.
    digest.update(hashlib.sha256((app / UP / 'plan.json').read_bytes()).digest())
    if native and native.hot:
        native_id = native.attach(checked)
    else:
        raw = hashlib.sha256()
        _resources(app / 'resource', raw, checked)
        native_id = raw.hexdigest()
        if native:
            native.seal(checked, base_id, native_id)
    digest.update(native_id.encode())
    # Generated after NativeInputs takes its source snapshot. Bind these
    # two files even on a code-only hit, with no walk of the native tree.
    from cn_disc_assets67 import FILES
    for name in FILES:
        path = app / name
        if path.is_file():
            data = path.read_bytes()
            identity = sha(data)
            digest.update(name.encode() + identity.encode())
            if checked is not None:
                checked[path] = identity, len(data)
    _resources(app / WEB / 'resource/image_web', digest, checked)
    return digest.hexdigest()


def _members(app, folder):
    return {'base51.txt': app / BASIC, MANIFEST: folder / MANIFEST, PACK: folder / PACK}


def _save(cache, key, members, stamps, receipt=None):
    # Publish everything with one rename. Readers always see a complete generation.
    with NamedTemporaryFile(dir=cache.parent, delete=False) as tmp:
        name = Path(tmp.name)
    try:
        with ZipFile(name, 'w') as archive:
            proof = {'key': key}
            if receipt:
                data = dump(receipt)
                archive.writestr(RECEIPT, data)
                proof[RECEIPT] = sha(data)
            for member, path in members.items():
                with path.open('rb') as src, archive.open(member, 'w', force_zip64=True) as dest:
                    if _identity(os.fstat(src.fileno())) != stamps[member]:
                        raise ValueError('Changed split output ' + member)
                    proof[member] = _stream(src, dest)
                    if _identity(os.fstat(src.fileno())) != stamps[member]:
                        raise ValueError('Changed split output ' + member)
            archive.writestr('proof.json', dump(proof))
        os.replace(name, cache)
    finally:
        name.unlink(missing_ok=True)


def _identity(st):
    if not stat.S_ISREG(st.st_mode):
        raise ValueError('Expected a regular split output file')
    return st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns


def verified_sizes(verified, pack, raw):
    """Reuse a successful restore only for that exact manifest and output file."""
    if (verified and verified['manifest'] == sha(raw)
            and verified['file'] == _identity(Path(pack).lstat())):
        return verified['sizes']
    return None


def _copy_pack(src, dest, sizes):
    # A published cache stores the previously decoded pack verbatim. Check the
    # complete compressed bytes, ZIP CRC and each member header while copying.
    # Avoid a second GB-scale inflate on every logic-only rebuild.
    digest = hashlib.sha256()

    def take(n):
        block = src.read(n)
        if len(block) != n:
            raise ValueError('Truncated split cache pack')
        digest.update(block)
        dest.write(block)
        return block

    if len(sizes) > 100000 or HEADER.unpack(take(HEADER.size)) != (MAGIC, len(sizes)):
        raise ValueError('Cached .mgpack member count mismatch')
    for expected, size in sorted(sizes.items()):
        h, n, remaining = ENTRY.unpack(take(ENTRY.size))
        if h.hex() != expected or n != size or not 0 < remaining <= LIMIT + CHUNK:
            raise ValueError('Cached .mgpack entry mismatch')
        while remaining:
            amount = min(CHUNK, remaining)
            take(amount)
            remaining -= amount
    if src.read(1):
        raise ValueError('Trailing cached .mgpack data')
    return digest.hexdigest()


def _validate(app, raw, checked, omitted=None):
    info = json.loads(raw)
    if (info['schema'] != 51 or sha((app / BASIC).read_bytes()) != info['checklist']
            or sha((app / UP / 'plan.json').read_bytes()) != info['plan']):
        raise ValueError('Cached manifest mismatch')
    removed, sizes = set(), {}
    if omitted and not omitted.keys() <= info['updates'].keys():
        raise ValueError('Cached manifest requires omitted updates in the IPA')
    for kind, prefix in (('updates', UP), ('native', ''), ('web', WEB)):
        if not isinstance(info[kind], dict):
            raise ValueError('Invalid cached group ' + kind)
        for path, row in info[kind].items():
            if not safe(path) or not isinstance(row, dict):
                raise ValueError('Invalid cached resource name')
            source = app / prefix / path
            if kind == 'updates' and omitted and path in omitted:
                if os.path.lexists(source):
                    raise ValueError('Unexpected staged update '+path)
                actual = omitted[path]
            elif kind == 'updates':
                # The update plan alone cannot catch a post-staging local edit.
                with source.open('rb') as stream:
                    actual = _stream(stream), stream.tell()
            else:
                # Reuse bytes already checked in split_key, not the cache's rows.
                actual = checked.get(source)
            h, n = row['sha'], row['bytes']
            if actual != (h, n) or type(n) is not int or not 0 < n <= LIMIT:
                raise ValueError('Staged ' + kind.rstrip('s') + ' changed ' + path)
            if row['source'] == 'delta':
                sizes[h] = n
            elif row['source'] != 'base':
                raise ValueError('Invalid cached provider ' + path)
            removed.add(prefix + path)
    return removed, sizes


def _restore(cache, key, app, folder, checked, verified, native=None, published=None):
    if cache.is_symlink() or not cache.is_file():
        return None
    with ZipFile(cache) as archive:
        members = _members(app, folder)
        extra = [RECEIPT] if native and native.hot else []
        if sorted(archive.namelist()) != sorted([*members, 'proof.json']+extra):
            return None
        if (any(x.compress_type or x.compress_size != x.file_size for x in archive.infolist())
                or archive.getinfo('proof.json').file_size > 4096):
            return None
        proof = json.loads(archive.read('proof.json'))
        if not isinstance(proof, dict) or proof.get('key') != key:
            return None
        if extra and proof.get(RECEIPT) != sha(dump(native.receipt)):
            raise ValueError('Split snapshot changed during staging')
        for member in ('base51.txt', MANIFEST):
            path = members[member]
            with archive.open(member) as src, path.open('wb') as dest:
                if _stream(src, dest) != proof[member]:
                    raise ValueError('Changed cache member ' + member)
        raw = members[MANIFEST].read_bytes()
        removed, sizes = _validate(app, raw, checked, native.omitted_updates if extra else None)
        if extra:
            native.stage_kept(removed)
        prior = previous_pack(cache, published, proof[PACK])
        if prior:
            verified.update(pack=published, reuse=prior)
            identity = tuple(prior['stamp'])
        else:
            with archive.open(PACK) as src, members[PACK].open('wb') as dest:
                if _copy_pack(src, dest, sizes) != proof[PACK]:
                    raise ValueError('Changed cache member ' + PACK)
                dest.flush()
                identity = _identity(os.fstat(dest.fileno()))
    (app / SPLIT).write_bytes(raw)
    verified.update(sizes=sizes, file=identity, manifest=sha(raw))
    return removed


def prepare_split(app, base, folder, previous=None, cache=None, refresh=False, *, verified=None, native=None, published=None):
    """Return omissions, an optional fresh index and a deferred cache publisher."""
    app, base, folder = Path(app), Path(base), Path(folder)
    if verified is None:
        verified = {}
    else:
        verified.clear()
    folder.mkdir(parents=True, exist_ok=True)
    if previous and Path(previous).resolve() == (folder / MANIFEST).resolve():
        raise ValueError('Choose a separate folder for the previous manifest')
    if cache is not None:
        cache = Path(cache)
        base_id = native.base_id if native and native.hot else base_fingerprint(base)
        checked = {}
        key = split_key(app, base_id, checked, native)
        if not refresh:
            try:
                removed = _restore(cache, key, app, folder, checked, verified, native, published)
            except (OSError, BadZipFile, ValueError, KeyError, TypeError, EOFError) as error:
                print('V53 split cache rejected:', error)
                removed = None
            if removed is not None:
                if previous:
                    output = folder / 'MagiaUpgrade51.mgpack'
                    raw = (folder / MANIFEST).read_bytes()
                    if Path(previous).read_bytes() == raw:
                        write_pack(output, {})
                        print('V51 incremental members 0')
                    else:
                        full = verified.get('pack', folder / PACK)
                        make_upgrade(previous, folder / MANIFEST, full, output,
                                     verified=verified_sizes(verified, full, raw))
                print('V53 split cache hit, reused V51 manifest and cumulative pack')
                return removed, None, None
        if native and native.hot:
            # The current staging tree intentionally lacks omitted data.
            # Re-stage from the input once if any other split check fails.
            raise Rebuild55('Split inputs or cached data changed')
        del checked
        print('V53 split cache refresh' if refresh else 'V53 split cache miss')

    index = load_base(base)
    validate_base(index)
    removed = stage51(app, index, folder, previous)
    if cache is None:
        return removed, index, None
    if base_fingerprint(base) != base_id:
        raise ValueError('Base changed during split')

    # Never publish a different generation than the one stage51 verified.
    members = _members(app, folder)
    stamps = {name: _identity(path.lstat()) for name, path in members.items()}

    def publish(destination=cache):
        try:
            _save(destination, key, members, stamps, native.receipt if native else None)
        except OSError as error:
            print('V53 split cache not saved:', error)

    return removed, index, publish
