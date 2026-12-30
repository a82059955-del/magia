"""python3 tools/test_cn_v482.py MagiaWeb46.zip MagiaWeb48.zip"""
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import sys

from cn_web_v22 import native_engine482, native_entry482, strip_browser_quests482
from cn_web_v26 import quest46


def check(archive):
    with TemporaryDirectory() as tmp, ZipFile(archive) as z:
        base=Path(tmp)/'www/magica'
        prefix='www/magica/'
        for name in z.namelist():
            if name.startswith(prefix) and name.endswith(('.js','.html','.css')):
                z.extract(name,tmp)
        entry=base/'entry.js'
        engine=base/'engine.js'
        entry.write_text(native_entry482(entry.read_text(encoding='utf8')),encoding='utf8')
        before=engine.read_text(encoding='utf8')
        after=native_engine482(before)
        assert 'async function setupGame(P,S,catalog){' in after
        assert 'const session=await setupGame(P,S,catalog)' in after
        for marker in ('function settlementDispatch(', 'settlement.apply(', 'function requireReservation('):
            assert after.count(marker)==before.count(marker)>0
        engine.write_text(after,encoding='utf8')
        strip_browser_quests482(base)
        quest46(base)
        for path in base.rglob('*'):
            if not path.is_file():continue
            data=path.read_bytes()
            assert path.stem!='QuestStub',path
            for marker in (b'QuestStub',b'mgQuestRuntime',b'mgQuestRunner',b'resolveNativeBattle',
                           b'mgBattleUI',b'createBattleUI',b'createQuestRuntime',b'window.mgCombat'):
                assert marker not in data,(path,marker)
            if path.suffix=='.js' and data!=z.read(path.relative_to(tmp).as_posix()):
                run(['node','--check',path],check=True)
        run(['node',Path(__file__).with_name('test_cn_v481.cjs'),base],check=True)
        run(['node',Path(__file__).with_name('test_cn_v491.cjs'),base],check=True)
        print(archive,'passed, removed',len(before.encode())-len(after.encode()),'engine bytes')


if __name__=='__main__':
    if len(sys.argv)<2:raise SystemExit(__doc__)
    for name in sys.argv[1:]:check(name)
