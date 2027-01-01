# SPDX-License-Identifier: GPL-3.0-only
"""Exercise the bundled Android mobile API on disposable iOS slot exports.

python3 tools/test_cn_editor_model711.py WEB/editor711 progress.zip [full.zip]
For a standalone editor directory, add --web WEB to run the engine checks.
"""
import argparse
from copy import copy
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
from urllib.parse import quote
from zipfile import ZipFile

from editor_patch711 import adapt_session711


class Mobile:
    """Load exactly the staged session bridge and mobile core, with local paths."""

    def __init__(self, root, source, archive):
        self.selected = root / 'selected.zip'
        self.output = root / 'updated.zip'
        self.output.unlink(missing_ok=True)
        shutil.copyfile(archive, self.selected)
        for name in ('editor', 'selected.zip', 'updated.zip'):
            key = "'/" + name + "'"
            assert source.count(key) == 1, name
            source = source.replace(key, repr(str(root / name)))
        scope = {}
        exec(compile(source, 'static/session.py', 'exec'), scope)
        self.answer = scope['answer']
        self.session = scope['session']
        self.before = self.request('/api/status')
        assert self.before['loaded'] and not self.before['dirty'] and self.before['undoDepth'] == 0
        assert self.session.undo_limit == 1
        self.original = self.selected.read_bytes()
        self.reject('/game/commit', ValueError)

    def request(self, path, body=None):
        reply = json.loads(self.answer(json.dumps({'path': path, 'body': body})))
        assert reply['ok'], (path, reply)
        return reply

    def view(self, name):
        return self.request('/api/view/' + name)

    def raw(self, path):
        return self.request('/api/raw?path=' + quote(path))['value']

    def edit(self, *ops):
        reply = self.request('/api/edit', {'ops': ops})
        assert not reply['noop'] and reply['dirty'], ops
        return reply

    def reject(self, path, expected, body=None):
        previous = self.session.editor.profile
        depth = len(self.session.undo_stack)
        try:
            self.request(path, body)
        except Exception as exc:
            if isinstance(expected, str):
                assert getattr(exc, 'code', None) == expected, (expected, exc)
            elif not isinstance(exc, expected):
                raise
        else:
            raise AssertionError('Editor accepted an invalid transaction')
        assert self.session.editor.profile is previous and len(self.session.undo_stack) == depth
        assert not self.output.exists()

    def reject_edit(self, code, *ops):
        self.reject('/api/edit', code, {'ops': ops})

    def commit(self, target):
        from magiasave.archive import SlotArchive
        before = self.before['summary']
        assert self.request('/api/status')['undoDepth'] == 1
        self.request('/game/commit')
        # Commit proposals may be cancelled by the native confirmation.
        # Preparing one must not consume the selected bank or its next revision.
        assert self.request('/api/status')['summary'] == before
        assert self.original == self.selected.read_bytes()
        new = SlotArchive.load(str(self.output))
        assert new.template == before['template'] and new.revision == before['revision'] + 1
        assert new.head['bank'] != before['bank']
        assert new.profile == self.session.editor.profile
        assert new.preferences == before['preferences']
        assert new.native == self.session.archive.native
        prefix = 'off3_' + new.template + '_' + new.head['bank'] + '_'
        for key, value in self.session.archive.state_raw.items():
            if key != new.head_ns and not key.startswith(prefix):
                assert new.state_raw[key] == value, key
        self.output.replace(target)


def op(name, **fields):
    return dict(op=name, **fields)


def only(rows, key, value):
    row, = [r for r in rows if r[key] == value]
    return row


