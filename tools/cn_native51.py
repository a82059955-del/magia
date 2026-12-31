"""Read-only V51 IPA candidate selection for the imported madomagi resource tree.

Paths are app-relative (no Payload or madomagi prefix). The caller verifies the
import and installs any required exact legacy aliases before launching the game.
"""
import hashlib
import os
from collections import defaultdict
from pathlib import Path
import re
import stat
from typing import Callable

from cn_sd44 import FORMS

_NATIVE = 'resource/image_native/'
_FAMILIES = (
    ('scene/gacha', 'scene/gacha_v2'),
    ('effect/quest', 'effect/quest_v2'),
    ('mini/anime', 'mini/anime_v2'),
    ('live2d', 'live2d_v4'),
)
_ALIAS_GROUPS = frozenset(old for old, _ in _FAMILIES)
_IMAGES = ('.jpg', '.jpeg', '.png')
_MIB = 1 << 20
_PROTECTED = re.compile(
    r'(?:^|[/_.-])(?:ios|iphone|ipad|boot|startup|launch|splash|system|title|login|'
    r'loading|tutorial|default|placeholder|common|xxxx+|codesignature|framework|'
    r'appex|app|bundle|lproj)[0-9]*(?:[/_.-]|$)', re.I)
_SD = tuple('mini_' + form + '_r' for form in FORMS)


def _safe(path):
    return (len(path) <= 440 and '..' not in path and all(
        re.fullmatch(r'[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,127}', c)
        for c in path.split('/')))


def _target(path):
    """Return (canonical name, family, tail) or None. See MagiaPaths221.h."""
    for old, current in _FAMILIES:
        for root in old, current:
            prefix = _NATIVE + root + '/'
            if not path.startswith(prefix):
                continue
            tail = path[len(prefix):]
            parts = tail.split('/')
            if old == 'live2d':
                if not (2 <= len(parts) <= 4 and re.fullmatch('[0-9]{6}', parts[0])):
                    return None
                # Track even unsupported files in a model, e.g. a Cubism 2 .moc.
            elif len(parts) > 1 and not (old == 'scene/gacha' and len(parts) == 2
                                         and parts[0] in ('debug', 'down_png')):
                return None
            return _NATIVE + current + '/' + tail, old, tail
    if path.startswith((_NATIVE + 'mini/movie/', 'resource/movie/')):
        if re.fullmatch(r'resource/(?:image_native/mini/movie|movie/(?:char|other)(?:/(?:high|low))?)/[^/]+\.usm', path):
            return path, 'movie', path
    elif path.startswith('resource/sound_native/'):
        if (re.fullmatch(r'resource/sound_native/(?:voice|fullvoice|surround|jingle|bgm)/.+\.hca', path)
                and '/bgm00_' not in path):
            return path, 'audio', path
    elif path.startswith('resource/scenario/json/') and path.endswith('.json'):
        return path, 'scenario', path
    elif path.startswith('resource/scenario/img/') and path.endswith(_IMAGES):
        return path, 'image', path
    elif path.startswith(_NATIVE) and path.endswith(_IMAGES + ('.plist',)):
        tail = path[len(_NATIVE):]
        if tail.startswith(('card/image/', 'chara/', 'memoria/', 'enemy_w/', 'doppel_w/',
                            'gift/', 'art/', 'item/', 'bg/story/', 'bg/quest/', 'bg/quest_top/',
                            'bg/web/', 'scene/story/')) and not tail.startswith('bg/web/web_000'):
            return path, 'image', tail
    return None


def _group(family, tail):
    """Group by loader unit. Keep compressed armatures in the app (no .gz lookup)."""
    name = tail.rsplit('/', 1)[-1]
    stem, _, ext = tail.rpartition('.')
    if family == 'live2d':
        return 'model', tail.split('/')[0]
    if family in ('effect/quest', 'scene/gacha', 'mini/anime'):
        if family == 'mini/anime' and name.startswith(_SD):
            return None
        if ext in ('vfxb', 'vfxt', 'vfxj'):
            return 'effect', stem.removesuffix('.mobile')
        if family == 'effect/quest':
            return None
        if family == 'mini/anime':
            m = re.fullmatch(r'(mini_[0-9]{6}(?:_[md])?_[lr])[0-9]+\.(?:png|plist)', name)
            return ('mini', m[1]) if m else None
        if re.fullmatch(r'Gacha[0-9]+\.(?:png|plist)', tail):
            return 'gacha', 'Gacha'
        if ext in ('json', 'ExportJson'):
            return 'one', tail
    if ext in ('png', 'plist'):
        return 'sheet', stem
    return 'one', tail


