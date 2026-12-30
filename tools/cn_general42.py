"""Stage the general scenarios from Android JS101, without touching installed user data."""
from pathlib import Path
from zipfile import ZipFile
import json
import re

ARCHIVE = Path(__file__).resolve().parents[1]/'original/cn-offline/General42.zip'


def stage_general42(root):
    root = Path(root)
    target = root/'talk/general42'
    target.mkdir(parents=True, exist_ok=True)
    models, candidates = [], {}
    with ZipFile(ARCHIVE) as source:
        for name in sorted(source.namelist()):
            if not re.fullmatch('[0-9]{6}[.]json', name):
                raise ValueError(name)
            model = name[:6]
            raw = source.read(name)
            story = json.loads(raw)['story']
            models.append(model)
            (target/name).write_bytes(raw)
            for group in story.values():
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
        if not old or not old[0] or old[0].strip() in ('', '未定', '（空）'):
            lines[key] = value
            added.append(key)
    path.write_text(source[:start]+json.dumps(lines, ensure_ascii=False, separators=(',', ':'))+
                    source[end:]+'\n;window.mgGeneral42='+json.dumps(models)+';\n'+
                    'window.mgAdded42=new Set('+json.dumps(added)+');\n', encoding='utf8')
    return len(models), len(candidates)
