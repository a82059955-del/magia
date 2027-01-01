# SPDX-License-Identifier: GPL-3.0-only
"""Stage the actual Android 1.8.9 mobile editor. No download on the phone."""
import hashlib
import os
from pathlib import Path, PurePosixPath
import subprocess
import tempfile
from zipfile import ZipFile, ZIP_STORED

VERSION = '1.8.9-b1713001092'
APK = 'magireco-legacy-client-' + VERSION + '.apk'
URL = 'https://github.com/HiiragiNemu/ProgettoMagius-1/releases/download/v1.8.9/' + APK
APK_HASH = 'e5e7dc6237668267aa8bff123216af387bcc308ed6627f8368bc6ee5b73285a1'
SOURCE = 'MAGIA-' + VERSION + '-current-source-a90ec975.zip'
TREE = '2ec0f2561362fab420ae68ae467b34fe0244f52ecd1ed092820f312f26c83194'
HERE = Path(__file__).resolve().parent
WEB = '/magica/editor711/'


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(2 ** 20), b''):
            h.update(block)
    return h.hexdigest()


def files(archive, prefix=''):
    seen = {}
    for info in archive.infolist():
        if not info.filename.startswith(prefix) or info.is_dir():
            continue
        name = info.filename[len(prefix):]
        path = PurePosixPath(name)
        if (not name or path.is_absolute() or '..' in path.parts or str(path) != name
                or '\\' in name or name in seen):
            raise ValueError('Unexpected editor entry')
        seen[name] = info
    if len(seen) != 3624 or sum(i.file_size for i in seen.values()) != 70943278:
        raise ValueError('Expected the official Android 1.8.9 editor')
    h = hashlib.sha256()
    for name in sorted(seen):
        raw = archive.read(seen[name])
        h.update((name + ' ' + hashlib.sha256(raw).hexdigest() + '\n').encode())
        yield name, raw
    if h.hexdigest() != TREE:
        raise ValueError('Android editor data differs from 1.8.9')


def editor_cache711():
    return Path(os.environ.get('MG_EDITOR711_CACHE', HERE.parent / 'build/cn-offline' / ('.editor-' + VERSION + '.zip')))


def prepare(cache):
    cache.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=cache.parent) as tmp:
        root = Path(tmp)
        supplied = os.environ.get('MG_EDITOR711_SOURCE')
        if supplied:
            src = Path(supplied).expanduser()
        else:
            # A single verified release ZIP supplies both cold caches.
            from cn_assets715 import shared_source715
            src = shared_source715(root, cache)
            if not src:
                src = root / APK
                print('Fetching Android 1.8.9 editor once. Offline build: MG_EDITOR711_SOURCE=/path/to/APK-or-source.zip', flush=True)
                subprocess.run(['curl', '-fLsS', '--retry', '3', '--connect-timeout', '40',
                                '--proto', '=https', '--proto-redir', '=https', URL, '-o', str(src)], check=True)
                if digest(src) != APK_HASH:
                    raise ValueError('Incomplete or unexpected Android 1.8.9 APK')
        with ZipFile(src) as a, ZipFile(root / 'cache.zip', 'w', ZIP_STORED) as out:
            prefix = 'assets/magia/save-editor/' if 'assets/magia/save-editor/core.zip' in a.NameToInfo else 'offline/save-editor/'
            for name, raw in files(a, prefix):
                out.writestr(name, raw)
        (root / 'cache.zip').replace(cache)


def mobile_app(source):
    # WKWebView doesn't present window.confirm/prompt without a UI delegate.
    # Use the same native slot alerts as the rest of the launcher.
    import re
    dialogs = list(re.finditer(r'window\.(confirm|prompt)\(', source))
    if len(dialogs) != 10:
        raise ValueError('Unexpected mobile editor confirmation handlers')
    for dialog in reversed(dialogs):
        start = source.rfind('function ', 0, dialog.start())
        if start < 0 or not source.startswith(('function () {', 'function (status) {'), start):
            raise ValueError('Editor action owner changed')
        source = (source[:start] + 'async ' + source[start:dialog.start()] +
                  'await window.slotEditor.' + dialog[1] + '(' + source[dialog.end():])
    return source.replace('/assets/', WEB + 'assets/')


def stage_editor711(web):
    from editor_patch711 import adapt_session711
    cache = editor_cache711()
    if not cache.exists():
        prepare(cache)
    dest = Path(web) / 'editor711'
    if dest.exists():
        raise ValueError('Editor already staged in the source web directory')
    with ZipFile(cache) as archive:
        for name, raw in files(archive):
            if name == 'index.html':
                raw = raw.replace(b'"/static/', b'"./static/')
            elif name == 'static/app.js':
                raw = mobile_app(raw.decode('utf-8')).encode()
            elif name == 'static/session.py':
                raw = adapt_session711(raw.decode('utf-8')).encode()
            elif name in ('static/worker.js', 'static/bridge.js'):
                raw = HERE.joinpath('editor711_' + Path(name).name).read_bytes()
            path = dest / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(raw)
    # Keep the upstream notices and full model unmodified. Load only from this
    # loopback origin. This folder never receives a player's archive.
    with (dest / 'static/game.css').open('a', encoding='utf8') as css:
        css.write('\nbody{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}\n')
    print('V71.1 verified Android editor', VERSION, TREE[:16])


def verify_editor711(z, prefix):
    prefix += 'editor711/'
    for path in ('index.html', 'core.zip', 'static/worker.js', 'static/bridge.js', 'static/app.js',
                 'static/session.py', 'runtime/python_stdlib.zip', 'runtime/pyodide.asm.wasm',
                 'LICENSE', 'NOTICE.txt', 'THIRD-PARTY-NOTICES.md'):
        if not z.getinfo(prefix + path).file_size:
            raise ValueError('Empty editor resource: ' + path)
    if sum(n.startswith(prefix) and not n.endswith('/') for n in z.namelist()) != 3624:
        raise ValueError('Missing editor assets')
    for name in ('worker.js', 'bridge.js'):
        if z.read(prefix + 'static/' + name) != HERE.joinpath('editor711_' + name).read_bytes():
            raise ValueError('Editor runtime mismatch')
