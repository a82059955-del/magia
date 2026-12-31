#!/usr/bin/env python3
"""Index the pre-update resource tree without extracting or modifying it.

python3 tools/cn_base51.py /path/to/madomagi-merged /path/outside/base51.json
SOURCE can also be madomagi, the 15 original ZIPs in one folder, or this
tool's JSON. Rebuild the saved index whenever the installed base changes.
"""
from collections import Counter
from contextlib import contextmanager
import argparse
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import stat
import tempfile
from zipfile import ZipFile, BadZipFile

# Keep the same overwrite order as merge_15_packs.py. The script has
# process-wide CLI globals, so avoid importing it in the IPA builder.
PACKS = (
    'cn_base_00_db.zip', 'cn_base_01_json.zip', 'cn_base_02.zip', 'cn_base_03.zip',
    'cn_base_04.zip', 'cn_base_05.zip', 'cn_base_06.zip', 'cn_magica_resource.zip',
    'cn_scenario_img.zip', 'cn_scenario_update.zip', 'cn_voice_01.zip',
    'cn_voice_02_done.zip', 'movie.zip', 'movie2.zip', 'cn_js_update_v2.zip',
)
FORMAT = 'magia-base51-sha256-v1'
MAX_JSON = 128 << 20
MAX_BYTES = 64 << 30
MAX_FILES = 500000
CHUNK = 1 << 20
WEB = 'magica/resource/image_web/'
CORE = {'madomagi.db': 10 << 20, 'asset_main.json': 1 << 20,
        'asset_fullvoice.json': 1 << 20, 'asset_voice.json': 100000,
        'asset_movieall_high.json': 1000, 'asset_config.json': 1, 'asset_char_list.json': 1}
ROOT_FILES = set(CORE) | {'C5XyOsaM.json', 'repair_manifest.json', 'engine_i18n.tsv'}
HEX = re.compile('[0-9a-f]{64}')
Index = dict[str, tuple[str, int]]


def _check_name(name):
    if (not isinstance(name, str) or len(name) > 2048 or
            re.search(r'[\\:\x00-\x1f]', name) or
            any(part in ('', '.', '..') for part in name.split('/'))):
        raise ValueError(f'Unsafe resource path {name!r}')


def _included(name):
    # Match the pre-update tree. A .mgpack, old index, temporary Finder file
    # or unrelated item in Downloads must not change the upgrade identity.
    if name in ROOT_FILES:
        return True
    if not name.startswith(('resource/', 'package/', WEB)):
        return False
    *dirs, leaf = name.split('/')
    return (not any(p.startswith('.') or p == '__MACOSX' for p in dirs)
            and leaf not in ('.DS_Store', '.partial', '__MACOSX')
            and not leaf.startswith('._'))  # The packs include literal ".png".


def _selected(path):
    # The caller can choose a relative path or a macOS /tmp or /var alias.
    # Resolve the parent once, never the selected leaf or archive members.
    path = Path(path).expanduser()
    if path.is_symlink():
        raise ValueError(f'Linked resource path: {path}')
    if path.name in ('', '..'):
        return path.resolve(strict=True)
    return path.parent.resolve(strict=True)/path.name


def _regular_stat(path):
    info = os.lstat(path)
    if not stat.S_ISREG(info.st_mode):
        raise ValueError(f'Non-regular resource {path}')
    return info


@contextmanager
def _regular(path):
    info = _regular_stat(path)
    flags = os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK
    with os.fdopen(os.open(path, flags), 'rb') as stream:
        if not os.path.samestat(info, os.fstat(stream.fileno())):
            raise ValueError(f'Base changed while opening {path}')
        yield stream, info.st_size
        after = os.fstat(stream.fileno())
        if info.st_size != after.st_size or info.st_mtime_ns != after.st_mtime_ns:
            raise ValueError(f'Base changed while indexing {path}')


def _hash(stream, size, key=None):
    digest = sha256()
    remaining = size
    while remaining:
        chunk = stream.read(min(CHUNK, remaining))
        if not chunk:
            raise ValueError('Truncated base resource')
        if remaining == size and key in CORE and size >= CORE[key]:
            # Validate the actual header before trusting a large file by
            # name. A saved digest index cannot recheck a later installation.
            if key == 'madomagi.db':
                valid = chunk.startswith(b'SQLite format 3\0')
            else:
                valid = chunk.removeprefix(b'\xef\xbb\xbf').lstrip().startswith((b'[', b'{'))
            if not valid:
                raise ValueError(f'Invalid base resource header: {key}')
        remaining -= len(chunk)
        digest.update(chunk)
    if stream.read(1):
        raise ValueError('Base resource changed length while indexing')
    return digest.hexdigest(), size


