# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_fonts7111.py /path/to/extracted.app/fonts [cn_scenario_update.zip]"""
from collections import Counter
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch
from zipfile import ZipFile

from cn_fonts7111 import _NATIVE, _hash, stage_fonts7111
from cn_text57 import FACE, coverage, font_gaps


def all_lines(scenario):
    counts = Counter()
    files = 0
    with ZipFile(scenario) as z:
        for info in z.infolist():
            if not info.filename.endswith('.json'):
                continue
            data = json.loads(z.read(info))
            if not isinstance(data, dict) or 'story' not in data:
                continue
            files += 1
            story = data['story']
            for section in (story.values() if isinstance(story, dict) else [story]):
                if not isinstance(section, list):
                    continue
                for cue in section:
                    if not isinstance(cue, dict):
                        continue
                    for key, value in cue.items():
                        if isinstance(value, str) and key.startswith(('text', 'name', 'narration', 'Fnarration', 'progress')):
                            counts.update(value)
    assert counts['♪'] >= 1512
    print('Scenario files:', files, 'musical notes:', counts['♪'])
    return {ord(c) for c in counts if ord(c) >= 32}


def check_render(original, repaired):
    # Optional FreeType check, independent from the cmap parser.
    try:
        from PIL.ImageFont import truetype
    except ImportError:
        return
    before, after = (truetype(str(path), 36) for path in (original, repaired))
    mask = lambda face, text: bytes(face.getmask(text))
    assert mask(before, '♪') == mask(before, '�')
    assert mask(after, '♪') != mask(after, '�')
    assert mask(before, '丽～～') == mask(after, '丽～～')


def check(original, scenario):
    required = all_lines(scenario) if scenario else set(map(ord, '～～♪～～♪♥⇔≪・≫⇒★ⅠⅣ'))
    donor = Path(__file__).resolve().parents[1]/'qa/Payload/Magia.app/www/magica/fonts'/FACE
    with TemporaryDirectory() as tmp:
        app = Path(tmp)/'Game.app'
        web = app/'offline-web/www/magica'
        (web/'fonts').mkdir(parents=True)
        (web/'talk').mkdir()
        (web/'talk/lines.js').write_text('～～♪～～♪')
        (app/'fonts').mkdir()
        shutil.copyfile(donor, web/'fonts'/FACE)
        for name, digest in _NATIVE.items():
            assert _hash(original/name) == digest
            shutil.copyfile(original/name, app/'fonts'/name)
        # Independently imported / customized files cannot be overwritten.
        other = app/'fonts/mbm_20160902.ttf'
        other.write_bytes(b'custom')
        stage_fonts7111(web)
        assert font_gaps(web) == ('', {})
        assert other.read_bytes() == b'custom'
        for name, digest in _NATIVE.items():
            after = coverage(app/'fonts'/name)
            before = coverage(original/name)
            assert _hash(original/name) == digest and before < after
            assert required <= after, sorted(map(chr, required - after))
            assert not (coverage(donor) - after - {1, 10, 13})
            assert 0x266a not in before and 0x266a in after
            check_render(original/name, app/'fonts'/name)
            print(name, 'additional glyphs:', len(after - before), 'gaps:', len(required-after))
        with patch('cn_fonts7111._merge', side_effect=AssertionError('cache not used')):
            stage_fonts7111(web)
            (app/'fonts'/FACE).write_bytes(b'custom')
            shutil.copyfile(original/'TTDaYuanGB3.ttf', app/'fonts/TTDaYuanGB3.ttf')
            stage_fonts7111(web)
            assert (app/'fonts'/FACE).read_bytes() == b'custom'
            assert 0x266a in coverage(app/'fonts/TTDaYuanGB3.ttf')


if __name__ == '__main__':
    check(Path(sys.argv[1]), sys.argv[2] if len(sys.argv) > 2 else None)
