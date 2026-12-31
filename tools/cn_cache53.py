"""Reusable, data-only V51 split. Never cache a signed file or a staged web app."""
import hashlib
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import BadZipFile, ZipFile

from cn_base51 import base_fingerprint, load_base, validate_base
from cn_split51 import BASIC, SPLIT, UP, WEB, dump, make_upgrade, safe, sha, stage51, write_pack

PACK = 'MagiaDelta51.mgpack'
MANIFEST = 'resources51.json'
RULES = ('cn_cache53.py', 'cn_base51.py', 'cn_native51.py', 'cn_split51.py', 'cn_sd44.py')
CHUNK = 1 << 20


def _stream(src, dest=None):
    digest = hashlib.sha256()
    for block in iter(lambda: src.read(CHUNK), b''):
        digest.update(block)
        if dest is not None:
            dest.write(block)
    return digest.hexdigest()


def _resources(root, digest):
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
                        digest.update(b'F' + _stream(src).encode())
                else:
                    raise ValueError('Unexpected staged resource ' + item.path)
        digest.update(b'\0')
    if root.is_symlink():
        raise ValueError('Linked resource root ' + str(root))
    if root.is_dir():
        scan(root)
    else:
        digest.update(b'-')


def split_key(app, base_id):
    digest = hashlib.sha256(base_id.encode())
    for file in RULES:
        digest.update(hashlib.sha256(Path(__file__).with_name(file).read_bytes()).digest())
    # stage43 has already checked the update volumes. Include the exact staged
    # plan, which covers JS101, Pack68, localization and all reserved names.
    digest.update(hashlib.sha256((app / UP / 'plan.json').read_bytes()).digest())
    _resources(app / 'resource', digest)
    _resources(app / WEB / 'resource/image_web', digest)
    return digest.hexdigest()


def _members(app, folder):
    return {'base51.txt': app / BASIC, MANIFEST: folder / MANIFEST, PACK: folder / PACK}


def _save(cache, key, app, folder):
    # Publish everything with one rename. Readers always see a complete generation.
    with NamedTemporaryFile(dir=cache.parent, delete=False) as tmp:
        name = Path(tmp.name)
    try:
        with ZipFile(name, 'w') as archive:
            proof = {'key': key}
            for member, path in _members(app, folder).items():
                with path.open('rb') as src, archive.open(member, 'w', force_zip64=True) as dest:
                    proof[member] = _stream(src, dest)
            archive.writestr('proof.json', dump(proof))
        os.replace(name, cache)
    finally:
        name.unlink(missing_ok=True)


def _restore(cache, key, app, folder):
    if cache.is_symlink() or not cache.is_file():
        return None
    with ZipFile(cache) as archive:
        members = _members(app, folder)
        if sorted(archive.namelist()) != sorted([*members, 'proof.json']):
            return None
        if any(x.compress_type or x.compress_size != x.file_size for x in archive.infolist()):
            return None
        proof = json.loads(archive.read('proof.json'))
        if not isinstance(proof, dict) or proof.get('key') != key:
            return None
        for member, path in members.items():
            with archive.open(member) as src, path.open('wb') as dest:
                if _stream(src, dest) != proof[member]:
                    raise ValueError('Changed cache member ' + member)
    raw = (folder / MANIFEST).read_bytes()
    info = json.loads(raw)
    if (info['schema'] != 51 or sha((app / BASIC).read_bytes()) != info['checklist']
            or sha((app / UP / 'plan.json').read_bytes()) != info['plan']):
        raise ValueError('Cached manifest mismatch')
    # verify43 sees only the manifest for omitted updates. Preserve stage51's
    # guarantee that a local edit made after plan generation cannot disappear.
    for path, row in info['updates'].items():
        if not safe(path):
            raise ValueError('Invalid cached update name')
        source = app / UP / path
        with source.open('rb') as stream:
            if source.stat().st_size != row['bytes'] or _stream(stream) != row['sha']:
                raise ValueError('Staged update changed ' + path)
    (app / SPLIT).write_bytes(raw)
    return {prefix + path for kind, prefix in (('updates', UP), ('native', ''), ('web', WEB))
            for path in info[kind]}


def prepare_split(app, base, folder, previous=None, cache=None, refresh=False):
    """Return omissions, an optional fresh index and a deferred cache publisher."""
    app, base, folder = Path(app), Path(base), Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    if previous and Path(previous).resolve() == (folder / MANIFEST).resolve():
        raise ValueError('Choose a separate folder for the previous manifest')
    if cache is not None:
        cache = Path(cache)
        base_id = base_fingerprint(base)
        key = split_key(app, base_id)
        if not refresh:
            try:
                removed = _restore(cache, key, app, folder)
            except (OSError, BadZipFile, ValueError, KeyError, TypeError, EOFError) as error:
                print('V53 split cache rejected:', error)
                removed = None
            if removed is not None:
                if previous:
                    output = folder / 'MagiaUpgrade51.mgpack'
                    if Path(previous).read_bytes() == (folder / MANIFEST).read_bytes():
                        write_pack(output, {})
                        print('V51 incremental members 0')
                    else:
                        make_upgrade(previous, folder / MANIFEST, folder / PACK, output)
                print('V53 split cache hit, reused V51 manifest and cumulative pack')
                return removed, None, None
        print('V53 split cache refresh' if refresh else 'V53 split cache miss')

    index = load_base(base)
    validate_base(index)
    removed = stage51(app, index, folder, previous)
    if cache is None:
        return removed, index, None
    if base_fingerprint(base) != base_id:
        raise ValueError('Base changed during split')

    def publish(destination=cache):
        try:
            _save(destination, key, app, folder)
        except OSError as error:
            print('V53 split cache not saved:', error)

    return removed, index, publish