def _error(error):
    raise error


def _tree_files(root):
    """Enumerate identical inputs in deterministic order for hashing and cache lookup."""
    tops = {'.': ('resource', 'package', 'magica'), 'magica': ('resource',),
            'magica/resource': ('image_web',)}
    for directory, dirs, files in os.walk(root, onerror=_error, followlinks=False):
        current = Path(directory)
        # Only descend into directories used by the 15-pack merge.
        relative = current.relative_to(root).as_posix()
        children = tops.get(relative)
        dirs[:] = sorted(n for n in dirs if not n.startswith('.') and n != '__MACOSX'
                         and (children is None or n in children))
        for name in dirs:
            if (current/name).is_symlink():
                raise ValueError(f'Linked base directory {current/name}')
        for name in sorted(files):
            key = name if relative == '.' else relative+'/'+name
            if children and name in children:
                raise ValueError(f'Expected a real resource directory: {current/name}')
            if not _included(key):
                continue
            _check_name(key)
            yield key, os.path.join(directory, name)


def _scan_tree(root):
    index = {}
    total = 0
    for key, path in _tree_files(root):
        with _regular(path) as (f, size):
            total += size
            if total > MAX_BYTES or len(index) >= MAX_FILES:
                raise ValueError('Base exceeds the supported scan size')
            index[key] = _hash(f, size, key)
    return index


def _pack_files(root):
    for name in PACKS:
        path = root/name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f'Missing or linked ZIP: {name}')
    return [(name, root/name) for name in PACKS]


def _scan_packs(root):
    index = {}
    total = count = 0
    for name, archive in _pack_files(root):
        with _regular(archive) as (raw, _), ZipFile(raw) as pack:
            for member in pack.infolist():
                path = member.orig_filename
                _check_name(path.removesuffix('/'))
                kind = stat.S_IFMT(member.external_attr >> 16)
                if kind not in (0, stat.S_IFREG, stat.S_IFDIR):
                    raise ValueError(f'Linked or special member in {name}: {path}')
                if member.is_dir():
                    continue
                if path.startswith('madomagi/'):
                    key = path[len('madomagi/'):]
                elif path.startswith(WEB):
                    key = path
                else:
                    continue
                if not _included(key):
                    continue
                total += member.file_size
                count += 1
                if total > MAX_BYTES or count > MAX_FILES:
                    raise ValueError('Uncompressed base exceeds the supported scan size')
                # Opening ZipInfo also preserves the original duplicate-file order.
                with pack.open(member) as src:
                    index[key] = _hash(src, member.file_size, key)
    return index


def _unique(pairs):
    result = {}
    for k, v in pairs:
        if k in result:
            raise ValueError(f'Duplicate index key {k!r}')
        result[k] = v
    return result


def _check_row(key, value):
    _check_name(key)
    if (not isinstance(value, (tuple, list)) or len(value) != 2 or
            not isinstance(value[0], str) or not HEX.fullmatch(value[0]) or
            type(value[1]) is not int or not 0 <= value[1] <= MAX_BYTES):
        raise ValueError(f'Invalid base index entry {key}')


def _manifest(index):
    if not isinstance(index, dict) or len(index) > MAX_FILES:
        raise ValueError('Invalid base index')
    digest = sha256()
    for key in sorted(index):
        value = index[key]
        _check_row(key, value)
        digest.update(f'{key}\t{value[0]}\t{value[1]}\n'.encode('utf8'))
    return {'format': FORMAT, 'sha256': digest.hexdigest(), 'files': index}


def _source(path):
    path = _selected(path)
    if path.is_file():
        return 'index', path
    if not path.is_dir():
        raise ValueError(f'Base not found: {path}')
    if all((path/name).is_file() for name in PACKS):
        return 'packs', path
    child = path/'madomagi'
    if child.is_symlink():
        raise ValueError(f'Linked resource root: {child}')
    if child.is_dir():
        return 'tree', child
    if path.name != 'madomagi' and not (path/'madomagi.db').is_file():
        return 'packs', path
    return 'tree', path


