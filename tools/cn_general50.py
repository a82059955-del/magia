"""JS102 overlay for the native scenario reader and the web voice gallery.

Rebuild the checked-in overlay with python3 tools/cn_general50.py JS102-import.zip.
The original JS101 volumes stay immutable. Never read or change player files here.
"""
import gzip
import hashlib
import io
import json
from pathlib import Path
import re
from zipfile import ZipFile

BASE = Path(__file__).resolve().parents[1] / 'original/cn-offline'
ARCHIVE = BASE / 'General42.zip'
OVERLAY = BASE / 'General50.json.gz'
PREFIX = 'resource/scenario/json/general/'
IMPORT_SHA = 'cfbb3df3de12620d312a6043d99bfaef9f964c615a1fd1ba0467f674dd9923e4'
OVERLAY_SHA = '02e31af6c880f5c29c739db36cbddbe51576dda2eacfc34c7d211e25836f8939'


def read_overlay(raw=None):
    if raw is None:
        raw = gzip.decompress(OVERLAY.read_bytes())
    if hashlib.sha256(raw).hexdigest() != OVERLAY_SHA:
        raise ValueError('JS102 scenario overlay mismatch')
    return {name: text.encode('utf8') for name, text in json.loads(raw).items()}


def update_plan(files, dest=None):
    """Use the same plan for staging and IPA verification, preserving known old hashes."""
    with ZipFile(ARCHIVE) as source:
        for name, data in read_overlay().items():
            key = PREFIX + name
            old = files.get(key)
            prior = []
            if name in source.NameToInfo:
                sha = hashlib.sha256(source.read(name)).hexdigest()
                if not old or old['layer'] != 'JS101' or old['sha'] != sha:
                    raise ValueError('JS101 data volumes differ from gallery: ' + name)
                prior = old['prior'] + [sha]
            elif old:
                raise ValueError('JS102 unexpected existing scenario: ' + name)
            files[key] = dict(layer='JS102', policy='delta', prior=prior,
                              bytes=len(data), sha=hashlib.sha256(data).hexdigest())
            if dest is not None:
                (dest / key).write_bytes(data)


def collect(archive):
    with archive.open('rb') as stream:
        digest = hashlib.sha256()
        for block in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(block)
        if digest.hexdigest() != IMPORT_SHA:
            raise ValueError('expected the v1.8.9 JS102 import archive')
    with ZipFile(archive) as outer, ZipFile(ARCHIVE) as old, \
            ZipFile(io.BytesIO(outer.read('cn_js_delta_v2.zip'))) as new:
        updates = {}
        prefix = 'madomagi/' + PREFIX
        for key in new.namelist():
            if key.startswith(prefix) and re.fullmatch(r'[0-9]{6}\.json', key[len(prefix):]):
                name = key[len(prefix):]
                raw = new.read(key)
                if name not in old.NameToInfo or old.read(name) != raw:
                    updates[name] = raw.decode('utf8')
    payload = json.dumps(updates, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode()
    read_overlay(payload)
    OVERLAY.write_bytes(gzip.compress(payload, mtime=0))


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('js102', type=Path)
    collect(parser.parse_args().js102)
