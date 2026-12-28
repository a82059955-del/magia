"""Finalize the native story migration on the staging copy and check the IPA."""
from pathlib import Path
import re

ENTRY = 'entry.js'
COMMON = 'js/_common/backboneCommon.js'
TOP = 'js/quest/puellaHistoria/Top.js'
INDEX = 'index.html'
MARKER = 'MG31_NATIVE_STORY'
CHECKS = {
    ENTRY: ('showStory(', 'mgReading', 'magiaStory', 'mgPersonal97'),
    COMMON: ('__mgIntroResult18',),
    TOP: ('__mgIntroResult18',),
    INDEX: ('intro.js',),
}
# Only remove empty script elements loading the old local reader's prologue.
INTRO = re.compile(
    r"""<script\b(?=[^>]*\ssrc\s*=\s*["']?(?:(?:\./)?(?:magica/)?|/magica/|/)intro\.js"""
    r"""(?:[?#][^\s"'<>]*)?["']?(?=[\s>]))[^>]*>\s*</script\s*>""", re.I)
# A detached HTML reader can no longer block the home or recovery page.
PANEL = re.compile(
    r"""(?<![\w.])document\.(?:getElementById\(\s*['"]magiaStory['"]|querySelector\(\s*['"]#magiaStory['"])\s*\)(?!\s*[.\[])""")
OLD_CALLBACK = ('function(event,result){if(e==="103401-1_iTr7I"&&'
                '(!result||result!==window.__mgIntroResult18))return;l("#commandDiv").off();')
SUCCESS = ('try{localStorage.setItem("watchPuellaHistoriaPrologue","true");}'
           'catch{}try{window.rememberIntro?.()}catch{}location.hash="#/MyPage";')
OLD_SUCCESS = 'if(!window.__mgIntroResult18)return;' + SUCCESS + 'window.__mgStory18?.("home","103401-1_iTr7I");'


def finish_story(base):
    # Undo only the known V18 guards. Preserve unrelated native callback handlers.
    for name, transform in (
        (INDEX, lambda s: INTRO.sub('', s)),
        (ENTRY, lambda s: PANEL.sub('null', s)),
        (COMMON, lambda s: s.replace(OLD_CALLBACK, 'function(){l("#commandDiv").off();')),
        (TOP, lambda s: s.replace(OLD_SUCCESS, SUCCESS)),
    ):
        path = Path(base) / name
        source = path.read_text(encoding='utf8')
        result = transform(source)
        if source != result:
            path.write_text(result, encoding='utf8')


def verify_story(z, prefix):
    errors = []
    names = set(z.namelist())
    for name in ('adv/index.json', 'intro.js'):
        if prefix + name in names:
            errors.append(name + ': legacy file present')
    for name, tokens in CHECKS.items():
        if prefix + name not in names:
            errors.append(name + ': missing')
            continue
        source = z.read(prefix + name).decode('utf8')
        for token in tokens + ((MARKER,) if name == ENTRY else ()):
            expected = int(token == MARKER)
            count = source.count(token)
            if count == expected:
                continue
            pos = source.find(token)
            where = ''
            if pos >= 0:
                line = source.count('\n', 0, pos) + 1
                column = pos - source.rfind('\n', 0, pos)
                where = f':{line}:{column}'
            errors.append(f'{name}{where} {token} count={count} expected={expected}')
    if errors:
        raise ValueError('V31 native story validation failed:\n  ' + '\n  '.join(errors))
