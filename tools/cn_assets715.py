# SPDX-License-Identifier: GPL-3.0-only
"""Install exact event, reward, formation and quest PNGs after the V51 split.

Use the difference between pack 17 and the base web volume, Web46/48
and Resources43. The 1.8.9 editor and frontend supply byte-identical
copies, plus 177 additional event items keyed by their exact item code.
"""
import json
import os
from hashlib import sha256
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_STORED

from cn_editor711 import APK, SOURCE, URL, VERSION, digest, editor_cache711
from cn_split51 import safe

ROOT = Path(__file__).resolve().parents[1] / 'original/cn-offline/Events715'
INDEX_SHA = 'ef85e26aa9b58632c9e188e9f73b8f8f13db9c3809ceb1515e5a1b8d1c4aaa41'
BANNER_SHA = 'ec6928fe877bf4160e97b003785ab73d1a40b377f6346cf24b4949c53fe495da'
SOURCE_SHA = '8f3b2a74bae588be31378cceb7e7ee6eeee2b293b89a3cf9493569208daeab76'
SOURCE_URL = URL.rsplit('/', 1)[0] + '/' + SOURCE
UPDATE = 'cn_offline_update.zip'
UPDATE_PREFIX = 'magica/.cn_offline_pack17/frontend/resource/image_web/'
SOURCE_PREFIX = 'offline/frontend-supplement/files/resource/image_web/'
PNG = b'\x89PNG\r\n\x1a\n'

# CNOfflineFiles.rerunEventItemArt in 1.8.9. Only these exact image pairs
# share art. An edition-specific file in the base or the web tree wins.
RERUN = {
    # Rumors in Disguise. The replay retains the same three item names and
    # the same icons. Only the ledger IDs have changed. Prefer an installed
    # edition-specific image, including on an incremental split.
    **{pattern.format(1122, n): pattern.format(1075, n)
       for n in (1, 2, 3)
       for pattern in ('item/event/event_singleraid_{}_exchange_{}.png',
                       'common/icon/event/icon_event_singleraid_{}_exchange_{}_f.png')},
    'event/dailytower/1117/event_pop.png': 'event/dailytower/1080/event_pop.png',
    'item/event/event_singleraid_1109_exchange_1.png': 'item/event/event_singleraid_1008_exchange_1.png',
    'common/icon/event/icon_event_dailytower_1117_exchange_1_f.png':
        'common/icon/event/icon_event_dailytower_1080_exchange_1_f.png',
    **{pattern.format(event): pattern.format(donor)
       for event, donor in ((1117, 1080), (1127, 1107))
       for pattern in ('item/event/event_dailytower_{}_key.png',
                       'item/event/event_dailytower_{}_exchange_1.png',
                       'common/icon/event/icon_event_dailytower_{}_key_f.png',
                       'common/treasure/event/event_dailytower_{}_key_close.png',
                       'common/treasure/event/event_dailytower_{}_key_open.png')},
}


def index715():
    raw = (ROOT / 'index.json').read_bytes()
    if sha256(raw).hexdigest() != INDEX_SHA:
        raise ValueError('Unexpected event image index')
    return json.loads(raw)


def banners717():
    # 1.8.9 event-banner-history, showMypage or showAnnounce, distinct
    # imagePath + "_m.png", minus the 313 entries in cn_magica_resource.
    # 257 occur in the source supplement, 515 in update 17, one in both.
    raw = (ROOT / 'banners717.json').read_bytes()
    if sha256(raw).hexdigest() != BANNER_SHA:
        raise ValueError('Unexpected event banner index')
    return json.loads(raw)


def _find(filename):
    return next((d / filename for d in (Path.cwd(), ROOT.parents[2], Path.home() / 'Downloads')
                 if (d / filename).is_file()), None)


def _update():
    supplied = os.environ.get('MG_CN_UPDATE715')
    return Path(supplied).expanduser() if supplied else _find(UPDATE)


