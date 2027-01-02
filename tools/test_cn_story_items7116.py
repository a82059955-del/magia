# SPDX-License-Identifier: GPL-3.0-only
"""Optional CN92 ARM64 regression. Pass the main executable and scenario
update zip. Optionally pass the CN IPA as the third argument.
Requires Python unicorn for this test only. No emulator is used in the build.
"""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys
from zipfile import ZipFile

from unicorn import Uc, UC_ARCH_ARM64, UC_MODE_ARM, UC_HOOK_CODE
from unicorn.arm64_const import (UC_ARM64_REG_X0, UC_ARM64_REG_X1, UC_ARM64_REG_X2,
                                 UC_ARM64_REG_X3, UC_ARM64_REG_X4, UC_ARM64_REG_X21,
                                 UC_ARM64_REG_SP, UC_ARM64_REG_PC, UC_ARM64_REG_LR)
import cn_story719
from cn_story_items7116 import (CODE, END, NEXT, SITE, PATH_SITE, PATH_CODE, PATHS, PREFIX,
                                apply_story_items)

METADATA = {'path', 'base64', 'isBase64Encode'}
HINTS = {'iPhoneXScale': 1, 'anchor': 'skip'}
ACTIONS = {'visible', 'setVisible', 'opacity', 'scale', 'zOrder', 'rotation',
           'posX', 'questPosY', 'posY', 'action'}


def classify(image, keys):
    # Execute the actual item-key decision from the first path comparison to
    # either the parseItem fallthrough or the iterator's cleanup. Only the
    # external libc++ string comparison is supplied by the test.
    base, stack = 0x100000000, 0x100f00000
    dispatch = 0x1a65cc
    uc = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
    uc.mem_map(base, 0x1000000)
    uc.mem_write(base, bytes(image[:0xe10000]))
    uc.reg_write(UC_ARM64_REG_SP, stack)
    uc.reg_write(UC_ARM64_REG_X21, base + 0xdf3606)

    def compare(cpu, addr, size, ctx):
        read = cpu.reg_read
        assert read(UC_ARM64_REG_X0) == stack + 0x300
        assert read(UC_ARM64_REG_X1) == 0 and read(UC_ARM64_REG_X2) == 2**64 - 1
        n = read(UC_ARM64_REG_X4)
        assert n == len(key)
        other = bytes(cpu.mem_read(read(UC_ARM64_REG_X3), n))
        cpu.reg_write(UC_ARM64_REG_X0, int(key != other))
        cpu.reg_write(UC_ARM64_REG_PC, read(UC_ARM64_REG_LR))

    def stop(cpu, addr, size, ctx):
        cpu.emu_stop()

    for address, cb in ((0xce4b68, compare), (dispatch, stop), (NEXT, stop)):
        uc.hook_add(UC_HOOK_CODE, cb, begin=base+address, end=base+address)
    excluded = set()
    for field in sorted(keys):
        key = field.encode('ascii')
        assert len(key) < 23
        uc.mem_write(stack+0x300, key.ljust(23, b'\0') + bytes([len(key)]))
        uc.emu_start(base+0x1a6508, base+NEXT+4, count=90)
        pc = uc.reg_read(UC_ARM64_REG_PC) - base
        assert pc in (dispatch, NEXT), (field, hex(pc))
        if pc == NEXT:
            excluded.add(field)
    return excluded


def check_paths(staged):
    # Put each input immediately before an unmapped page. The string scan
    # must stop at the first mismatch or NUL, even for truncated names.
    base, stack = 0x106000000, 0x1061a8000
    uc = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
    uc.mem_map(base, 0x1aa000)
    uc.mem_write(base, bytes(staged[:0x1a7000]))
    uc.reg_write(UC_ARM64_REG_SP, stack)
    mapping = {PREFIX + k: PREFIX + v for k, v in PATHS.items()}
    tests = {'', 'blackpng', PREFIX + 'black.png', PREFIX + 'white.png'}
    for k, v in mapping.items():
        tests.update([k, v, k.upper(), k + '.png', k[:-1] + 'X'])
        tests.update(k[:i] for i in range(len(k)))
    for path in tests:
        data = path.encode() + b'\0'
        start = base + 0x1aa000 - len(data)
        uc.mem_write(start, data)
        uc.reg_write(UC_ARM64_REG_X1, start)
        until = base + PATH_SITE + 4
        uc.emu_start(until - 4, until, count=2500)
        assert uc.reg_read(UC_ARM64_REG_PC) == until
        assert uc.reg_read(UC_ARM64_REG_X0) == stack + 0x240
        address = uc.reg_read(UC_ARM64_REG_X1)
        expected = mapping.get(path, path).encode() + b'\0'
        assert bytes(uc.mem_read(address, len(expected))) == expected, path
        assert (address == start) == (path not in mapping)
    print(len(tests), 'ARM64 path checks passed for', len(mapping), 'exact corrections')
    return mapping


