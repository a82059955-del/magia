# SPDX-License-Identifier: GPL-3.0-only
"""Index captions by the complete recording ID, without changing any audio requests.

The CN client has three separate sources. General scripts bind textHome directly
to a cue. charaMessageList indexes the default voice bank only. In compact ADV,
only a named actor and a single recording in the *same* row can identify a line.
"""
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
import gzip
import json
import re


ROOT = Path(__file__).resolve().parents[1]
PHYSICAL = ROOT / 'original/cn-offline/VoiceKeys43.json.gz'
REVIEWED = Path(__file__).with_name('cn_caption_lines7114.json')
EXTRA = 'window.mgCaptionOnly7114='
NATIVE = 'window.mgNativeGroups7114='


def usable(text):
    return isinstance(text, str) and text.strip(' \t\r\n＠@　') not in ('', '未定', '（空）')


def recorded():
    return set(json.loads(gzip.decompress(PHYSICAL.read_bytes())))


def verified():
    """Use exactly the roster that the character command handler recognizes."""
    script = (PHYSICAL.parent / 'MagiaCharacter38.js').read_text('utf8')
    banks = json.JSONDecoder().raw_decode(script.split('const slots=', 1)[1])[0]
    result = set()
    for bank, ranges in banks.items():
        for span in ranges.split(','):
            bounds = span.split('-')
            result.update(f'vo_char_{bank}_{n:02}' for n in range(int(bounds[0]), int(bounds[-1]) + 1))
    return result


def identical_recordings():
    # Complete 24..41 sets verified byte by byte against cn_voice_01.zip.
    # Deliberately directional. Don't group outfits by name, model, or duration.
    for owner, src, dst in [('1008', '00', '51'), ('1039', '02', '03'), ('3901', '00', '01')]:
        for n in range(24, 42):
            yield f'vo_char_{owner}_{src}_{n}', f'vo_char_{owner}_{dst}_{n}'


def verify_recordings(read):
    """Check the offline evidence when refreshing the mapping, never at app startup."""
    digest = sha256()
    for source, target in identical_recordings():
        raw = read(source)
        if len(raw) < 512 or read(target) != raw:
            raise ValueError('Different recordings: ' + source + ' / ' + target)
        digest.update(f'{source} {target} {sha256(raw).hexdigest()}\n'.encode())
    if digest.hexdigest() != '2048df86821f1eebc80209f7fc12a5960d441a2ce2f487fe651f158677b3400d':
        raise ValueError('Unexpected CN voice data')


def message_rows(path):
    # iOS and the Android 1.8.9 localized table agree. A missing file can
    # occur in the stripped general-script test fixture.
    if path.is_file():
        for row in json.loads(path.read_bytes()):
            owner, slot = row.get('charaNo'), row.get('messageId')
            if (type(owner) is int and 1000 <= owner <= 9999 and type(slot) is int
                    and (47 <= slot <= 75 or 80 <= slot <= 96)):
                yield f'vo_char_{owner}_00_{slot}', row.get('message')


def adventure_rows(folder):
    for path in sorted(folder.glob('[0-9]*.json')):
        raw = path.read_bytes()
        if b'vo_char_' not in raw:
            continue
        for story in json.loads(raw).values():
            for group in story.values():
                for row in group:
                    if not isinstance(row, list) or len(row) < 6:
                        continue
                    name, text, _, actor, _, voices = row[:6]
                    if (not name or type(actor) is not int or not isinstance(voices, list)
                            or len(voices) != 1 or not isinstance(voices[0], str)):
                        continue
                    match = re.fullmatch(r'vo_char_(\d{4})_00_[89]\d', voices[0])
                    if match and actor // 100 == int(match[1]):
                        yield voices[0], text


