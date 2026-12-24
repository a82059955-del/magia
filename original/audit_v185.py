"""Read-only coverage inventory of the private Android inputs and Build 44 or 46 IPA."""
import argparse
from collections import Counter
import hashlib
import io
import json
from pathlib import Path
import re
import plistlib
from zipfile import ZipFile

from check_v185 import PACKS
from verify_quest_runtime import ANDROID, IOS, WEB, verify


def inventory(ipa, source, directory):
    verify(ipa, IOS)
    verify(source, ANDROID)
    def pack(number):
        _, name, size, digest = PACKS[number-1]
        file = directory / name
        if file.stat().st_size != size:
            raise ValueError(name)
        verify(file, digest)
        if number in (16, 18):
            with ZipFile(file) as container:
                inner, = [p for p in container.namelist() if p.endswith('.zip')]
                return ZipFile(io.BytesIO(container.read(inner)))
        return ZipFile(file)

    with ZipFile(ipa) as app, ZipFile(source) as android:
        engine = app.read(WEB+'engine.js').decode().replace('\r\n','\n')
        modules = {}
        for name in sorted(android.namelist()):
            match = re.fullmatch(r'offline/src/([^/]+)\.js', name)
            if not match:
                continue
            key = match[1]
            marker = f'factories["./{key}"]=function(module,exports,require){{'
            body = android.read(name).decode().replace('\r\n','\n').strip()
            modules[key] = ('not_in_factory' if marker not in engine else
                            'source_present' if body in engine.split(marker,1)[1].split('factories["./',1)[0]
                            else 'modified')
        # Simple path comparison only. Runtime overrides, deletions and generated
        # files can change which revision the Android client actually selects.
        frontend = {}
        for number in (2, 16, 17, 18):
            with pack(number) as z:
                for name in z.namelist():
                    path = name.split('/frontend/')[-1].removeprefix('magica/')
                    if path.startswith(('js/', 'template/', 'css/')) and path.endswith(('.js','.html','.css')):
                        frontend[path] = hashlib.sha256(z.read(name)).digest()
        paths = {p: ('missing' if WEB+p not in app.NameToInfo else
                     'identical' if hashlib.sha256(app.read(WEB+p)).digest() == digest else 'different')
                 for p, digest in sorted(frontend.items())}
        index = json.loads(app.read(WEB+'adv/index.json'))
        omitted = {}
        with pack(1) as scenarios:
            adv = {Path(p).stem:p for p in scenarios.namelist() if '/adv/' in p and p.endswith('.json')}
            for key in sorted(adv.keys()-index.keys()):
                story = json.loads(scenarios.read(adv[key]))['story']
                steps = story.get('group_1',[]) if isinstance(story,dict) else []
                omitted[key] = dict(kind=type(story).__name__, steps=len(steps),
                                    fields=sorted({f for item in steps for f in item}))
        return dict(build=plistlib.loads(app.read("Payload/Magia.app/Info.plist"))["CFBundleVersion"],
                    module_counts=Counter(modules.values()), path_counts=Counter(paths.values()),
                    android_adv=len(adv), ios_index=len(index), omitted_count=len(omitted),
                    omitted_nonempty=sum(v['steps']>0 for v in omitted.values()),
                    modules=modules, frontend_differences={k:v for k,v in paths.items() if v!='identical'},
                    omitted=omitted)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('ipa','source','directory'):
        parser.add_argument(key,type=Path)
    args = parser.parse_args()
    print(json.dumps(inventory(**vars(args)),indent=2,ensure_ascii=False))
