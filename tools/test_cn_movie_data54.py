"""python3 tools/test_cn_movie_data54.py <CN build 92> <Android 1.8.5 APK> <staged www/magica> <magia_audit_v24.tsv.gz>

Compare the two engines' event tables and the inventory with the staged catalog.
The inventory records names and sizes, not decoded frames or playback timing.
"""
from collections import defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import struct
import subprocess
import sys
from zipfile import ZipFile

from test_cn_timing531 import callee, word


def frame_words(data, start, base, count):
    offsets = struct.unpack_from(f'<{count+1}Q', data, start)
    assert offsets[-1] == 0
    return [data[p-base:p-base+40].split(b'\0')[0].decode() for p in offsets[:-1]]


def native(cn, android):
    # Scene 21 accepts the base file and iterates numbered continuation files.
    assert word(cn, 0x8a318) == 0x528002a1  # popSceneMovie, layer 21
    assert callee(cn, 0x8a3b4) == callee(cn, 0x8a6e4) == 0x1535f0  # addFilePath
    assert word(cn, 0x8a6e8) == 0x11000694  # ++part
    assert callee(cn, 0x1539f4) == 0x8f494 and callee(cn, 0x153b00) == 0x8fba0
    assert callee(cn, 0x8f770) == 0x8f9ec  # CriMovieLayer::update -> stop
    assert callee(android, 0xd1f954) == callee(android, 0xd1fcf8) == 0x85b520

    # The Android battle renderer uses a different dispatch path. Match the
    # registered event and ELF relocation, not just a string in a resource.
    ios = frame_words(cn, 0x1164be0, 0x100000000, 35)
    apk = frame_words(android, 0x1cf6178, 0, 41)
    extra = [token for token in apk if token not in ios]
    assert extra == ['attackS', 'attackB', 'playMovie', 'changeBg', 'hidePlayer', 'showPlayer']
    assert ios == [token for token in apk if token not in extra]
    entry = 0x1d062c8 + 16 * apk.index('playMovie')
    reloc = struct.iter_unpack('<QQq', android[0x528960:0x528960+0x28a9e8])
    symbol, = [info >> 32 for addr, info, add in reloc if addr == entry and info & 0xffffffff == 257 and not add]
    assert struct.unpack_from('<Q', android, 0x59e28 + symbol*24 + 8)[0] == 0xa7059c
    assert callee(android, 0xa706a8) == 0x850ba0  # QbFieldManager::playMovie
    assert word(android, 0xa706b0) == 0x11000508  # next segment
    assert callee(android, 0xa5ae50) == callee(android, 0xa5af34) == 0x827190
    assert word(android, 0xa5af54) == 0x1e214020  # mirrored fallback
    assert callee(android, 0xa5b054) == 0x849fd0  # CriMovieLayer::start
    assert b'resource/image_native/mini/movie/\0' in android
    assert b'resource/image_native/mini/movie/\0' not in cn
    print('QbFrameEvent, CN 35 / Android 41. Absent on CN:', ', '.join(extra), flush=True)
    return set(extra)


def exported_events(archive, extra):
    # Two Android exports are also listed in the iOS update manifest. Check
    # the animation and frame for each event rather than treating "fi" as
    # time relative to the entire battle.
    base = Path(__file__).resolve().parents[1] / 'original/cn-offline/Resources43'
    manifest = json.loads((base/'index.json').read_bytes())['files']
    found = []
    for stem in ('mini_620800_l', 'mini_620800_m_l'):
        path = f'resource/image_native/mini/anime_v2/{stem}.ExportJson'
        raw = archive.read('assets/magia/offline/recovered-resources/files/madomagi/' + path)
        assert sha256(raw).hexdigest() == manifest[path]['sha']
        for animation in json.loads(raw)['animation_data']:
            for move in animation['mov_data']:
                for bone in move['mov_bone_data']:
                    for frame in bone['frame_data']:
                        for token in frame.get('evt', '').split(','):
                            if token.partition('_')[0] in extra:
                                found.append((move['name'], frame['fi'], token))
    assert found == [('app', 1, 'changeBg_1'), ('app', 270, 'changeBg_0'),
                     ('action_in', 1, 'changeBg_1'), ('action_in', 1, 'hidePlayer'),
                     ('action_in', 150, 'changeBg_2'), ('action_out', 1, 'showPlayer'),
                     ('action_out', 1, 'changeBg_0')]
    print('620800: 7 background and visibility events in matching APK / CN manifest exports', flush=True)


