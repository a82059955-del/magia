"""V55.1. Keep a local receipt for immutable inputs, never an app or executable.

A directory mtime alone cannot prove that a file in the tree was not edited.
Normal builds check every stored inode stamp. Code-only builds explicitly pin
the last split's externalized bytes and merged base. Both rebuild on changes
to the staging plan, split rules, web assets, ZIPs or supplied base index.
"""
import hashlib
import inspect
import json
import os
from pathlib import Path
import shutil
import stat
from zipfile import BadZipFile, ZipFile

from cn_base51 import _source, base_fingerprint
from cn_split51 import sha

RECEIPT = 'inputs55.json'


class Rebuild55(Exception):
    """Start again with an untouched staging directory and all source files."""


def _stamp(path, kind):
    st = os.stat(path, follow_symlinks=False)
    if not kind(st.st_mode):
        raise ValueError('Unexpected native input: '+str(path))
    return [st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns]


def _tree(root):
    dirs, files = {}, {}

    def visit(path, prefix):
        dirs[prefix or '.'] = _stamp(path, stat.S_ISDIR)
        with os.scandir(path) as entries:
            for entry in entries:
                name = prefix+'/'+entry.name if prefix else entry.name
                if entry.is_dir(follow_symlinks=False):
                    visit(entry.path, name)
                else:
                    files[name] = _stamp(entry.path, stat.S_ISREG)
    visit(root, '')
    return dirs, files


def _base_marker(base):
    kind, path = _source(base)
    if kind == 'tree':
        return [str(path.resolve()), _stamp(path, stat.S_ISDIR)]
    return None


def _stored(cache):
    if cache.is_symlink() or not cache.is_file():
        return None
    with ZipFile(cache) as z:
        if RECEIPT not in z.NameToInfo or z.getinfo(RECEIPT).file_size > 64 << 20:
            return None
        if z.getinfo('proof.json').file_size > 4096:
            return None
        raw = z.read(RECEIPT)
        if sha(raw) != json.loads(z.read('proof.json'))[RECEIPT]:
            return None
        return json.loads(raw)


