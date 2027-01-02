# SPDX-License-Identifier: GPL-3.0-only
"""Optional ARM64 emulation with the real CN92 binary. Only this test needs unicorn.
python3 tools/test_cn_story_cues7117.py CN92 [cn_scenario_update.zip [cn_voice_01.zip cn_voice_02_done.zip]]
"""
from collections import Counter
import json
import re
from pathlib import Path
from struct import pack, pack_into, unpack, unpack_from
import sys
from zipfile import ZipFile

from unicorn import Uc, UC_ARCH_ARM64, UC_MODE_ARM, UC_HOOK_CODE
from unicorn.arm64_const import (UC_ARM64_REG_X0, UC_ARM64_REG_X1, UC_ARM64_REG_X2,
                                 UC_ARM64_REG_X3, UC_ARM64_REG_X4, UC_ARM64_REG_X5,
                                 UC_ARM64_REG_X6, UC_ARM64_REG_X19, UC_ARM64_REG_X21,
                                 UC_ARM64_REG_X22, UC_ARM64_REG_X23, UC_ARM64_REG_X27,
                                 UC_ARM64_REG_X29, UC_ARM64_REG_SP,
                                 UC_ARM64_REG_PC, UC_ARM64_REG_LR)
import cn_story719
from cn_story_cues7117 import (TURN, FILTER, ACTOR, NEXT, CODE, END, TURN_KEYS,
                               GROUP, SIMPLE, STOPS, PARSE, STOP_SLOT,
                               ACTOR_HINTS, _inline, apply_story_cues)

BASE, WORK = 0x100000000, 0x101300000
CUE = 'fullvoice/section_102303/vo_full_102303-10-1'


