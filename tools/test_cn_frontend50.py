"""Regression tests for the CN offline event pages. Run with Node and Python 3."""
from pathlib import Path
from hashlib import sha256
import json
import sys
import shutil
from subprocess import run
from tempfile import TemporaryDirectory
from cn_frontend50 import CAROUSEL, HERE, MARKER, changes, stage_frontend50
from cn_web_v22 import strip_browser_quests482

QA = HERE.parent/'qa/Payload/Magia.app/www/magica'


def main():
    with TemporaryDirectory() as tmp:
        root=Path(tmp)
        for name in list(changes()) + [
            'event/accomplish/EventAccomplishEnemyDetail',
            'event/accomplish/EventAccomplishTop','event/singleraid/EventSingleRaidTop']:
            relative='js/'+name+'.js'
            (root/relative).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(QA/relative,root/relative)
        template='template/event/singleraid/EventSingleRaidSelect.html'
        (root/template).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(QA/template,root/template)
        strip_browser_quests482(root)

        event=root/'js/event/accomplish/EventAccomplishTop.js'
        old=event.read_bytes()
        event.write_bytes(old+b'// drift')
        try:
            stage_frontend50(root)
        except ValueError as error:
            assert 'historical source' in str(error)
        else:
            raise AssertionError('changed event silently accepted')
        assert MARKER not in (root/'js/util/CardUtil.js').read_text()
        event.write_bytes(old)
        assert stage_frontend50(root)==13
        assert stage_frontend50(root)==0
        assert len(CAROUSEL)==4
        for relative,expected in CAROUSEL.items():
            assert sha256((root/relative).read_bytes()).hexdigest()==expected
        assert 'offlineHowaTicket' in event.read_text()
        assert 'firstBattlePlayable' in (root/'js/event/singleraid/EventSingleRaidTop.js').read_text()
        assert 'CN_1117_BADGE_SLOT' not in (root/'js/view/user/GlobalMenuView.js').read_text()
        for path in root.rglob('*.js'):
            run(['node','--check',path],check=True)
        run(['node',HERE/'test_cn_frontend50.cjs',root],check=True)


def full_web(source):
    # Optional integration fixture: pass the pre-staging www/magica directory.
    from cn_frontend50 import raid_supplements
    additions=raid_supplements(source)
    destination=source/'js/quest/puellaHistoria/lastBattle'
    assert len(additions)==4
    assert len(json.loads(additions[destination/'json/stamp/list.json'])['stampList'])==202
    code=additions[destination/'parts/GroupRaid/MainBossPopup.js']
    assert 'pageType:"groupRaid"' in code and 'EventWalpurgis' not in code
    run(['node','--check'],input=code,text=True,check=True)


if __name__=='__main__':
    main()
    for name in sys.argv[1:]:
        full_web(Path(name))
