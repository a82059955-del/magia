# SPDX-License-Identifier: GPL-3.0-only
"""Check CN92's standalone gallery separately from the injected game gallery.

python3 tools/test_cn_gallery_sources7115.py CN92.ipa cn_scenario_update.zip WEB [ANDROID_1_8_9.apk]
WEB is the staged offline-web/www/magica directory.
"""
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import plistlib
import re
import sys
from zipfile import ZipFile

from audit_cn_captions7114 import audit, table
from cn_caption_data7114 import EXTRA, episode_pairs


def standalone(ipa):
    # An early development archive may also include offline-web. Count
    # only the files in the CN92 resource manifest. Check their contents.
    with ZipFile(ipa) as z:
        prefix, = [n.removesuffix('Info.plist') for n in z.namelist()
                   if re.fullmatch(r'Payload/[^/]+\.app/Info.plist', n)]
        info = plistlib.loads(z.read(prefix + 'Info.plist'))
        assert (info['CFBundleShortVersionString'], info['CFBundleVersion']) == ('2.2.1', '92')
        manifest = plistlib.loads(z.read(prefix + '_CodeSignature/CodeResources'))['files2']
        gallery = 'resource/standalone_collection/'
        voices = 'resource/sound_native/voice/'
        for base in (gallery, voices):
            retained = {n for n in manifest if n.startswith(base)}
            assert retained and retained == {n[len(prefix):] for n in z.namelist()
                                             if n.startswith(prefix + base) and not n.endswith('/')}
            for name in retained:
                assert sha256(z.read(prefix + name)).digest() == manifest[name]['hash2'], name
            print('Matching CN92 manifest entries', base, len(retained))
        def read(path):
            return z.read(prefix + gallery + path).decode('utf8')
        html = read('index.html')
        main = read('magica/js/sa/main.js')
        assert 'data-main="main.js"' in html
        # There are CSS rules for voice buttons but no corresponding markup.
        tabs = re.findall(r'<li name="(\w+)" data-type="\1"', html)
        assert tabs == ['status', 'skill', 'illust']
        assert re.findall(r'#detailTab li\[name=(\w+)\]', main) == tabs
        assert 'cmd.playCharaMovie(charaId)' in main
        assert 'cmd.startVoice(' not in main and 'cmd.startL2d(' not in main
        assert '.selCharacterVoice' in main and 'selChara.voiceActor' in main
        for file, count in [('chara', 91), ('card', 298)]:
            source = read('magica/js/sa/' + file + '.js')
            obj, _ = json.JSONDecoder().raw_decode(source, source.index('{', source.index('return')))
            assert len(obj['data']) == count and 'vo_char_' not in source
        print('CN92 standalone gallery: 91 characters, 298 cards,', tabs, 'and character movie')


def episodes(scenario_zip, web):
    source = (web / 'talk/lines.js').read_text('utf8')
    extras = table(source, EXTRA)
    lines = table(source, 'window.mgLines=')
    script = 'madomagi/resource/scenario/json/adv/scenario_3/'
    with ZipFile(scenario_zip) as z:
        def group(scene):
            return json.loads(z.read(script + scene + '.json'))['story']['group_1']
        pairs = episode_pairs()
        seen = defaultdict(set)
        for target, (cue, scene, name, actor, *_) in pairs.items():
            assert scene.startswith('3' + target[8:12] + str(int(target[16:]) - 2) + '-')
            for row in group(scene):
                speakers = [c for c in row.get('chara', []) if c.get('voice')]
                if len(speakers) != 1 or speakers[0]['voice'] != cue:
                    continue
                if actor is not None:
                    assert speakers[0]['id'] == actor
                for side in ('Left', 'Center', 'Right'):
                    if row.get('name' + side) == name and row.get('text' + side):
                        seen[target].add(row['text' + side])
            assert seen[target] == {extras[target]} == {extras[cue]}, (target, cue)
            assert target not in lines, 'episode caption leaked into home pool'
        before, voice, after = group('322023-6')[117:120]
        assert before['nameNarration'] == '焰' and before['autoTurnLast'] == 0.1
        assert before['chara'][0]['id'] == voice['chara'][0]['id'] == 220201
        assert voice['chara'][0]['voice'] == 'vo_char_2202_00_05' and after['textClear'] == 1
        assert before['narration'] == extras[voice['chara'][0]['voice']] == '呵呵'
        print('Gallery captions verified against story frames', len(seen), 'plus 322023-6')


def android_refs(apk, web):
    # The editor lists cue IDs even for lines without a caption. Check all
    # exact matches, including alternate speaker records. Never import text
    # from the editor or interpret its frame references as a transcript.
    missing = audit(web, gallery='full')
    with ZipFile(apk) as z:
        refs = json.loads(z.read('assets/magia/story-studio/story-editor/voice-refs.json'))
    found = set()
    for chunks in refs['rows'].values():
        for chunk in chunks:
            for row in chunk.splitlines():
                fields = row.split('\t')
                if fields[0] not in missing:
                    continue
                assert len(fields) == 5 and not fields[2].strip() and not fields[4].strip(), fields[0]
                found.add(fields[0])
    assert found == missing, sorted(missing - found)[:10]
    print('Android editor references without caption fields', len(found))


if __name__ == '__main__':
    standalone(Path(sys.argv[1]))
    episodes(Path(sys.argv[2]), Path(sys.argv[3]))
    if len(sys.argv) == 5:
        android_refs(Path(sys.argv[4]), Path(sys.argv[3]))