class NativeInputs:
    def __init__(self, source, app, base, cache, refresh, code_only, rules):
        from cn_web_v26 import bundled_models, quest_poses52

        self.source, self.app = source, app
        self.hot = False
        self.code_only = code_only
        self.omitted_updates = {}
        self.receipt = None
        self.catalog = None
        self.base = base
        self.base_id = None
        # Include only the two catalog generators. A new JS patch or binary
        # must not force a new extraction of otherwise unchanged game data.
        catalog_rule = hashlib.sha256((inspect.getsource(bundled_models) +
                                       inspect.getsource(quest_poses52)).encode()).hexdigest()
        origin = [str(source), str(base.resolve()), rules, catalog_rule]
        if not refresh:
            try:
                old = _stored(cache)
                if old and old['origin'] == origin and self._matches(old, code_only):
                    self.receipt, self.catalog = old, old['catalog']
                    self.base_id = old['base_id']
                    self.hot = True
                    if code_only:
                        print('V55.1 code-only: pinned externalized CN resources and merged base; '
                              'omit MG_CODE_ONLY51 after changing either tree')
                    return
            except (BadZipFile, OSError, ValueError, TypeError, KeyError, IndexError, EOFError) as error:
                print('V55.1 input receipt ignored:', error)
        if source.is_symlink():
            raise ValueError('Linked resource root '+str(source))
        if source.exists():
            try:
                dirs, files = _tree(source)
            except ValueError:
                # Preserve the normal packer's policy for linked subentries.
                # Never rely on metadata-only reuse for a tree containing links.
                dirs = None
            shutil.copytree(source, app/'resource', symlinks=True)
            if dirs:
                web = app/'offline-web'
                models = bundled_models(web)
                self.catalog = [models, quest_poses52(web, models)]
                self.receipt = dict(origin=origin, base_marker=_base_marker(base), dirs=dirs,
                                    files=files, catalog=self.catalog)
        if code_only:
            print('V55.1 code-only: no compatible snapshot, preparing a full split')

    def _matches(self, data, code_only):
        if data['dirs']['.'] != _stamp(self.source, stat.S_ISDIR):
            return False
        if not code_only or not data.get('base_marker'):
            if base_fingerprint(self.base) != data['base_id']:
                return False
        elif _base_marker(self.base) != data['base_marker']:
            return False
        # No enumeration or data reads. Directory changes catch additions
        # and removals, file ctime also catches edits with restored mtime.
        for names, kind in ((data['dirs'], stat.S_ISDIR), (data['files'], stat.S_ISREG)):
            for name, stamp in names.items():
                if not name or name.startswith('/') or '..' in name.split('/'):
                    return False
                if not code_only and stamp[:5] != _stamp(self.source/name, kind):
                    return False
        return True

    def attach(self, checked):
        for name, record in self.receipt['files'].items():
            checked[self.app/'resource'/name] = record[5], record[2]
        return self.receipt['native_digest']

    def verified_volume(self, path, index_id, expected):
        """Skip extraction only for an unchanged, previously verified V43 ZIP."""
        marker = [str(path.resolve()), index_id, expected, _stamp(path, stat.S_ISREG)]
        if self.hot and self.code_only and self.receipt.get('volumes', {}).get(path.name) == marker:
            return True
        if sha(path.read_bytes()) != expected or _stamp(path, stat.S_ISREG) != marker[-1]:
            raise ValueError('V43 corrupt or changed volume '+path.name)
        if not self.hot and self.receipt is not None:
            self.receipt.setdefault('volumes', {})[path.name] = marker
        return False

    def seal(self, checked, base_id, digest):
        if not self.receipt:
            return
        self.receipt.update(base_id=base_id, native_digest=digest)
        for name, record in self.receipt['files'].items():
            h, size = checked[self.app/'resource'/name]
            if size != record[2]:
                raise ValueError('Native input changed: '+name)
            record.append(h)
        if not self._matches(self.receipt, False):
            raise ValueError('Native inputs changed during staging')

    def stage_kept(self, removed):
        # The IPA still needs title, bootstrap and special-case assets.
        # Copy only those regular files. Never follow a changed parent link.
        validated = set()
        count = 0
        for name, stamp in self.receipt['files'].items():
            if 'resource/'+name in removed:
                continue
            source = self.source/name
            parent = source.parent
            while parent != self.source and parent not in validated:
                key = parent.relative_to(self.source).as_posix()
                if self.receipt['dirs'][key] != _stamp(parent, stat.S_ISDIR):
                    raise Rebuild55('Retained directory changed: '+key)
                validated.add(parent)
                parent = parent.parent
            if stamp[:5] != _stamp(source, stat.S_ISREG):
                raise Rebuild55('Retained file changed: '+name)
            target = self.app/'resource'/name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target, follow_symlinks=False)
            if stamp[:5] != _stamp(source, stat.S_ISREG):
                raise Rebuild55('Retained file changed while staging: '+name)
            count += 1
        print('V55.1 native files staged', count, 'skipped', len(self.receipt['files'])-count)


def _published(path, digest):
    return {'path': os.path.abspath(path), 'stamp': _stamp(path, stat.S_ISREG), 'sha': digest}


def previous_pack(cache, output, digest):
    """A code-only build may leave the last verified cumulative file in place."""
    if output is None:
        return None
    try:
        note = cache.with_suffix('.pack55.json')
        if note.is_symlink() or note.stat().st_size > 16384:
            return None
        old = json.loads(note.read_bytes())
        return old if old == _published(output, digest) else None
    except (OSError, ValueError):
        return None


def confirm_pack(cache, output, reuse):
    """Before publishing the IPA, recheck a reused output or hash the new one."""
    if reuse.is_file():
        proof = json.loads(reuse.read_bytes())
        digest = proof['sha']
        if _published(output, digest) != proof:
            raise ValueError('Cumulative pack changed while building the IPA')
        print('V55.1 unchanged cumulative pack, reused verified output')
    else:
        from tempfile import NamedTemporaryFile
        stamp = _stamp(output, stat.S_ISREG)
        h = hashlib.sha256()
        with output.open('rb') as src:
            for chunk in iter(lambda: src.read(1 << 20), b''):
                h.update(chunk)
        digest = h.hexdigest()
        proof = _published(output, digest)
        if proof['stamp'] != stamp:
            raise ValueError('Cumulative pack changed during verification')
        try:
            with NamedTemporaryFile(dir=cache.parent, delete=False) as tmp:
                name = Path(tmp.name)
                tmp.write(json.dumps(proof).encode())
            try:
                os.replace(name, cache.with_suffix('.pack55.json'))
            finally:
                name.unlink(missing_ok=True)
        except OSError as error:
            print('V55.1 could not cache cumulative output identity:', error)
    print(digest, ' ', output, sep='')


if __name__ == '__main__':
    import sys
    confirm_pack(*map(Path, sys.argv[1:]))
