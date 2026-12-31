"""python3 tools/test_cn_voice54.py <CN build 92> <Android 1.8.5 APK> <staged www/magica> <magia_audit_v24.tsv.gz>

Check the two arm64 dispatchers and the real catalog against a device inventory.
This cannot establish HCA integrity, actual playback, or SPFX frame timing.
"""
from pathlib import Path
import gzip
import json
import struct
import subprocess
import sys
from zipfile import ZipFile

from test_cn_timing531 import callee, signed, word


def literal(buf, pc, text):
    # Address used at this call site (ADRP + ADD), not a global strings search.
    page, add = struct.unpack_from('<II', buf, pc)
    assert page & 0x9f000000 == 0x90000000 and add & 0xffc00000 == 0x91000000
    assert page & 31 == (add >> 5) & 31
    delta = signed(((page >> 5 & 0x7ffff) << 2) | (page >> 29 & 3), 21)
    start = (pc & ~4095) + delta*4096 + (add >> 10 & 4095)
    assert buf.startswith(text + b'\0', start), (hex(pc), text)


def native(cn, android):
    # QbUtility::playVoiceType uses byte offsets in CN, signed rel32 in Android.
    cn_table, and_table = 0xd00f54, 0x16a84c4
    cases = [(0x15cd78 + 4*cn[cn_table+i], and_table + struct.unpack_from(
        '<i', android, and_table+4*i)[0]) for i in range(19)]
    # Fixed types and the first cue for each ranked/random type.
    cues = [42,43,47,51,52,53,56,59,61,63,67,68,69,70,71,72,73,74,75]
    random_offsets = {2:(0x50,0x60), 3:(0x14,0x20), 10:(0x14,0x20),
                      **{i:(12,24) for i in (6,7,8,9)}}
    for i, ((c, a), cue) in enumerate(zip(cases,cues), 1):
        if i == 1:
            assert (c, a) == (0x15cf4c, 0xa7ab98)
            c, a = 0x15cd5c, 0xa7a9b4
        if i in random_offsets:
            dc, da = random_offsets[i]
            assert callee(cn,c+dc-4) == 0xc00b8 and callee(android,a+da-8) == 0x857590
            assert word(cn,c+dc) == word(android,a+da) == 0x11000014 | cue << 10, i
        else:
            assert word(cn,c) == word(android,a) == 0x52800014 | cue << 5, i

    # Connect initiator/recipient and Doppel startup. Skill casting first
    # tries the explicit cue and has a separate 14/15/16 fallback.
    for c, a, kind in [(0x11dff0,0xa29ad4,12), (0x11e2a8,0xa29d64,13), (0x133648,0xa2a8d0,11)]:
        assert callee(cn,c) == 0x15ccf4 and callee(android,a) == 0x84e160
        assert word(cn,c-4) == 0x52800001 | kind << 5
        assert word(android,a-4) == (0x321e07e1 if kind == 12 else word(cn,c-4))
    for c, a, target, plt in [
        (0x286c24,0xa2e728,0x15ca10,0x83e990), (0x286c50,0xa2e754,0x1c1904,0x823dd0),
        (0x286c5c,0xa2e760,0x15ccf4,0x84e160), (0x15cbc8,0xa7a810,0x151bd0,0x837830),
        (0x1c064,0x8f420c,0x1520b0,0x832610), (0x1c170,0x8f42b4,0x1523e4,0x8444f0),
        (0x1c328,0x8f44e4,0x151bd0,0x837830), (0x273650,0x910458,0x31a354,0x82b800),
        (0x27365c,0x910464,0x31d298,0x8519e0), (0x273664,0x91046c,0x31a91c,0x85e9d0)
    ]:
        assert callee(cn,c) == target and callee(android,a) == plt, hex(c)
    # CommonFrameEvent::onSe tail-calls sePlayWithNumber, independently
    # of its jingle, surround and voice events.
    for image,pc,target in [(cn,0x1bf94,0x151aa0),(android,0x8f41ac,0x8425b0)]:
        branch = word(image,pc)
        assert branch >> 26 == 5 and pc+4*signed(branch,26) == target
    assert word(cn,0x1c19d4) == 0x52800200 and word(android,0xabcd94) == 0x321c03e0
    assert word(cn,0x1c1a08) == 0x528001c8 and word(android,0xabcdb0) == 0x321f0be8
    assert word(cn,0x1c1a0c) == word(android,0xabcdb4) == 0x1a880500

    # Unit voices keep their bank; CommonFrameEvent uses a literal "_00_"
    # and an independent frame actor/cue. Both widths are minima, never slices.
    for c,a,text in [
        (0x15cad4,0xa7a710,b'vo_char_'), (0x15cb04,0xa7a740,b'_'), (0x15cb50,0xa7a790,b'_'),
        (0x1c2b0,0x8f4464,b'vo_char_'), (0x1c2c8,0x8f447c,b'_00_'),
        (0x271070,0x90d4b4,b'_hca.hca'), (0x271084,0x90d4cc,b'resource/sound_native/bgm/'),
        (0x2733ec,0x9100c0,b'_hca.hca'), (0x273400,0x9100d4,b'resource/sound_native/voice/')
    ]:
        literal(cn,c,text)
        literal(android,a,text)
    assert word(cn,0x15cb1c) == 0xf9413109 and word(android,0xa7a758) == 0xf9413909
    for c,a in [(0x15cb7c,0xa7a7b8), (0x1c2f4,0x8f44a4)]:
        assert word(cn,c) == 0x52800049 and word(android,a) == 0x321f03e9
    for c,a in [(0x1c2c0,0x8f4474), (0x1c2fc,0x8f44b4)]:
        assert word(cn,c) == word(android,a)
    for ext in ('acf','acb'):
        name = f'resource/sound_native/se/magireco.{ext}'.encode() + b'\0'
        assert name in cn and name in android