def check_parser(image, original=False):
    # Run parseTurn and parseChara, stopping at the native addCommand
    # boundary to observe their output. Supply libc++ and a retaining queue.
    cpu = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
    cpu.mem_map(BASE, WORK + 0x10000 - BASE)
    cpu.mem_write(BASE, bytes(image[:0x1200000]))
    read, write = cpu.reg_read, cpu.reg_write
    cpu.mem_write(BASE + 0xf4c880, pack('<Q', WORK))
    member, done, stack = WORK + 0x100, WORK + 0x2000, WORK + 0xe000
    commands, freed, events = [], [], []
    queue, obj, sprite = WORK + 0x800, WORK + 0x900, WORK + 0xa00
    cpu.mem_write(queue, pack('<Q', obj))
    cpu.mem_write(sprite, pack('<Q', BASE + 0xf9a0b8))  # CN92 Live2D vtable
    cpu.mem_write(BASE + 0x11f9570, pack('<Q', WORK))
    heap = WORK + 0x3000

    def word(p):
        return unpack('<Q', cpu.mem_read(p, 8))[0]

    def string(p):
        n = cpu.mem_read(p + 23, 1)[0]
        return bytes(cpu.mem_read(word(p), word(p+8)) if n & 128 else cpu.mem_read(p, n))

    def external(uc, pc, size, user):
        nonlocal heap
        op = pc - BASE
        a, b, n = read(UC_ARM64_REG_X0), read(UC_ARM64_REG_X1), read(UC_ARM64_REG_X2)
        if op == 0xce4cd0:
            data = bytes(cpu.mem_read(b, 23)).split(b'\0', 1)[0]
            assert len(data) < 23
            cpu.mem_write(a, data.ljust(23, b'\0') + bytes([len(data)]))
        elif op == 0xce6b78:
            write(UC_ARM64_REG_X0, bytes(cpu.mem_read(a, 150)).index(b'\0'))
        elif op == 0xce4b68:
            other = bytes(cpu.mem_read(read(UC_ARM64_REG_X3), read(UC_ARM64_REG_X4)))
            assert b == 0 and n == 2**64-1
            write(UC_ARM64_REG_X0, int(string(a) != other))
        elif op == 0xce515c:
            write(UC_ARM64_REG_X0, heap)
            heap += (a+15) & ~15
            assert heap < stack - 0x2000
        elif op == 0xce60ec:
            cpu.mem_write(a, bytes(cpu.mem_read(b, n)))
        elif op == 0xce4d48:
            data = bytes(cpu.mem_read(b, 24))
            if data[23] & 128:
                value = string(b)
                cpu.mem_write(heap, value+b'\0')
                data = pack('<Q', heap) + data[8:]
                heap += (len(value)+16) & ~15
            cpu.mem_write(a, data)
        elif op == 0xce512c:
            assert a not in freed
            freed.append(a)
        elif op == 0xb3ecc:  # getChara
            write(UC_ARM64_REG_X0, sprite if visible else 0)
        elif op == 0x225ad0:  # Live2D sprite::playVoice
            assert a == sprite
            events.append(('play', string(b)))
        elif op in (0x151bd0, 0x151d50):  # SoundManager::voicePlay/voiceStop
            assert a == WORK
            events.append(('play' if op == 0x151bd0 else 'stop',
                           bytes(cpu.mem_read(b, 100)).split(b'\0', 1)[0]))
        elif op == 0x26e19c:  # StoryUnitBase::finishCommand
            assert a == WORK
            events.append(('finish', b))
        elif op == 0x1aa768:
            command = read(UC_ARM64_REG_X3)
            value, control = word(command), word(command+8)
            cpu.mem_write(obj+0x28, pack('<QQ', value, control))
            cpu.mem_write(control + 8, pack('<Q', word(control + 8)+1))
            key = string(read(UC_ARM64_REG_X4))
            payload = word(value + 0x40) if b == 9 else value
            if key == b'voiceFullAuto':
                assert original and not payload
            text = string(payload+8) if payload and key in (b'voiceFull', b'voiceFullStop', b'effect') else b''
            commands.append((key, b, n, read(UC_ARM64_REG_X6), text, control))
        write(UC_ARM64_REG_PC, read(UC_ARM64_REG_LR))

    # __dynamic_cast (ce5228) returns the supplied pointer for these
    # statically known CommandValueChara and CommandValueString types.
    for op in (0xce4cd0, 0xce6b78, 0xce4b68, 0xce515c, 0xce60ec, 0xce4d48, 0xce512c, 0x1aa768,
               0xce5228, 0xb3ecc, 0x225ad0, 0x151bd0, 0x151d50, 0x26e19c):
        cpu.hook_add(UC_HOOK_CODE, external, begin=BASE+op, end=BASE+op)

    def parse(key, actor, value=CUE, by_ref=False):
        commands.clear()
        freed.clear()
        src = member + 0x200
        cpu.mem_write(src, value.encode()+b'\0')
        if by_ref:
            cpu.mem_write(src+0x80, key.encode()+b'\0')
        name = pack('<QQ6xH', len(key), src+0x80, 0x405) if by_ref else _inline(key.encode())
        raw = name + (pack('<QQ6xH', len(value), src, 0x405) if value else pack('<22xH', 3))
        cpu.mem_write(member, raw)
        cpu.mem_write(member + 0x100, b'0' + bytes(22)+b'\1')
        write(UC_ARM64_REG_SP, stack)
        write(UC_ARM64_REG_LR, done)
        write(UC_ARM64_REG_X0, WORK+0x400)
        write(UC_ARM64_REG_X1, member)
        write(UC_ARM64_REG_X2, member+0x100 if actor else WORK+0x500)
        write(UC_ARM64_REG_X3, 101100)
        write(UC_ARM64_REG_X4, 0)
        write(UC_ARM64_REG_X5, WORK+0x500)
        cpu.emu_start(BASE+(0x1aaadc if actor else 0x19be60), done, count=10000)
        assert read(UC_ARM64_REG_PC) == done and read(UC_ARM64_REG_SP) == stack
        assert cpu.mem_read(member, 48) == raw and commands, commands
        for ptr, count in Counter(cmd[-1] for cmd in commands).items():
            assert word(ptr+8) == count-1  # only queue ownership remains
        if value == 'hello':
            return [cmd[:-1] for cmd in commands]
        cmd, = commands
        if len(value) >= 23 and not original:
            assert len(freed) == 1  # the native temporary, not the cue
        return cmd[:-1]

    def dispatch(actor, stop=False):
        # Run onVoiceFull/Stop with either value of the native flag. The
        # original unit must finish even if getChara returns nullptr.
        handler = (0xb0be4 if stop else 0xb0940) if actor else (0x2f5ff8 if stop else 0x2f5ea4)
        for mode in (0, 1):
            events.clear()
            write(UC_ARM64_REG_LR, done)
            write(UC_ARM64_REG_X0, WORK)
            write(UC_ARM64_REG_X1, queue)
            write(UC_ARM64_REG_X2, mode)
            cpu.emu_start(BASE+handler, done, count=500)
            expected = [('stop' if stop else 'play', CUE.encode())] if visible or stop else []
            assert events == expected + [('finish', mode)]
            assert read(UC_ARM64_REG_PC) == done and read(UC_ARM64_REG_SP) == stack
            assert word(word(obj+0x30)+8) == 0
            if actor:
                assert word(word(word(obj+0x28)+0x48)+8) == 0

    if original:
        for key in ('voiceFullAuto', 'slideOut', *ACTOR_HINTS):
            assert parse(key, True, CUE if key == 'voiceFullAuto' else '') == (key.encode(), 9, 20, 1, b'')
        return
    for actor in (True, False):
        full = parse('voiceFull', actor)
        assert full == (b'voiceFull', 9 if actor else 5, 26 if actor else 10, 1, CUE.encode())
        assert parse('voiceFullAuto', actor) == full
        for visible in ((False, True) if actor else (True,)):
            dispatch(actor)
        assert parse('voiceFullStop', actor)[::4] == (b'voiceFullStop', CUE.encode())
        dispatch(actor, stop=True)
    # Same two non-owning RapidJSON strings as the auto-stop adapter.
    assert parse('voiceFullStop', False, by_ref=True) == (b'voiceFullStop', 5, 63, 1, CUE.encode())
    dispatch(False, stop=True)
    assert parse('slideOut', True, '') == parse('effect', True, 'fadeout')
    for alias, (target, bit) in TURN_KEYS.items():
        if bit == 10 and alias.startswith(('textAv', 'nameAv')):
            assert parse(alias, False, 'hello') == parse(target, False, 'hello')
    print('ARM64 actor, sound, stop, exit, command ownership and return paths passed')


