"""Stage the general scenarios from Android JS102, without touching installed user data."""
from pathlib import Path
from zipfile import ZipFile
import json
import re

from cn_general50 import ARCHIVE, read_overlay
from cn_caption_data7114 import EXTRA, encode, supplemental


def stage_general42(root):
    root = Path(root)
    target = root/'talk/general42'
    target.mkdir(parents=True, exist_ok=True)
    models, candidates = [], {}
    changed = set()
    overlay = read_overlay()
    with ZipFile(ARCHIVE) as source:
        for name in sorted(set(source.namelist()) | overlay.keys()):
            if not re.fullmatch('[0-9]{6}[.]json', name):
                raise ValueError(name)
            model = name[:6]
            before = source.read(name) if name in source.NameToInfo else None
            raw = overlay.get(name, before)
            old_groups = json.loads(before)['story'] if before and name in overlay else {}
            story = json.loads(raw)['story']
            models.append(model)
            (target/name).write_bytes(raw)
            for group_id, group in story.items():
                revised = name in overlay and group != old_groups.get(group_id)
                for row in group:
                    for actor in row.get('chara', []):
                        key = actor.get('voice', '')
                        text = actor.get('textHome', '')
                        if not isinstance(text, str) or text.strip() in ('', '未定', '（空）'):
                            continue
                        match = re.fullmatch(r'vo_char_([0-9]{4})_([0-9]{2})_([0-9]{2,3})', key)
                        if not match or match[1] != model[:4]:
                            continue
                        # Reused base cues can appear in many costumes. Prefer the
                        # original bank, then a matching speaker, never the last file.
                        priority = (match[1]+match[2] == model, str(actor.get('id')) == model)
                        if revised and priority[0]:
                            changed.add(key)
                        value = [text, actor.get('face') or '', actor.get('motion')]
                        if key not in candidates or priority > candidates[key][0]:
                            candidates[key] = (priority, value)
    path = root/'talk/lines.js'
    source = path.read_text(encoding='utf8')
    marker = 'window.mgLines='
    start = source.index(marker)+len(marker)
    while source[start].isspace():
        start += 1
    lines, end = json.JSONDecoder().raw_decode(source, start)
    added = []
    for key, (_, value) in candidates.items():
        old = lines.get(key)
        # Only replace a non-empty caption when JS102 changed its primary
        # group. Shared recordings copied into a costume are not new sources.
        if key in changed or not old or not old[0] or old[0].strip() in ('', '未定', '（空）'):
            lines[key] = value
            added.append(key)
    extra = supplemental(root, lines, added)
    path.write_text(source[:start]+encode(lines)+
                    source[end:]+'\n;window.mgGeneral42='+json.dumps(models)+';\n'+
                    'window.mgGeneral50=new Set('+json.dumps([name[:6] for name in overlay])+');\n'+
                    'window.mgAdded42=new Set('+json.dumps(added)+');\n'+
                    EXTRA+encode(extra)+';\n', encoding='utf8')
    return len(models), len(candidates)