def _cache(editor):
    default = editor.with_name('.frontend-' + VERSION + '-715.zip')
    return Path(os.environ.get('MG_ASSETS715_CACHE', default)).expanduser()


def _download(tmp):
    src = tmp / SOURCE
    print('Fetching the 1.8.9 source archive once. For an offline build supply '
          'MG_CN_UPDATE715 or the release ZIP via MG_EDITOR711_SOURCE.', flush=True)
    subprocess.run(['curl', '-fLsS', '--retry', '3', '--connect-timeout', '40',
                    '--proto', '=https', '--proto-redir', '=https', SOURCE_URL, '-o', str(src)], check=True)
    return src


def _checked(raw, expected, key):
    if not raw.startswith(PNG) or sha256(raw).hexdigest() != expected:
        raise ValueError('Unexpected event image ' + key)
    return raw


def _read(z, name, expected):
    info = z.getinfo(name)
    if not 0 < info.file_size <= (2 if "/image_web/gacha/" in name else 1) * 1024 * 1024:
        raise ValueError('Unexpected event image size ' + name)
    return _checked(z.read(info), expected, name)


def _fill(cache, src, prefix):
    if prefix == SOURCE_PREFIX and digest(src) != SOURCE_SHA:
        raise ValueError('Expected the original Android 1.8.9 source ZIP')
    # A user may have recompressed their own update. Read only the named
    # members and check every SHA before publishing the cache atomically.
    cache.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=cache.parent) as tmp:
        target = Path(tmp) / 'frontend.zip'
        with ZipFile(src) as z, ZipFile(target, 'w', ZIP_STORED) as out:
            for key, expected in index715()['source'].items():
                out.writestr(key, _read(z, prefix + key, expected))
            # Preserve banners when the temporary source archive goes away.
            members = set(z.namelist())
            for key, expected in banners717().items():
                if prefix + key in members:
                    out.writestr(key, _read(z, prefix + key, expected))
        target.replace(cache)


def shared_source715(tmp, editor):
    """Use local inputs, or fetch the APK only if we have the artwork."""
    local = _find(SOURCE) or _find(APK)
    if local:
        return local
    cache = _cache(editor)
    if cache.is_file() or _update():
        return None
    src = _download(tmp)
    _fill(cache, src, SOURCE_PREFIX)
    return src


def _frontend():
    cache = _cache(editor_cache711())
    if cache.is_file():
        return cache
    update = _update()
    if update:
        _fill(cache, update, UPDATE_PREFIX)
        return cache
    supplied = os.environ.get('MG_EDITOR711_SOURCE')
    src = Path(supplied).expanduser() if supplied else None
    if not src or src.suffix.lower() == '.apk':
        src = _find(SOURCE)
    if src:
        _fill(cache, src, SOURCE_PREFIX)
    else:
        with TemporaryDirectory() as tmp:
            _fill(cache, _download(Path(tmp)), SOURCE_PREFIX)
    return cache


def _pack17(rows):
    # Each original occurs once, even when multiple events share its bytes.
    seen = {}
    for volume in range(27):
        with ZipFile(ROOT / ('pack17-%02d.zip' % volume)) as z:
            for entry in z.infolist():
                key = entry.filename
                expected = rows.get(key)
                if not expected or expected in seen:
                    raise ValueError('Unexpected pack 17 member ' + key)
                seen[expected] = _read(z, key, expected)
    if set(rows.values()) != set(seen):
        raise ValueError('Incomplete pack 17 event images')
    return seen