def check_turn_boundary(image):
    cpu = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
    cpu.mem_map(BASE, WORK + 0x10000 - BASE)
    cpu.mem_write(BASE, bytes(image[:0x1b0000]))
    group, rows, fields, frame, callback = (WORK+i for i in (0x100, 0x200, 0x400, 0x800, 0x1000))
    cpu.mem_write(group + 0x20, pack('<Q', rows))
    cpu.mem_write(frame - 0x90, pack('<Q', group))
    for i in range(3):
        cpu.mem_write(rows+24*i, pack('<QQ6xH', 2, fields+96*i, 3))
    for site, branch in ((GROUP, 0x97f9a82a), (SIMPLE, 0x97f9a325)):
        assert unpack_from('<I', image, site)[0] == branch
        for i in range(3):
            for j in (0, 1):
                for provider in (0, callback):
                    cpu.mem_write(BASE+STOP_SLOT, pack('<Q', provider))
                    args = {UC_ARM64_REG_X0: WORK, UC_ARM64_REG_X1: fields+96*i+48*j,
                            UC_ARM64_REG_X2: frame-0xa0, UC_ARM64_REG_X23: i,
                            UC_ARM64_REG_X22: group if site == GROUP else 0,
                            UC_ARM64_REG_X29: frame, UC_ARM64_REG_SP: WORK+0xf000}
                    for reg, value in args.items():
                        cpu.reg_write(reg, value)
                    use = provider and i and not j
                    dest = callback if use else BASE+PARSE
                    cpu.emu_start(BASE+site, dest, count=20)
                    assert cpu.reg_read(UC_ARM64_REG_PC) == dest
                    assert cpu.reg_read(UC_ARM64_REG_LR) == BASE+site+4
                    assert all(cpu.reg_read(reg) == value for reg, value in args.items())
                    if use:
                        assert cpu.reg_read(UC_ARM64_REG_X3) == rows+24*(i-1)
    print('ARM64 grouped/simple ADV, first member, group boundary and absent provider passed')