def resources(m):
    for view in ('charas', 'gifts', 'pieces', 'items', 'decks', 'challenges', 'chapters', 'events', 'status'):
        m.view(view)
    name = m.raw('state.user.loginName')
    m.edit(op('player.set', field='loginName', value='试改'))
    m.reject_edit('protected_path', op('money.set', kind='riche', value=77),
                  op('raw.set', path='state.gameUser.userId', value='other'))
    assert m.raw('state.gameUser.riche') == m.session.archive.profile['state']['gameUser']['riche']
    m.request('/api/undo', {})
    assert m.raw('state.user.loginName') == name and not m.request('/api/status')['dirty']
    m.edit(op('player.set', field='loginName', value='放弃'))
    m.request('/api/discard', {})
    assert m.raw('state.user.loginName') == name and not m.request('/api/status')['dirty']
    m.edit(op('player.set', field='loginName', value='星夜'),
           op('money.set', kind='MONEY', value=220), op('item.set', itemId='CURE_AP', quantity=48),
           op('gift.set', giftId=111, quantity=61), op('status.set', statusId='CP', point=8, maxPoint=10),
           op('status.set', statusId='RP', point=4, maxPoint=12),
           op('raw.set', path='state.gameUser.riche', value=73421))
    m.reject_edit('invalid_argument', op('arena.set', currentFreeRankClassType='FREE_RANK_3'))
    m.edit(op('arena.set', freeRankArenaPoint=227, rankingArenaPoint=345,
              currentRankingTotalBattleCount=4, currentRankMatchTotalBattleCount=6))
    assert m.raw('state.gameUser.freeRankArenaPoint') == m.view('arena')['freeRankArenaPoint'] == 227
    assert m.raw('state.gameUser.rankingArenaPoint') == m.view('arena')['rankingArenaPoint'] == 345
    assert m.raw('state.userQuestBattleList') == m.session.archive.profile['state']['userQuestBattleList']


def units(m):
    rows = m.view('chara-catalog?limit=500')['rows']
    assert len(rows) == 230 and only(rows, 'charaId', 1601)['addable']
    assert m.view('pieces-catalog')['total'] == 1041
    force = m.raw('state.userTotalForces.totalForces')
    m.edit(op('chara.add', charaId=1601, level=7))
    d = m.request('/api/chara?charaId=1601')
    assert d['card']['cardId'] == 16014 and d['card']['level'] == 7
    m.edit(op('card.swap', userCardId=d['userCardId'], cardId=16015))
    d = m.request('/api/chara?charaId=1601')
    uid = d['userCardId']
    nodes = d['spirit']['nodes']
    root = only(nodes, 'type', 'START')['cellId']
    cell = next(n['cellId'] for n in nodes if n['need'] == root and n['type'] in ('HP', 'ATTACK', 'DEFENSE'))
    piece = m.edit(op('piece.add', pieceId=1016, level=7, lbCount=2))['id']
    m.edit(op('card.set', id=uid, field='magiaLevel', value=5),
           op('card.set', id=uid, field='level', value=100),
           op('chara.set', userCardId=uid, field='bondsTotalPt', value=64000),
           op('doppel.set', charaId=1601, unlocked=True),
           op('attribute.open', charaId=1601, all=True),
           op('spirit.open', charaId=1601, cellIds=[root, cell]),
           op('awake.slot', userCardId=uid, value=True),
           op('deck.member', deckType=11, slot=1, userCardId=uid),
           op('deck.piece', deckType=11, member=1, slot=1, id=piece))
    d = m.request('/api/chara?charaId=1601')
    assert d['card']['cardId'] == 16015 and d['card']['level'] == 100
    assert d['doppel']['unlocked'] and d['spirit']['ownedCount'] == 2
    assert all(d['card']['customized']) and d['chara']['bondsTotalPt'] == 64000
    assert any(r['charaId'] == 1601 for r in m.raw('state.userCharaAtbEnhancementCellList'))
    assert m.raw('state.userTotalForces.totalForces') > force
    deck = m.raw('state.userDeckList[deckType=11]')
    assert deck['userCardId1'] == deck['questEpisodeUserCardId'] == uid
    assert deck['userPieceId011'] == piece
    m.reject_edit('piece_slot_locked', op('deck.piece', deckType=11, member=1, slot=3, id=piece))
    m.edit(op('costume.add', charaId=1001, live2dId='54'), op('costume.equip', charaId=1001, live2dId='54'))
    assert m.request('/api/chara?charaId=1001')['chara']['live2dId'] == '54'
    m.reject_edit('story_owner_mismatch', op('story.set', charaId=1001, sectionId=316011, cleared=True))
    m.edit(op('story.set', charaId=1601, sectionId=316011, cleared=True))
    assert m.raw('state.userSectionList[sectionId=316011].cleared')
    assert m.raw('state.userQuestBattleList[questBattleId=3160111].cleared')


