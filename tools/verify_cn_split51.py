#!/usr/bin/env python3
"""Compare matching full and slim builds without extracting either IPA.

Pass a cn_base51.py index, merged madomagi folder or the directory of all
15 ZIPs. With an index, base content is verified against its recorded hashes.
The cumulative pack is always decoded and checked. Use matching binaries.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import stat
from zipfile import ZipFile, BadZipFile

from cn_base51 import load_base, validate_base
from cn_native51 import movable55
from cn_split51 import (BASIC, LIMIT, SPLIT, UP, WEB, aliases, base_files, basis_hash,
                        dump, external, read_pack, reusable55, safe, sha)


def _entries(ipa):
    entries = set(ipa.namelist())
    if len(entries) != len(ipa.infolist()):
        raise ValueError(f'Duplicate entry in {ipa.filename}')
    return entries


def _digest(ipa, name):
    h = sha256()
    with ipa.open(name) as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest(), ipa.getinfo(name).file_size


def _manifest(slim, root, index):
    raw = slim.read(root + SPLIT)
    info = json.loads(raw)
    if info.get('schema') != 51 or dump(info) != raw:
        raise ValueError('Expected a canonical V51 manifest')
    if basis_hash(index) != info['basis']:
        raise ValueError('The base index differs from the one used for this IPA')
    checklist = ''.join(name + '\n' for name in base_files(index, info['updates'])).encode()
    if sha(checklist) != info['checklist'] or slim.read(root + BASIC) != checklist:
        raise ValueError('Base path checklist mismatch')
    plan = slim.read(root + UP + 'plan.json')
    if sha(plan) != info['plan']:
        raise ValueError('Update plan mismatch')
    return info, json.loads(plan)


def _verify_files(full, root, removed, info, plan, index, pack):
    # read_pack bounds the stream, rejects duplicates and verifies each member's
    # decompressed length and SHA-256. Keep only sizes to bound peak memory.
    sizes = {key: len(data) for key, data in read_pack(pack)}
    # Count references independently of the splitter and upgrade generator.
    # A single verified member may satisfy several paths across all sections.
    referenced = set()
    reserved = {alias.casefold() for key in plan for alias in aliases(key)}
    pending = removed.copy()
    report = {}
    for kind, prefix in (('updates', UP), ('web', WEB), ('native', '')):
        for source in ('base', 'delta'):
            report[kind+'_'+source] = {'files': 0, 'bytes': 0}
        for key, row in info[kind].items():
            name = root + prefix + key
            source, provider = row['source'], row['path']
            expected = row['sha'], row['bytes']
            if (name not in pending or not safe(key) or not safe(provider)
                    or type(row['bytes']) is not int or not 0 < row['bytes'] <= LIMIT
                    or stat.S_IFMT(full.getinfo(name).external_attr >> 16) not in (0, stat.S_IFREG)):
                raise ValueError('Unexpected removal claim '+name)
            if kind == 'native':
                if (not key.startswith('resource/') or provider not in aliases(key)
                        or (source == 'delta' and (provider != key or not movable55(key)))):
                    raise ValueError('Invalid native provider '+provider)
            elif provider != external(key):
                raise ValueError('Wrong provider for '+key)
            if kind == 'updates':
                original = plan.get(key, {})
                if (original.get('layer') not in ('JS101', 'Pack68', 'shared-localization')
                        or original.get('policy') not in ('delta', 'known')
                        or key.startswith('resource/scenario/json/general/')
                        or (original['sha'], original['bytes']) != expected):
                    raise ValueError('Conflicting update '+key)
            elif key.casefold() in reserved or provider.casefold() in reserved:
                raise ValueError('Unexpected provider or overlapping path '+key)
            if kind == 'web':
                with full.open(name) as f:
                    head = f.read(8)
                if (not key.startswith('resource/image_web/')
                        or not key.lower().endswith(('.jpg', '.jpeg', '.png'))
                        or not 8 <= row['bytes'] <= 16 << 20
                        or not head.startswith((b'\x89PNG\r\n\x1a\n', b'\xff\xd8\xff'))):
                    raise ValueError('Invalid Web image '+key)
            donor = row.get('reuse', provider)
            if 'reuse' in row and (source != 'base' or provider != external(key)
                    or donor.casefold() in reserved or not reusable55(donor)):
                raise ValueError('Unsafe content provider '+donor)
            if source == 'base':
                supplied = index.get(donor)
            elif source == 'delta':
                supplied = row['sha'], sizes.get(row['sha'])
                referenced.add(row['sha'])
            else:
                raise ValueError('Unknown source for '+key)
            if supplied != expected or _digest(full, name) != expected:
                raise ValueError('Cannot reconstruct '+name+' from '+source+' '+provider)
            pending.remove(name)
            group = report[kind+'_'+source]
            group['files'] += 1
            group['bytes'] += row['bytes']
    if pending:
        raise ValueError(f'{len(pending)} unexplained removals including {min(pending)}')
    if referenced != set(sizes):
        raise ValueError('Cumulative pack does not match declared delta hashes')
    if report != info['report']:
        raise ValueError('Manifest totals mismatch')
    return report, len(sizes), sum(sizes.values())


def verify(full_ipa, slim_ipa, base, pack):
    index = load_base(base)
    validate_base(index)
    with ZipFile(full_ipa) as full, ZipFile(slim_ipa) as slim:
        before, after = _entries(full), _entries(slim)
        roots = [name[:-len(SPLIT)] for name in after
                 if re.fullmatch(r'Payload/[^/]+\.app/'+re.escape(SPLIT), name)]
        if len(roots) != 1:
            raise ValueError('Expected one app with an embedded resources51.json')
        root = roots[0]
        if after - before != {root + BASIC, root + SPLIT}:
            raise ValueError('Only the V51 manifest and base checklist may be added')
        info, plan = _manifest(slim, root, index)
        report, members, decoded = _verify_files(full, root, before-after, info, plan, index, pack)
        same = before & after
        for name in sorted(same):
            a, b = full.getinfo(name), slim.getinfo(name)
            if (a.external_attr != b.external_attr or a.file_size != b.file_size
                    or _digest(full, name) != _digest(slim, name)):
                raise ValueError('Retained entry differs between builds '+name)
        # The logical sizes below include repeated names and uncompressed
        # bytes. Report the three actual file lengths separately, including
        # the slim IPA's new manifest and checklist.
        full_size, slim_size = Path(full_ipa).stat().st_size, Path(slim_ipa).stat().st_size
        return dict(full_ipa_bytes=full_size, slim_ipa_bytes=slim_size, pack_bytes=Path(pack).stat().st_size,
                    saved_ipa_bytes=full_size-slim_size,
                    full_files=len(before), slim_files=len(after), added_files=len(after-before),
                    identical_files=len(same), identical_bytes=sum(full.getinfo(k).file_size for k in same),
                    restored_files=len(before-after), restored_bytes=sum(r['bytes'] for r in report.values()),
                    cumulative_members=members, cumulative_decoded_bytes=decoded,
                    base_input='index' if Path(base).is_file() else 'files', providers=report)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    for field in ('full_ipa', 'slim_ipa', 'base', 'pack'):
        cli.add_argument(field, type=Path)
    try:
        result = verify(**vars(cli.parse_args()))
    except (OSError, BadZipFile, KeyError, TypeError, ValueError) as exc:
        cli.error(str(exc))
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