def inventory(path):
    char, other, mini = defaultdict(set), set(), {}
    with gzip.open(path, 'rt', encoding='utf8') as f:
        for row in f:
            if not row.startswith('actual\tsupport\t'):
                continue
            _, _, name, _, size, *_ = row.split('\t')
            if '/movie/' not in name or not name.endswith('.usm'):
                continue
            assert int(size) > 32
            m = re.fullmatch(r'resource/movie/char/movie_(\d{4})(?:_(\d+))?\.usm', name)
            if m:
                char[m[1]].add(int(m[2] or 0))
            elif name.startswith('resource/movie/other/'):
                other.add(name.split('/')[-1])
            else:
                m = re.fullmatch(r'resource/image_native/mini/movie/movie_(\d{6}_[dm])_([lr])(_1)?\.usm', name)
                assert m, name
                mini[(m[1], m[2], bool(m[3]))] = int(size)
    assert len(char) == 230 and sum(map(len, char.values())) == 484
    assert all(parts == set(range(len(parts))) for parts in char.values())
    assert len(other) == 32 and {'op_movie3.usm', 'op_movie2.usm', '103305_epilogue.usm'} <= other
    assert len(mini) == 44 and sum(mini.values()) == 150064448
    for form, side, second in mini:
        assert (form, side, False) in mini
        assert (form, 'r', second) in mini
    print('230 transformations, 484 contiguous files, 32 other movies. Battle-only mini USMs:',
          len(mini), 'including', sum(k[2] for k in mini), 'second segments', flush=True)
    return dict(char=sorted(char), forms=sorted({key[0] for key in mini}))


CATALOG = r"""
const fs=require('node:fs'),assert=require('node:assert/strict')
const {char,forms}=JSON.parse(fs.readFileSync(0,'utf8'))
const root=process.argv[1],src=fs.readFileSync(root+'/engine.js','utf8')
const start=src.indexOf('const decode=function readCompactCatalog'),end=src.indexOf('function require(key)',start)
assert(start>=0&&end>start)
const decode=Function(src.slice(start,end)+';return decode')()
const b=fs.readFileSync(root+'/master.bin')
const {battle}=decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
const actors=new Set(),cards=new Set(),missing=new Set(forms),byActor=new Map()
for(const {cardDefinition:c} of Object.values(battle.players)){
  actors.add(String(c.charaNo))
  const d=battle.ownedDoppels.byCardId[c.cardId]
  for(const [mode,id] of [['m',c.magiaCharaNo],['d',d?.miniDoppelId]]){
    const key=id+'_'+mode
    if(!forms.includes(key))continue
    missing.delete(key)
    cards.add(c.cardId)
    if(!byActor.has(c.charaNo))byActor.set(c.charaNo,new Set())
    byActor.get(c.charaNo).add(mode)
  }
}
assert.deepEqual([...actors].sort(),char)
assert.deepEqual([...missing],[])
assert.equal(byActor.size,20)
assert.equal(cards.size,27)
console.log('CN lacks the Android battle movie event. Potentially affected IDs (m=Magia, d=Doppel):',
  [...byActor].map(([id,modes])=>id+'-'+[...modes].sort().join('')).sort().join(' '))
"""


if __name__ == '__main__':
    game, apk, stage, audit = sys.argv[1:]
    with ZipFile(apk) as z:
        extra = native(Path(game).read_bytes(), z.read('lib/arm64-v8a/libmadomagi_native.so'))
        exported_events(z, extra)
    subprocess.run(['node', '-e', CATALOG, stage], input=json.dumps(inventory(audit)), text=True, check=True)