def add_home(root, lines, added, physical, reviewed):
    roster = verified()
    replacements = {dst: lines[src][0] for src, dst in identical_recordings()
                    if src in physical and src in lines and usable(lines[src][0])}
    recordings = {}
    for target, text in {**replacements, **reviewed}.items():
        if target not in physical or target not in roster or not usable(text):
            raise ValueError('Unknown or empty reviewed voice: ' + target)
        current = lines.get(target)
        if current and usable(current[0]):
            continue
        # Preserve only this target's face/motion. A different outfit can
        # use exactly the same HCA and an entirely different animation.
        model = target[8:12] + target[13:15]
        if model not in recordings:
            path = root / 'talk/general42' / (model + '.json')
            story = json.loads(path.read_bytes())['story'] if path.is_file() else {}
            recordings[model] = {actor.get('voice'): actor for group in story.values()
                                 for frame in group for actor in frame.get('chara', [])
                                 if str(actor.get('id')) == model}
        actor = recordings[model].get(target, {})
        if current:
            current[0] = text
        else:
            lines[target] = [text, actor.get('face') or '', actor.get('motion')]
        added.append(target)


def supplemental(root, lines, added):
    physical = recorded()
    add_home(root, lines, added, physical, json.loads(REVIEWED.read_bytes()))
    # Keep battle and story recordings out of mgLines. The home screen
    # enumerates that dictionary as its pool for random interactions.
    candidates = defaultdict(set)
    for rows in (message_rows(root / 'js/libs/charaMessageList.json'),
                 adventure_rows(root / 'adv')):
        for key, text in rows:
            if key in physical and key not in lines and usable(text):
                candidates[key].add(text.replace('\r\n', '\n').replace('\n', '@'))
    return {key: next(iter(texts)) for key, texts in sorted(candidates.items()) if len(texts) == 1}


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'))


def normalized(text):
    """Only normalize line-break notation. Retain punctuation and inner spacing."""
    if not usable(text):
        return ''
    return text.replace('\r\n', '\n').replace('\r', '\n').replace('@', '\n').replace('＠', '\n').strip()


def group_modes(model, story, lines):
    """Preserve all model-specific groups including those reusing a base recording."""
    modes = {}
    for group, rows in story.items():
        if not group.startswith('group_'):
            continue
        captions = defaultdict(set)
        for row in rows:
            for actor in row.get('chara', []):
                cue = actor.get('voice')
                if not isinstance(cue, str) or not re.fullmatch(r'vo_char_\d{4}_\d{2}_\d{2,3}', cue):
                    continue
                if cue[8:12] != model[:4] or str(actor.get('id'))[:4] != model[:4]:
                    continue
                text = normalized(actor.get('textHome'))
                # Duo groups can repeat the voice on a silent second actor.
                captions[cue].add(text)
        for cue, texts in captions.items():
            stored = lines.get(cue)
            text = normalized(stored[0]) if stored else ''
            mode = 2 if text and texts - {''} == {text} else 1
            # Selecting another group with the same key must not hide a
            # missing caption or silently prefer one of two translations.
            modes[cue] = min(mode, modes.get(cue, 2))
    return modes


def native_groups(talk, source):
    lines = json.JSONDecoder().raw_decode(source.split('window.mgLines=', 1)[1])[0]
    models = json.JSONDecoder().raw_decode(source.split('window.mgGeneral42=', 1)[1])[0]
    result = {}
    for model in models:
        if not re.fullmatch(r'\d{6}', model):
            raise ValueError('Unexpected general model ID')
        story = json.loads((talk / 'general42' / (model + '.json')).read_bytes())['story']
        result[model] = group_modes(model, story, lines)
    return result


def stage_native_groups(talk):
    # V43 rebinds some missing recordings after staging general scripts.
    # Read the *final* files so the native, UI and audio keys agree.
    if not (talk / 'general42').is_dir():
        return
    path = talk / 'lines.js'
    groups = native_groups(talk, path.read_text(encoding='utf8'))
    with path.open('a', encoding='utf8') as stream:
        stream.write('\n;' + NATIVE + encode(groups) + ';\n')
