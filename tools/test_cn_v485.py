"""python3 tools/test_cn_v485.py MagiaWeb46.zip MagiaWeb48.zip"""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys
from cn_web_v26 import quest46,exchange40,optimize39
from cn_web_v22 import native_engine482,strip_browser_quests482,DRAW22,between


def check(path):
    with TemporaryDirectory() as root, ZipFile(path) as z:
        for name in z.namelist():
            if name.startswith('www/magica/') and name.endswith(('.js','/master.bin')):
                z.extract(name,root)
        base=Path(root)/'www/magica'
        engine=base/'engine.js'
        engine.write_text(native_engine482(engine.read_text(encoding='utf8')),encoding='utf8')
        strip_browser_quests482(base)
        animation=base/'js/gacha/GachaAnimation.js'
        animation.write_text(between(animation.read_text(encoding='utf8'),'$("#commandDiv").on("nativeCallback"',
                                     '},500);window.isBrowser',DRAW22),encoding='utf8')
        quest46(base)
        optimize39(base)
        exchange40(base)
        for p in base.rglob('*.js'):
            if p.read_bytes()!=z.read(p.relative_to(root).as_posix()):
                run(['node','--check',p],check=True)
        run(['node',Path(__file__).with_suffix('.cjs'),base],check=True)
        print(path,'passed')


if __name__=='__main__':
    if len(sys.argv)<2:raise SystemExit(__doc__)
    for path in sys.argv[1:]:check(path)