def progression(m):
    assert not only(m.view('chapters')['rows'], 'chapterId', 21)['cleared']
    m.edit(op('chapter.clear', chapterId=21, cleared=True))
    assert only(m.view('chapters')['rows'], 'chapterId', 21)['cleared']
    assert m.raw('state.userQuestBattleList[questBattleId=1021013].cleared')
    m.edit(op('branch.choice', eventId=1032, alternativeId=1, cleared=True))
    assert m.view('event?key=branch:1032')['branch']['alternatives'] == {'1': 1}
    m.edit(op('event.questSet', key='daily-tower:1010', questBattleId=5010011,
              cleared=True, rewardDone=True, clearCount=4))
    q = only(m.view('event?key=daily-tower:1010')['quests'], 'questBattleId', 5010011)
    assert q['cleared'] and q['rewardDone'] and q['clearCount'] == 4
    assert not m.view('event?key=group-battle:2039')['heart']['joined']
    m.reject_edit('path_missing', op('heart.set', eventId=2039, totalGp=1234))


def verify_readback(m):
    assert m.raw('state.user.loginName') == '星夜'
    assert m.raw('state.gameUser.riche') == 73421
    assert m.raw('state.userItemList[itemId=MONEY].quantity') == 220
    assert m.raw('state.userItemList[itemId=CURE_AP].quantity') == 48
    assert m.raw('state.userGiftList[giftId=111].quantity') == 61
    assert m.raw('state.userStatusList[statusId=CP].point') == 8
    assert m.raw('state.userStatusList[statusId=MAX_RP].point') == 12
    assert m.view('arena')['rankingArenaPoint'] == 345
    if m.before['summary']['template'] == 'progress':
        assert m.request('/api/chara?charaId=1601')['doppel']['unlocked']
        assert m.raw('state.userSectionList[sectionId=316011].cleared')
        assert m.raw('state.userQuestBattleList[questBattleId=5010011].clearCount') == 4
        assert only(m.view('chapters')['rows'], 'chapterId', 21)['cleared']


# Use the same factory cut as the native fallback. Rebuild no records by hand:
# the actual iOS slot importer checks the editor banks, and the group module
# creates the membership that a clean slot deliberately lacks.
_ENGINE = r"""
const fs=require('node:fs'), A=require('node:assert/strict'), web=process.argv[1]
const src=fs.readFileSync(web+'/engine.js','utf8').split('async function run(){')[0]
const {decode,slots33,r}=Function('return '+src+'return {decode,slots33,r:require}})()')()
const c=decode(new Uint8Array(fs.readFileSync(web+'/master.bin')).buffer)
const P=r('./profiles'),B=r('./battle'),G=r('./group-battle'),now=Date.now()
const {pack,original,owners}=JSON.parse(fs.readFileSync(0,'utf8')),db=new Map()
let incoming=pack
let rev=''
async function send(op,b={}){
  if(op==='rev')return rev
  if(op==='get')return db.get(b.slot)||''
  if(op==='legacy')return {}
  if(op==='import')return incoming
  A.equal(op,'commit')
  A.equal(b.rev,rev)
  for(const [k,v] of Object.entries(b.values))db.set(k,v)
  return rev=String(Number(rev)+1)
}
;(async()=>{
  const h=await slots33(P,c,send,async()=>({}))
  await h.manage('import')
  const p=await h.profile(),s=p.state
  A.equal(s.user.loginName,'星夜')
  A.equal(s.gameUser.riche,73421)
  for(const [sid,cid] of owners)A.equal(B.characterStoryOwner(c,c.tables.section[sid]),cid)
  if(src.includes("action==='editorOpen711'")){
    incoming=original
    await h.manage('import')
    const before=await h.bind()('read','auto')
    const {slot,revision,observed,spec}=await h.manage('editorOpen711')
    A.equal(spec.preset,pack.preset)
    const request={slot,revision,observed,text:JSON.stringify(p)}
    A.ok(await h.manage('editorApply711',request))
    A.deepEqual(await h.profile(),p)
    await A.rejects(h.manage('editorApply711',request))
    await h.manage('restoreEdit69')
    A.equal(await h.bind()('read','auto'),before)
  }
  if(pack.preset==='progress'){
    const d=s.userDeckList.find(row=>row.deckType===11)
    const team=B.makePlayers(s,c,d,{normalParty:true,maxPlayers:4,formationSheetIds:[d.formationSheetId]}, {})
    A.ok(team.playerList.some(r=>r.doppelId===160100))
    A.ok(s.userQuestBattleList.some(r=>r.questBattleId===3160111&&r.cleared))
    p.contentClock={version:1,mode:'historical',selectedAt:now,anchor:r('./content-clock').parse(c.groupBattle.event.startAt)+3600000}
    const joined=G.join({profile:p},c,now)
    A.equal(joined.profile.groupBattle.eventId,2039)
    process.stdout.write(JSON.stringify(joined.profile))
  }else{
    A.equal(p.kind,'full-unlock')
    process.stdout.write('null')
  }
})().catch(e=>{console.error(e);process.exitCode=1})
"""