def check_native(raw):
    before = bytearray(raw)
    staged = cn_story719.stage(raw)
    for offset in (CODE, PATH_CODE, PATH_SITE, SITE):
        before[offset] ^= 1
        try:
            apply_story_items(before)
        except ValueError:
            pass
        else:
            raise AssertionError('accepted unexpected code')
        before[offset] ^= 1
    apply_story_items(before)
    assert raw[:CODE] == before[:CODE] and raw[END:PATH_SITE] == before[END:PATH_SITE]
    assert raw[PATH_SITE+4:SITE] == before[PATH_SITE+4:SITE]
    assert before[PATH_SITE:PATH_SITE+4] == staged[PATH_SITE:PATH_SITE+4]
    assert raw[SITE+4:] == before[SITE+4:]
    assert before[CODE:END] == staged[CODE:END] and before[SITE:SITE+4] == staged[SITE:SITE+4]
    # Prologue sets the three flags to zero. The regular player reads them
    # unchanged. Keep both sides of this contract in the assembled code.
    for lo, hi, expected in (
        (0x1801c0, 0x1801e0, 'b51d958767ba6fe28bcc5d492caf1eac7b89c02a666439042236f960fd3b141c'),
        (0x158134, 0x158228, 'be31f1a5e630fb0c3b28bec7e50c01f4537b840bc55ce4e8a6cba3d20d929b4d'),
    ):
        assert sha256(staged[lo:hi]).hexdigest() == expected
    keys = ACTIONS | METADATA | set(HINTS) | {'Anchor', 'anchos', 'iPhoneXScalf', 'iPhoneXScal',
                                              'base65', 'isBase64Encodf', 'path2', 'anchor2'}
    assert classify(raw, keys) == METADATA
    assert classify(staged, keys) == METADATA | set(HINTS)
    print('CN92 ARM64 metadata dispatch passed, prologue controls unchanged')
    return check_paths(staged)


def check_scenarios(path, mapping):
    affected = {key: set() for key in HINTS}
    counts = Counter()
    typos = Counter()
    with ZipFile(path) as archive:
        names = [n for n in archive.namelist() if n.endswith('.json')]
        for name in names:
            data = archive.read(name)
            if b'"item"' not in data:
                continue
            groups = json.loads(data).get('story')
            if not isinstance(groups, dict):
                continue
            short = Path(name).name
            paths = set()
            if short == '000003-4.json':
                rows = groups['group_1']
                assert rows[2]['textCenter'] == '嗯，就是现在！'
                assert [r['autoTurnLast'] for r in rows[3:7]] == [0.03]*4
                assert [(Path(i['path']).stem, i['visible']) for r in rows[3:7] for i in r['item']] == [
                    ('black', 'appear'), ('white', 'appear'), ('black', 'hide'),
                    ('black', 'appear'), ('white', 'hide'), ('black', 'hide')]
                assert rows[7]['turnEffect'] == 'promist' and rows[8]['textCenter'] == '哎…'
            for group in groups.values():
                if not isinstance(group, list):
                    continue
                for row in group:
                    if not isinstance(row, dict) or not isinstance(row.get('item'), list):
                        continue
                    for item in row['item']:
                        if not isinstance(item, dict):
                            continue
                        unknown = set(item) - ACTIONS - METADATA - set(HINTS)
                        assert not unknown, (name, unknown)
                        counts.update(item.keys())
                        ref = item.get('path', '')
                        paths.add(ref)
                        if ref in mapping:
                            typos[ref] += 1
                        if ref.startswith(PREFIX):
                            assert ref in mapping or ref.endswith(('.jpg', '.jpeg', '.png', '.webp')), (short, ref)
                        for key in HINTS.keys() & item.keys():
                            assert item[key] == HINTS[key] and item.keys() & ACTIONS, (name, key)
                            affected[key].add(short)
            for ref in paths & mapping.keys():
                assert mapping[ref] in paths, (short, ref)
    assert len(typos) == 4 and sorted(typos.values()) == [1, 1, 1, 4]
    assert {'000003-4.json', '000003-5.json'} <= affected['iPhoneXScale']
    assert '320091-1.json' in affected['anchor']
    print(len(names), 'scripts,', counts['path'], 'item paths,',
          len(set.union(*affected.values())), 'affected scripts,',
          {k: (counts[k], len(v)) for k, v in affected.items()})


def check_flashes(cn_ipa, update_zip, mapping):
    # Compare both pairs of flash sequences with the bundled Chinese
    # scenario. Only the file extension and Android layout hints may differ.
    def frames(archive, part):
        path, = [n for n in archive.namelist() if n.endswith('/000003-' + part + '.json')]
        group = json.loads(archive.read(path))['story']['group_1']
        result = []
        for index, row in enumerate(group):
            if row.get('autoTurnLast') != 0.03 or 'item' not in row:
                continue
            items = []
            for item in row['item']:
                props = {key: v for key, v in item.items() if key not in HINTS}
                key = props['path']
                props['path'] = str(Path(mapping.get(key, key)).with_suffix(''))
                items.append(props)
            result.append((index, items, row.get('se'), row.get('bgm')))
        return result

    with ZipFile(cn_ipa) as cn, ZipFile(update_zip) as update:
        for part in ('4', '5'):
            original = frames(cn, part)
            assert len(original) == 8 and original == frames(update, part), part
    print('All 16 prologue flash turns match CN timing, actions, positions and sound')


if __name__ == '__main__':
    fixes = check_native(Path(sys.argv[1]).read_bytes())
    if len(sys.argv) > 3:
        check_flashes(sys.argv[3], sys.argv[2], fixes)
    check_scenarios(sys.argv[2], fixes)