def _complete(kind, tails):
    if kind == 'model':
        files = {p.split('/', 1)[1] for p in tails}
        # Never split a Cubism 2 model, infer a scale, or substitute a different ID.
        return ({'model.model3.json', 'model.moc3'} <= files
                and any(re.fullmatch(r'model\.[0-9]+/texture_[0-9]+\.png', p) for p in files)
                and 'model.json' not in files
                and all(p.endswith(('.png', '.json', '.moc3', '.mtn')) for p in files))
    if kind == 'effect':
        return any(p.endswith('.vfxb') and p[:-5]+'.mobile.vfxt' in tails for p in tails)
    if kind == 'gacha':
        # mg22prepare loads the six numbered Gacha pages together.
        return tails == {f'Gacha{i}.{ext}' for i in range(6) for ext in ('plist', 'png')}
    if kind == 'mini':
        png = {p[:-4] for p in tails if p.endswith('.png')}
        if not 1 <= len(png) <= 32 or png != {p[:-6] for p in tails if p.endswith('.plist')}:
            return False
        stem = next(iter(png)).rstrip('0123456789')
        return png == {stem+str(i) for i in range(len(png))}
    if kind == 'sheet':
        return any(p.endswith('.png') for p in tails)
    return True


def _valid(path, h, size, alias):
    # Same or stricter input limits/signatures as mgCheckFile, mg221valid, mg34usm.
    if path.endswith(_IMAGES):
        if not 8 <= size <= 16 * _MIB:
            return False
        if path.endswith('.png'):
            return h.startswith(b'\x89PNG\r\n\x1a\n') and (
                not alias or (size >= 24 and h[8:16] == b'\0\0\0\rIHDR'))
        return h.startswith(b'\xff\xd8\xff')
    if path.endswith('.usm'):
        return size > 32 and h.startswith(b'CRID')
    if path.endswith('.hca'):
        return (size >= 24 and bytes(v & 127 for v in h[:4]) == b'HCA\0'
                and bytes(v & 127 for v in h[8:12]) == b'fmt\0')
    if path.endswith('.moc'):
        return size >= 8 and h.startswith(b'moc')
    if path.endswith('.dds'):
        return size >= 128 and h.startswith(b'DDS ')
    if path.endswith(('.vfx', '.bytes')):
        return 4 <= size <= 64 * _MIB
    if path.endswith('.moc3'):
        return size >= 8 and h.startswith(b'MOC3')
    if path.endswith(('.json', '.ExportJson', '.vfxj')):
        return h.removeprefix(b'\xef\xbb\xbf').lstrip(b' \t\r\n').startswith((b'{', b'['))
    if path.endswith('.plist'):
        return size >= 8 and h.startswith((b'bplist00', b'<', b'\xef\xbb\xbf<'))
    if path.endswith('.vfxb'):
        return 12 <= size <= 64 * _MIB and h[:4] == b'diuG' and h[8:12] == b'XFPS'
    if path.endswith('.vfxt'):
        return 4 <= size <= 64 * _MIB
    return path.endswith('.mtn') and size >= 4


def _digest(file, alias):
    st = file.lstat()
    if not stat.S_ISREG(st.st_mode) or not 0 < st.st_size <= 128 * _MIB:
        return None
    with os.fdopen(os.open(file, os.O_RDONLY | os.O_NOFOLLOW), 'rb') as f:
        if not os.path.samestat(st, os.fstat(f.fileno())):
            raise ValueError('Native file changed while opening '+str(file))
        head = f.read(64)
        if not _valid(file.name, head, st.st_size, alias):
            return None
        sha = hashlib.sha256(head)
        for block in iter(lambda: f.read(_MIB), b''):
            sha.update(block)
        if f.tell() != st.st_size:
            raise ValueError('Native file changed size '+str(file))
        return sha.hexdigest(), st.st_size