def base_fingerprint(path: Path) -> str:
    """Local build-cache key only. The release basis still comes from the SHA-256 index."""
    kind, root = _source(path)
    if kind == 'index':
        files = [('base51.json', root)]
    elif kind == 'packs':
        files = _pack_files(root)
    else:
        files = _tree_files(root)
    digest = sha256((kind+'\n').encode())
    total = 0
    for count, (key, file) in enumerate(files, 1):
        st = _regular_stat(file)
        total += st.st_size
        if kind == 'index' and total > MAX_JSON:
            raise ValueError('Oversized base51 JSON index')
        if kind == 'tree' and (count > MAX_FILES or total > MAX_BYTES):
            raise ValueError('Base exceeds the supported scan size')
        # Track replacements and in-place edits even when mtime is restored.
        # Opening the source later can change atime, so never include it.
        digest.update(f'{key}\t{st.st_dev}\t{st.st_ino}\t{st.st_size}\t'
                      f'{st.st_mtime_ns}\t{st.st_ctime_ns}\n'.encode('utf8'))
    return digest.hexdigest()


def load_base(path: Path) -> Index:
    kind, path = _source(path)
    if kind == 'index':
        with _regular(path) as (f, size):
            if size > MAX_JSON:
                raise ValueError('Expected a base51 JSON index or a resource folder')
            raw = f.read(MAX_JSON+1)
        if len(raw) > MAX_JSON:
            raise ValueError('Oversized base51 JSON index')
        doc = json.loads(raw, object_pairs_hook=_unique)
        if not isinstance(doc, dict) or doc.get('format') != FORMAT:
            raise ValueError('Expected a generated base51 JSON index')
        files = doc.get('files')
        if doc != _manifest(files):
            raise ValueError('Base index digest mismatch')
        return {k: tuple(v) for k, v in files.items() if _included(k)}
    if kind == 'packs':
        return dict(sorted(_scan_packs(path).items()))
    return dict(sorted(_scan_tree(path).items()))


# resource-pack-inventory.md counts before updates. Allow up to 10% fewer
# non-empty files in each family and no upper count tied to a specific edition.
BASELINE = {
    'resource/image_native': 51320, 'resource/image_native/mini': 11400,
    'resource/image_native/live2d_v4': 23645, 'resource/image_native/effect': 3028,
    'resource/sound_native': 110328, 'resource/sound_native/fullvoice': 81239,
    'resource/sound_native/voice': 21534, 'resource/sound_native/bgm': 252,
    'resource/movie': 516, 'resource/scenario/img': 4240,
    'resource/scenario/json': 14233, WEB.rstrip('/'): 9053,
    'package/evolution': 3, 'package/memoria': 1, 'package/quest': 2,
}


def validate_base(index: Index) -> None:
    counts = Counter()
    total = 0
    for key, row in index.items():
        _check_row(key, row)
        if not row[1] or not _included(key):
            continue
        # Count either installed spelling, never add a synthetic path for
        # the loader and never count the same aliased model component twice.
        legacy = 'resource/image_native/live2d/'
        if key.startswith(legacy):
            canonical = 'resource/image_native/live2d_v4/'+key[len(legacy):]
            if index.get(canonical, (None, 0))[1]:
                continue
            key = canonical
        parts = key.split('/')
        for depth in (2, 3):
            if len(parts) > depth:
                counts['/'.join(parts[:depth])] += 1
        total += row[1]
    missing = [k for k, minimum in CORE.items() if index.get(k, ('', 0))[1] < minimum]
    missing += [f'{k} ({counts[k]}/{n})' for k, n in BASELINE.items() if counts[k]*10 < n*9]
    if not 12 << 30 <= total <= MAX_BYTES:
        missing.append(f'unexpected size {total} bytes')
    if missing:
        raise ValueError('Incomplete 15-pack resource base: ' + ', '.join(missing))


def save_base(index: Index, path: Path) -> None:
    path = _selected(path)
    doc = _manifest(index)
    with tempfile.NamedTemporaryFile('w', dir=path.parent, encoding='utf8', delete=False) as f:
        tmp = Path(f.name)
        try:
            json.dump(doc, f, sort_keys=True, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
            f.close()
            if tmp.stat().st_size > MAX_JSON:
                raise ValueError('Oversized base index')
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    try:
        source, output = args.source.expanduser(), args.output.expanduser()
        if source.resolve() in (output.resolve(), *output.resolve().parents):
            raise ValueError('Keep the base index outside the resource source')
        index = load_base(source)
        validate_base(index)
        save_base(index, output)
        print(f'Indexed {len(index)} files, {sum(row[1] for row in index.values())} bytes')
    except (OSError, ValueError, BadZipFile) as exc:
        parser.error(str(exc))


if __name__ == '__main__':
    main()