def pack(arc):
    return {'preset': arc.template, 'label': arc.label, 'files': {
        name: data.decode('utf8') for name, data in arc.entries.items()
        if name == 'preferences.json' or name.startswith('state/')
    }}


def check_engine(web, m, owners, original):
    data = json.dumps({'pack': pack(m.session.archive), 'original': original, 'owners': owners},
                      ensure_ascii=False).encode('utf8')
    return json.loads(subprocess.check_output(['node', '-e', _ENGINE, str(web)], input=data))


def heart(root, source, archive, joined):
    # Input here comes from group-battle.join in the installed engine.
    target = root / 'heart.zip'
    copy(archive).save(str(target), profile=joined)
    m = Mobile(root, source, target)
    assert m.view('event?key=group-battle:2039')['heart']['joined']
    m.edit(op('heart.set', eventId=2039, totalGp=4350, maxDailyDamage=150000, totalDamage=250000,
              remainBattleCount=2, takeOverMp=100, takeOverChargeCount=3))
    m.commit(root / 'heart-after.zip')
    m = Mobile(root, source, root / 'heart-after.zip')
    view = m.view('event?key=group-battle:2039')['heart']
    member = view['member']
    assert member['totalGp'] == 4350 and member['remainBattleCount'] == 2
    assert member['takeOverMp'] == 100 and member['takeOverChargeCount'] == 3
    assert view['dailyDamage'] == member['maxDailyDamage'] == 150000
    assert member['totalDamage'] == 250000 and member['grade'] == view['grade']


def check_owners(m):
    editor = m.session.editor
    stories = editor.stories_catalog()
    variants = []
    for row in stories['sections'].values():
        sid = row['sectionId']
        owner = row.get('ownerCharaId')
        source = type(editor)._story_meta(editor, sid)
        fixed = editor._story_meta(sid)
        if row['questType'] == 'CHARA' and owner and row['charaId'] != owner:
            assert sid in stories['byChara'][str(owner)]['chara']
            assert fixed == dict(source, charaId=owner)
            variants.append((sid, owner))
        else:
            assert fixed == source
    assert len(variants) == 134 and len({cid for _, cid in variants}) == 38
    assert stories['sections']['316011']['charaId'] == 1001
    return variants


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('editor', type=Path)
    parser.add_argument('progress', type=Path)
    parser.add_argument('full', type=Path, nargs='?')
    parser.add_argument('--web', type=Path, help='staged www/magica, defaults to the parent of editor711')
    args = parser.parse_args()
    web = args.web or args.editor.parent
    engine = args.web or (web / 'engine.js').is_file()
    source = (args.editor / 'static/session.py').read_text(encoding='utf8')
    if 'MG711_STORY_OWNER' not in source:
        source = adapt_session711(source)
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        core = args.editor / 'core.zip'
        assert hashlib.sha256(core.read_bytes()).hexdigest() == '0a90e4bb6a70edeb87ba06221579f92e7911c5633edd41e08664f7325331acdb'
        with ZipFile(core) as z:
            z.extractall(root / 'editor')
        for preset, archive in [('progress', args.progress), ('full', args.full)]:
            if archive is None:
                continue
            before = archive.read_bytes()
            m = Mobile(root, source, archive)
            assert m.before['summary']['template'] == preset
            original = pack(m.session.archive)
            owners = check_owners(m)
            resources(m)
            if preset == 'progress':
                units(m)
                progression(m)
            target = root / (preset + '-edited.zip')
            m.commit(target)
            m = Mobile(root, source, target)
            verify_readback(m)
            print('V71.1', preset, 'mobile API, rollback, bank exchange and reopen passed', flush=True)
            if engine:
                joined = check_engine(web, m, owners, original)
                if preset == 'progress':
                    heart(root, source, m.session.archive, joined)
                    print('V71.1 134 story owners, native party assembly, Doppel and 2039 membership edit passed', flush=True)
                print('V71.1', preset, 'iOS slot reimport passed', flush=True)
            assert archive.read_bytes() == before
        if not engine:
            print('No staged engine supplied, skipped iOS reimport and joined group-battle checks')


if __name__ == '__main__':
    main()