def _banners717(images, existing, install):
    # Existing installations can have either a 71.5 cache with no banners
    # or a newer one built from just one of the two archives. Accept the
    # other local input at any time without forcing a cache rebuild, a
    # network request, or a change to the original carousel's tap guard.
    pending = {k: h for k, h in banners717().items()
               if k not in existing and not (images / k).exists()}
    need = len(pending)
    supplied = os.environ.get('MG_EDITOR711_SOURCE')
    src = Path(supplied).expanduser() if supplied else None
    if not src or src.suffix.lower() == '.apk':
        src = _find(SOURCE)
    for archive, prefix in ((_cache(editor_cache711()), ''), (src, SOURCE_PREFIX), (_update(), UPDATE_PREFIX)):
        if not pending or not archive or not archive.is_file():
            continue
        with ZipFile(archive) as z:
            members = set(z.namelist())
            for key in list(pending):
                if prefix + key in members:
                    install(key, pending.pop(key), lambda name, h: _read(z, prefix + name, h))
    print('V71.7 event banners staged', need - len(pending), 'unresolved', len(pending))
    if pending:
        print('Optional originals: MG_CN_UPDATE715=cn_offline_update.zip and '
              'MG_EDITOR711_SOURCE=the Android 1.8.9 source ZIP')


def _base(web):
    # A newer install may already provide some images outside the IPA.
    root = web.parents[1]
    split = root / 'resources51.json'
    if not split.is_file():
        return set()
    plan = json.loads(split.read_bytes())
    raw = (root / 'base51.txt').read_bytes()
    if sha256(raw).hexdigest() != plan['checklist']:
        raise ValueError('Event image base checklist changed')
    prefix = 'magica/resource/image_web/'
    paths = set(raw.decode('utf8').splitlines())
    for group in ('web', 'updates'):
        paths.update(row['path'] for row in plan[group].values())
    return {name[len(prefix):] for name in paths if name.startswith(prefix)}


def stage_assets715(web):
    """Call after prepare_split so existing installations need no new mgpack."""
    web = Path(web).resolve()
    images = web / 'resource/image_web'
    rows = index715()
    for key, donor in RERUN.items():
        group, = [group for group in rows.values() if donor in group]
        group[key] = group[donor]
    existing = _base(web)
    staged = {}

    def install(key, expected, get_bytes):
        target = images / key
        if not safe(key) or not key.endswith('.png') or target.is_symlink() or web not in target.resolve().parents:
            raise ValueError('Invalid event image path ' + key)
        if key in existing:
            return
        if target.exists():
            if not target.is_file() or not target.stat().st_size:
                raise ValueError('Invalid existing image ' + key)
            return
        raw = get_bytes(RERUN.get(key, key), expected)
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open('xb') as stream:
            stream.write(raw)
        staged['resource/image_web/' + key] = expected

    def editor_image(key, expected):
        path = web / 'editor711/assets/items' / Path(key).name
        return _checked(path.read_bytes(), expected, key)

    for group in ('editor', 'editor_event'):
        for key, expected in rows[group].items():
            install(key, expected, editor_image)
    originals = _pack17(rows['pack17'])
    for key, expected in rows['pack17'].items():
        install(key, expected, lambda name, h: originals[h])
    del originals
    if any(k not in existing and not (images / k).exists() for k in rows['source']):
        with ZipFile(_frontend()) as z:
            for key, expected in rows['source'].items():
                install(key, expected, lambda name, h: _read(z, name, h))
    print('V71.5 original PNGs staged', len(staged), 'already available',
          sum(map(len, rows.values())) - len(staged))
    _banners717(images, existing, install)
    from cn_gacha719 import stage_gacha719, stage_selectable7111
    stage_gacha719(images, existing, install)
    stage_selectable7111(images, existing, install)
    return staged


def verify_assets715(ipa, prefix, staged):
    for key, expected in staged.items():
        _read(ipa, prefix + key, expected)


def stage_result_art715(web):
    """Both CN inputs interleave the arena and event folders on defeat."""
    from cn_web_v17 import once
    file = Path(web) / 'template/event/EventArenaRankMatch/Result.html'
    key = 'event/arenaRankMatch/common/result/bg_lose.png'
    if not any(key in group for group in index715().values()):
        raise ValueError('Missing original arena result background')
    source = once(file.read_text(encoding='utf8'),
                  '/image_web/page/aevent/arenaRankMatch/common/rena/result/bg_lose.png',
                  '/image_web/' + key)
    file.write_text(source, encoding='utf8')
