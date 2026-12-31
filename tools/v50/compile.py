"""Regenerate V50 patches from the pinned upstream source ZIP and the project's QA data.

Usage: python3 tools/v50/compile.py MAGIA-1.8.9-b1713001092-current-source-a90ec975.zip
Only used when maintaining the patch. No Node or network dependency when building the IPA.
"""
import difflib
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
QA = ROOT/'qa/Payload/Magia.app/www/magica'
SRC = ROOT/'original/cn-offline'
SHA = '8f3b2a74bae588be31378cceb7e7ee6eeee2b293b89a3cf9493569208daeab76'
NAMES = ('battle event-accomplish-selection event-singleraid-known-points event-three-accomplish '
         'extermination growth historical-raids museum-missions ordinary-gacha patrol personalization '
         'presents session settlement shop-selector shops sumo').split()


def digest(s):
    return hashlib.sha256(s.encode()).hexdigest()


def modules(source):
    engine = (QA/'engine.js').read_text(encoding='utf8')
    rows = {}
    for name in NAMES:
        prefix = 'factories["./'+name+'"]=function(module,exports,require){\n'
        current = ''
        if name != 'historical-raids':
            body = engine.split(prefix)[1].split('\nfactories["./', 1)[0]
            current, end = body.rsplit('\n};', 1)
            if end.strip():
                raise ValueError(name)
            current = current.strip()
        target = (source/'offline/src'/(name+'.js')).read_text(encoding='utf8').strip()
        a, b = current.splitlines(True), target.splitlines(True)
        ops = [[i, j, ''.join(b[k:l])] for op, i, j, k, l in
               difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes() if op != 'equal']
        rows[name] = dict(before=digest(current), after=digest(target), edits=ops)
    return rows


def compile50(archive):
    h = hashlib.sha256()
    with archive.open('rb') as f:
        for data in iter(lambda: f.read(1024*1024), b''):
            h.update(data)
    if h.hexdigest() != SHA:
        raise ValueError('Unexpected release archive')
    with tempfile.TemporaryDirectory() as tmp, ZipFile(archive) as z:
        for path in z.namelist():
            if path.startswith(('offline/src/', 'offline/tools/', 'offline/data/', 'offline/frontend-supplement/')):
                z.extract(path, tmp)
        catalog = Path(tmp)/'catalog.json'
        subprocess.run(['node', HERE/'catalog.cjs', tmp, QA/'master.bin', catalog], check=True)
        patch = dict(source=SHA, modules=modules(Path(tmp)), catalog=json.loads(catalog.read_bytes()))
        raw = json.dumps(patch, ensure_ascii=False, separators=(',', ':')).encode()
        (SRC/'Offline50.json.gz').write_bytes(gzip.compress(raw, mtime=0))
        print('Offline50.json', hashlib.sha256(raw).hexdigest())


if __name__ == '__main__':
    compile50(Path(sys.argv[1]))