def native_candidates(app: Path, matches: Callable[[str, str, int], bool],
                      reserved: set[str]) -> dict[str, str]:
    """Plan only verified external equivalents. A single failed member retains its group."""
    app = Path(app)
    root = app / 'resource'
    if app.is_symlink() or root.is_symlink() or not root.is_dir():
        return {}
    blocked = {p.casefold() for p in reserved}
    groups = defaultdict(list)
    seen = set()

    def fail(error):
        raise error

    for folder, dirs, files in os.walk(root, onerror=fail, followlinks=False):
        if Path(folder) == root:
            dirs[:] = sorted(set(dirs) & {'image_native', 'sound_native', 'movie', 'scenario'})
        for name in sorted(files):
            if name == '.DS_Store' or name.startswith('._'):
                continue
            src = (Path(folder) / name).relative_to(app).as_posix()
            target = _target(src)
            if target is None:
                continue
            dest, family, tail = target
            group = _group(family, tail)
            if not group:
                continue
            folded = dest.casefold()
            if folded in seen:
                blocked.add(folded)
            seen.add(folded)
            legacy = _NATIVE + family + '/' + tail if family in _ALIAS_GROUPS else src
            if (legacy.casefold() in blocked
                    or not _safe(src) or not _safe(dest)
                    or _PROTECTED.search(src) or _PROTECTED.search(dest)):
                blocked.add(folded)
            groups[(family, *group)].append((src, dest, tail))
    plan = {}
    for (family, kind, _), rows in sorted(groups.items()):
        if any(dest.casefold() in blocked for _, dest, _ in rows):
            continue
        if not _complete(kind, {tail for _, _, tail in rows}):
            continue
        for src, dest, _ in rows:
            digest = _digest(app / src, family in _ALIAS_GROUPS)
            if not digest or not matches(dest, *digest):
                break
        else:
            plan.update((src, dest) for src, dest, _ in rows)
    return plan


def movable55(path):
    """Only post-bootstrap data reached via the CN resource search paths."""
    # Numbered event title cards are ordinary story art, unrelated to launch.
    event = re.fullmatch(r'resource/scenario/img/[0-9]{5}_[^/]+/[0-9]{5}_[^/]*title[0-9]*\.jpg', path)
    if not _safe(path) or (_PROTECTED.search(path) and not event):
        return False
    tail = path.removeprefix(_NATIVE)
    if path.startswith(_NATIVE):
        if tail.startswith(('mini/anime/', 'mini/anime_v2/')):
            name = tail.split('/', 2)[2]
            return not name.startswith(_SD) and bool(re.fullmatch(
                r'mini_[0-9]{6}(?:_[md])?_[lr][a-zA-Z0-9_.-]*\.(?:ExportJson|png|plist|vfx[bjt]?|bytes)', name))
        if re.fullmatch(r'live2d(?:_v4)?/[0-9]{6}/(?:[^/]+/){0,2}[^/]+\.(?:moc3?|png|json|mtn)', tail):
            return True
        if re.fullmatch(r'(?:effect/(?:story(?:/general)?|quest|quest_v2)|mini/image|card/frame)/[^/]+\.'
                        r'(?:ExportJson|png|plist|vfx[bjt]|dds)', tail):
            return True
        if tail.startswith(('bg/quest/', 'bg/story/')) and tail.endswith('.ExportJson'):
            return True
    target = _target(path)
    return bool(target and (target[1] in ('movie', 'audio', 'image', 'scenario')
                            or (target[1] == 'scene/gacha' and
                                path.endswith(('.png', '.plist', '.json', '.ExportJson')))))


def native_sources55(app, index, reserved, *, input_paths=None):
    """Identify exact providers per file. All providers must pass one launch gate.

    Unlike the base-only selector, there is no need to substitute an entire
    atlas/model. A missing member is shipped byte for byte at its original name.
    """
    app = Path(app)
    root = app / 'resource'
    if app.is_symlink() or root.is_symlink() or not root.is_dir():
        return
    blocked = {p.casefold() for p in reserved}
    paths = {}

    def fail(error):
        raise error

    for folder, dirs, files in os.walk(root, onerror=fail, followlinks=False):
        if Path(folder) == root:
            dirs[:] = sorted(set(dirs) & {'image_native', 'sound_native', 'movie', 'scenario'})
        for name in files:
            key = (Path(folder) / name).relative_to(app).as_posix()
            if input_paths is not None:
                input_paths.add(key)
            folded = key.casefold()
            if folded in paths:
                blocked.add(folded)
            paths[folded] = key

    for folded, key in sorted(paths.items()):
        if folded in blocked or not movable55(key):
            continue
        mapped = _target(key)
        digest = _digest(app / key, bool(mapped and mapped[0] != key and key not in index))
        if not digest:
            continue
        provider, source = key, 'delta'
        if index.get(key) == digest:
            source = 'base'
        else:
            # Only aliases recognized by mg221map. Never use a v4 model for
            # its Cubism 2 predecessor or a split Android effect for CN SPFX.
            if (mapped and mapped[1] in ('mini/anime', 'scene/gacha', 'effect/quest')
                    and key.endswith(('.png', '.plist', '.ExportJson', '.vfxb', '.vfxj', '.vfxt'))
                    and (mapped[1] != 'effect/quest' or key.endswith(('.vfxb', '.vfxt')))
                    and mapped[0].casefold() not in blocked
                    and mapped[0].casefold() not in paths
                    and index.get(mapped[0]) == digest):
                provider, source = mapped[0], 'base'
        yield key, provider, source, digest