def check_lookup(image):
    # Place keys against an unmapped page and vary the RapidJSON flags.
    # E.g. a malformed numeric voice member must not reach GetString().
    uc = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
    member, limit = BASE + 0x1f0000, BASE + 0x200000
    uc.mem_map(BASE, limit - BASE)
    uc.mem_write(BASE, bytes(image[:0x1b0000]))
    uc.hook_add(UC_HOOK_CODE, lambda cpu, *_: cpu.emu_stop(), begin=BASE+NEXT, end=BASE+NEXT)
    actors = {'slideOut': ('effect', 0), 'voiceFullAuto': ('voiceFull', 10)}
    keys = set(TURN_KEYS) | set(ACTOR_HINTS) | set(actors)
    variants = {m for k in keys for m in (k.upper(), k+'X', k[:-1])}
    keys.update(variants, ('', 'id', 'chara', 'item', 'voice', 'voiceStop', 'voiceFull',
                           'voiceFullStop', 'motion', 'lipSynch', 'pos', 'textLeft', 'effect',
                           'narration', 'autoTurnLast'))
    for site, keyreg, memberreg, aliases in (
            (TURN, UC_ARM64_REG_X21, UC_ARM64_REG_X27, TURN_KEYS),
            (ACTOR, UC_ARM64_REG_X19, UC_ARM64_REG_X22, actors),
            (FILTER, UC_ARM64_REG_X22, UC_ARM64_REG_X27, {})):
        for key in sorted(keys):
            raw = key.encode()+b'\0'
            start = limit - len(raw)
            uc.mem_write(start, raw)
            for flags in (0, 3, 0x1c05, 0x1f6, 0x216):
                uc.reg_write(keyreg, start)
                uc.reg_write(memberreg, member)
                uc.mem_write(member+46, pack('<H', flags))
                uc.emu_start(BASE+site, BASE+site+4, count=1600)
                skip = site == FILTER and key in ACTOR_HINTS
                assert uc.reg_read(UC_ARM64_REG_PC) == BASE + (NEXT if skip else site+4)
                if skip:
                    continue
                target, bit = aliases.get(key, (key, 0))
                valid = (flags & (1 << bit)) if bit else flags == 3
                expected = target if valid else key
                addr = uc.reg_read(UC_ARM64_REG_X0)
                assert addr == uc.reg_read(keyreg)
                assert bytes(uc.mem_read(addr, len(expected)+1)) == expected.encode()+b'\0'
                if expected == key:
                    assert addr == start
                if site == ACTOR and key == 'slideOut' and flags == 3:
                    pair = _inline(b'effect') + _inline(b'fadeout')
                    assert uc.mem_read(uc.reg_read(memberreg), 48) == pair
                else:
                    assert uc.reg_read(memberreg) == member
    print('ARM64 exact keys, value types and original fallthrough passed')


def check_audio_paths(image):
    # CriSoundImpl::criVoiceStart probes voice/<key>_hca.hca first, then
    # resolves fullvoice/<section>/<cue> relative to sound_native/.
    for pc, expected in ((0x2733ec, b'_hca.hca'), (0x273400, b'resource/sound_native/voice/'),
                         (0x2734d4, b'_hca.hca'), (0x2734e8, b'resource/sound_native/')):
        page, add = unpack_from('<II', image, pc)
        assert page & 0x9f000000 == 0x90000000 and add & 0xffc00000 == 0x91000000
        assert page & 31 == (add >> 5) & 31
        pages = ((page >> 5 & 0x7ffff) << 2) | (page >> 29 & 3)
        address = (pc & ~4095) + (pages << 12) + (add >> 10 & 4095)
        assert image.startswith(expected + b'\0', address)


def check_guards(image):
    raw = bytearray(image)
    for address in (TURN, FILTER, ACTOR, CODE, GROUP, SIMPLE, STOPS, END-1, 0x2f607c, 0x273a08):
        raw[address] ^= 1
        try:
            apply_story_cues(raw)
        except ValueError:
            pass
        else:
            raise AssertionError(hex(address))
        raw[address] ^= 1

    # The callback follows the existing model slot in the CN92 __DATA
    # zero-fill tail. Leave the first slot usable and reject either a
    # truncated segment or a section covering only the second slot.
    raw = cn_story719.previous(image)
    pos = 32
    for _ in range(unpack_from('<I', raw, 16)[0]):
        cmd, size = unpack_from('<II', raw, pos)
        if cmd == 25 and raw[pos+8:pos+24].rstrip(b'\0') == b'__DATA':
            break
        pos += size
    else:
        raise AssertionError('Missing CN92 data segment')
    vm = unpack_from('<Q', raw, pos+24)[0]
    for field, value in ((pos+32, BASE+STOP_SLOT-vm), (pos+size-80+32, BASE+STOP_SLOT)):
        test = bytearray(raw)
        pack_into('<Q', test, field, value)
        try:
            cn_story719.apply(test)
        except ValueError:
            pass
        else:
            raise AssertionError('Unsafe ADV callback slot accepted')