def inventory(path, apk):
    voices, bgms, se = set(), set(), {}
    # Bundle and Application Support may legitimately contain the same name.
    # Flag conflicting sizes without treating equal length as proof of identity.
    sizes, shared = {}, set()
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        for line in f:
            if not line.startswith('actual\t'):
                continue
            _, root, name, actual, size, *_ = line.rstrip('\n').split('\t')
            if not name.startswith('resource/sound_native/'):
                continue
            if name.startswith('resource/sound_native/se/') and root == 'bundle':
                se[name] = int(size)
            if not name.endswith('_hca.hca'):
                continue
            assert name == actual and int(size) > 24, name
            if name in sizes:
                assert sizes[name] == size, (name,sizes[name],size)
                shared.add(name)
            sizes[name] = size
            if name.startswith('resource/sound_native/voice/vo_char_'):
                voices.add(name.split('/')[-1][:-8])
            elif name.startswith('resource/sound_native/bgm/'):
                bgms.add(name.split('/')[-1][:-8])
    for ext in ('acf','acb'):
        name = 'resource/sound_native/se/magireco.' + ext
        assert se[name] == apk.getinfo('assets/'+name).file_size, name
    keys = Path(__file__).resolve().parents[1]/'original/cn-offline/VoiceKeys43.json.gz'
    with gzip.open(keys, 'rt') as f:
        expected = set(json.load(f))
    assert expected <= voices, sorted(expected - voices)[:10]
    print(f'voice54: {len(sizes)} loose HCA paths, {len(shared)} shared names, no size conflicts')
    return dict(voices=sorted(voices), bgms=sorted(bgms))


if __name__ == '__main__':
    game, apk, stage, audit = sys.argv[1:]
    with ZipFile(apk) as z:
        native(Path(game).read_bytes(), z.read('lib/arm64-v8a/libmadomagi_native.so'))
        sound = inventory(audit, z)
    print(f'voice54: 19 native dispatch entries, SE ACF/ACB sizes, {len(sound["voices"])} character HCA keys', flush=True)
    subprocess.run(['node',Path(__file__).with_suffix('.cjs'),stage], input=json.dumps(sound), text=True, check=True)
