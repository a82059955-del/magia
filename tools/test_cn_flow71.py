# SPDX-License-Identifier: GPL-3.0-only
"""Test the staged CN web runtime with disposable profiles. Never opens device saves."""
import argparse
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import tempfile
from zipfile import ZipFile

from cn_history71 import verify_flow71

TOOLS = Path(__file__).resolve().parent
TESTS = ('boot', 'v25', 'patrol29', 'glitter71122', 'checkpoint532', 'v48', 'tutorial68', 'slots69', 'special50',
         'special70', 'history71', 'scene58', 'arena59', 'replay_ui60',
         'result_pages62', 'mirror_selector64', 'finale712', 'raids713',
         'map715', 'map_drag', 'event_return719', 'rewards715', 'dailytower715', 'navigation715', 'web_errors52',
         'story', 'openings716', 'awake716', 'accomplish716', 'dialogue717', 'story717', 'raid719',
         'gacha7110', 'gacha_calendar7111', 'raid7111', 'event_labels7111', 'mission64', 'ranking64',
         'movies7113', 'locale7113', 'actors7113', 'thumbnails7113', 'captions7114', 'group_guide7116')


def web_files(archive, dest):
    with ZipFile(archive) as ipa:
        paths = [n for n in ipa.namelist()
                 if re.fullmatch(r'Payload/[^/]+\.app/offline-web/www/magica/engine\.js', n)]
        if len(paths) != 1:
            raise ValueError('Expected exactly one packaged CN engine.js')
        prefix = paths[0][:-len('engine.js')]
        verify_flow71(ipa, prefix)
        for info in ipa.infolist():
            if info.is_dir() or not info.filename.startswith(prefix):
                continue
            key = info.filename[len(prefix):]
            if key not in ('index.html', 'entry.js', 'engine.js', 'master.bin', 'collection.js',
                           'talk/lines.js', 'talk/cues.js', 'collection/ranges.json', 'resource/image_web/_json/SecondPartLastInfo.json') and not key.startswith(
                    ('js/', 'template/', 'css/', 'home/', 'talk/general42/')) and not re.fullmatch(
                        r'resource/image_web/banner/announce/banner_[0-9]+_m[.]png', key):
                continue
            relative = PurePosixPath(key)
            if relative.is_absolute() or '..' in relative.parts or '\\' in key:
                raise ValueError('Invalid web path')
            path = dest.joinpath(*relative.parts)
            path.parent.mkdir(parents=True, exist_ok=True)
            with ipa.open(info) as source, path.open('xb') as target:
                shutil.copyfileobj(source, target)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='built IPA or staged www/magica')
    parser.add_argument('--events', action='store_true', help='Also inspect all 168 early and late event windows')
    args = parser.parse_args()
    if not shutil.which('node'):
        parser.error('Node.js is required for this optional regression suite')
    with tempfile.TemporaryDirectory() as temp:
        web = args.source.resolve()
        if not web.is_dir():
            web_files(web, Path(temp))
            web = Path(temp)
        suites = TESTS + (('events714',) if args.events else ())
        for name in suites:
            script = TOOLS / ('test_cn_' + name + ('.js' if name == 'boot' else '.cjs'))
            print('Running', script.name, flush=True)
            subprocess.run(['node', str(script), str(web)], cwd=TOOLS.parent, check=True)
    print('V71.19 web regression passed:', len(suites), 'suites. Native playback requires an iPhone.')


if __name__ == '__main__':
    main()