def check_scripts(path, voices=()):
    catalog = Path(__file__).resolve().parents[1] / 'docs/resource-catalog/asset_fullvoice.json'
    files = {record['path'] for record in json.loads(catalog.read_bytes())}
    counts, scripts = Counter(), Counter()
    group = 'fullvoice/section_103204/vo_full_103204-5-'
    split = {group+'2': (103401, ('alex', 'asahi', 'urara')),
             group+'5': (103701, ('mikage', 'nayuta'))}
    embedded = 'fullvoice/section_103205/vo_full_103205-5-22'
    physical, split_calls, samples = set(), set(), {}
    for voice in voices:
        with ZipFile(voice) as z:
            for info in z.infolist():
                prefix = 'madomagi/resource/sound_native/'
                if not info.filename.startswith(prefix+'fullvoice/') or not info.file_size:
                    continue
                relative = info.filename[len(prefix):]
                physical.add(relative)
                if relative.startswith(('fullvoice/section_102303/', group, embedded)):
                    audio = z.read(info)
                    assert bytes(b & 127 for b in audio[:4]) == b'HCA\0'
                    blocks, leading, trailing = unpack_from('>IHH', audio, 16)
                    samples[relative] = blocks*1024 - leading - trailing
    with ZipFile(path) as z:
        for name in z.namelist():
            if '/adv/' not in name or not name.endswith('.json'):
                continue
            raw = z.read(name)
            if b'"voiceFullAuto"' not in raw:
                continue
            groups = json.loads(raw).get('story')
            if not isinstance(groups, dict):
                continue
            stem = Path(name).stem
            if stem.startswith('102303-10_'):
                rows = groups['group_1']
                assert rows[1]['chara'][0]['voiceFullAuto'] == CUE
                assert rows[1]['textRight'].endswith('呼呜!!') and rows[2]['textRight'] == '枫！'
            for rows in groups.values():
                if not isinstance(rows, list):
                    continue
                for index, turn in enumerate(rows):
                    if not isinstance(turn, dict):
                        continue
                    auto = 0
                    for holder in [turn, *(turn.get('chara') or [])]:
                        if not isinstance(holder, dict) or 'voiceFullAuto' not in holder:
                            continue
                        assert 'voiceFull' not in holder
                        assert index+1 < len(rows) and rows[index+1]
                        auto += 1
                        cue = holder['voiceFullAuto']
                        assert cue.startswith('fullvoice/section_')
                        if cue in split:
                            assert holder['id'] == split[cue][0]
                            assert len(re.findall(re.escape(cue.encode()) + rb'(?![0-9])', raw)) == 1
                            split_calls.add(cue)
                        if cue == embedded:
                            for name in ('aru', 'kagome'):
                                path_ = cue + '_' + name
                                assert path_ in turn['textRight']
                                assert not voices or path_ + '_hca.hca' in physical
                        counts['turn' if holder is turn else 'actor'] += 1
                        counts['stop'] += 'voiceFullStop' in holder
                        scripts[stem] += 1
                        relative = cue + '_hca.hca'
                        match = 'sound_native/' + relative in files
                        counts['catalog'] += match
                        counts['pack'] += relative in physical
                        if stem.startswith('102303-'):
                            assert match and (not voices or relative in physical)
                    counts['turns'] += bool(auto)
                    counts['ensemble'] += auto > 1
    assert len([k for k in scripts if k.startswith('102303-')]) == 23
    assert scripts['102303-10_riRcZ'] == 10 and scripts['101101-1'] == 0
    assert (counts['actor'], counts['turn'], counts['stop']) == (46316, 3790, 622), counts
    assert (counts['turns'], counts['ensemble']) == (50018, 75), counts
    assert split_calls == set(split)
    if voices:
        for cue, (_, speakers) in split.items():
            sizes = {samples[cue + '_' + speaker + '_hca.hca'] for speaker in speakers}
            assert len(sizes) == 1 and min(sizes) > 0
        assert counts['pack'] >= 50100
        print(f'{counts["pack"]} direct matches in voice packs. 102303 HCA headers and CRCs passed.')
    assert counts['catalog'] >= 50089
    print(f'{len(scripts)} ADV scripts, {counts["actor"]} actor and {counts["turn"]} turn cues, '
          f'{counts["catalog"]} direct catalog matches. All 23 scripts in 102303 covered.')


if __name__ == '__main__':
    original = Path(sys.argv[1]).read_bytes()
    check_guards(original)
    check_parser(original, True)
    staged = cn_story719.stage(original)
    check_turn_boundary(staged)
    check_parser(staged)
    check_lookup(staged)
    check_audio_paths(staged)
    if len(sys.argv) > 2:
        check_scripts(sys.argv[2], sys.argv[3:])
