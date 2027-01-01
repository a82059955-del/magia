# SPDX-License-Identifier: GPL-3.0-only
"""Align the same UI fields with the CN detail, roster and voice labels.

Run after the page transforms. Keep dictionary sources, aliases, native calls,
catalog data and playback metadata unchanged. Only touch exact UI contexts.
"""
import json
from pathlib import Path

from parse_master_bin import parse


# CharaData / CharaDetail and PatrolDeckView agree on 剧情等级. SoundTest
# carries the full captions indexed by the very same voice numbers.
_LABELS = {
    'template/collection/CharaCollectionDetail.html': (
        ('<span class="thStyle">事件Lv</span>', '<span class="thStyle">剧情等级</span>'),
        ('model.currentCard.episodeLevel - model.magiaLevel;',
         'model.currentCard.episodeLevel - model.currentCard.magiaLevel;'),
        ('data-voice="13">强化完毕<', 'data-voice="13">强化完成<'),
        ('data-voice="14">强化(Lv最大时)<', 'data-voice="14">强化（等级已满时）<'),
        ('data-voice="15">事件Lv上升<', 'data-voice="15">剧情等级提升<'),
        ('data-voice="19">Magia等级上升<', 'data-voice="19">Magia等级提升<'),
        ('<p class="detail">魔女化身副本通关后解放</p>',
         '<p class="detail">完成魔女化身任务后解锁</p>'),
        *[(f'data-voice="{cue}">登录{i}({label})<',
           f'data-voice="{cue}">登录{i}（{label}）<')
          for cue, (i, label) in enumerate(zip('①②③④⑤⑥⑦⑧',
              ('第一次登录时', '早晨', '中午', '晚上', '深夜', '其他', 'AP最大时', 'BP最大时')), 24)],
    ),
    'template/chara/CharaDetail.html': (
        ('魔法等级<span class="c_red">', 'Magia等级<span class="c_red">'),
        ('<p class="common_title_frame">首页服装</p>', '<p class="common_title_frame">主页服装</p>'),
    ),
    'template/chara/CharaResult.html': (
        ('<p class="title">事件Lv</p>', '<p class="title">剧情等级</p>'),
        ('<p class="title">记忆结晶装备选框</p>', '<p class="title">记忆结晶栏位</p>'),
    ),
    'template/card/ComposeTop.html': (('篇章Lv:<span>', '剧情等级：<span>'),),
    'js/util/SortUtil.js': (('mlv:"魔法等级"', 'mlv:"Magia等级"'),),
    'js/chara/CharaCompose.js': (('"篇章Lv强化"', '"剧情等级强化"'),),
    'js/chara/CharaComposeMagia.js': (
        ('"Magia Lv已满级"', '"Magia等级已满级"'),
        ('"提升篇章Lv后', '"提升剧情等级后'),
        ('将解放Magia Lv上限"', '将解放Magia等级上限"'),
    ),
    'js/quest/QuestUtil.js': (('+"事件Lv"+a.openConditionCharaBondsPt',
                               '+"剧情等级"+a.openConditionCharaBondsPt'),),
    # The CN skill descriptions use 篇章点 for episode points. Only change
    # labels in the two training warnings, never event-specific counters.
    'js/event/training/EventTrainingTop.js': (
        ('选择了Lv、事件Lv最大的', '选择了Lv、剧情等级最大的'),
        ('选择了事件Lv最大的', '选择了剧情等级最大的'),
        ('无法获得更多EXP、事件Pt', '无法获得更多EXP、篇章点'),
        ('无法获得更多事件Pt。', '无法获得更多篇章点。'),
    ),
    **{f'js/_common/nativeCommand{suffix}.js': (
        ('Magia Lv升到5后,Magia槽上限@', 'Magia等级升到5后，Magia槽上限@'),
    ) for suffix in ('', '2')},
}


def _patch(text, before, after, name):
    if text.count(before) != 1:
        raise RuntimeError(f'CN locale 7113: {name} expected one {before!r}')
    return text.replace(before, after, 1)


def _probability_sources(web):
    """Original names, never pool membership, prices or weights."""
    tables = parse(web / 'master.bin')['tables']

    def names(kind, key):
        return {id_: row[key] for id_, row in tables[kind].items() if row.get(key)}

    pieces = names('piece', 'pieceName')
    # Both rows have already been translated in the catalogue. Older
    # probability tables carry these exact original titles for the same IDs.
    for key, source, target in [('1107', '君と、ここで', '和你在这里'),
                                ('1254', 'この世界で生きていく', '在这个世界活下去')]:
        if pieces.get(key) == target:
            pieces[key] = source
    return json.dumps([names('card', 'cardName'), pieces, names('chara', 'title')],
                      ensure_ascii=False, separators=(',', ':'))


def stage_locale7113(web: Path) -> None:
    for name, edits in _LABELS.items():
        path = web / name
        text = path.read_text(encoding='utf-8')
        for before, after in edits:
            text = _patch(text, before, after, name)
        path.write_text(text, encoding='utf-8')

    # The game uses the embedded dictionaries on the detached XHR response.
    # Avoid rewriting any of the dictionaries or appending user text to HTML.
    path = web / 'js/libs/jquery-3.7.1.min.js'
    text = path.read_text(encoding='utf-8')
    anchor = '    function localizeFields62(o,p){'
    code = Path(__file__).with_suffix('.js').read_text(encoding='utf-8')
    code = _patch(code, '__PROBABILITY_SOURCES7113__', _probability_sources(web), path)
    text = _patch(text, anchor, code + anchor, path)
    # Share the existing V62 exception list with the two gallery rows.
    anchor = "if(p==='openEnemyList'&&typeof o.name==='string'&&window.mgEnemyName62)"
    text = _patch(text, anchor, "if((p==='openEnemyList'||(galleryEnemy7113(o,p)&&o.enemyId>=160))"
                  "&&typeof o.name==='string'&&window.mgEnemyName62)", path)
    anchor = '        applyShopDisplayCN20261013(o,shopRawCN20261013);'
    text = _patch(text, anchor, anchor + '\n        displayLabels7113(o,p);', path)
    path.write_text(text, encoding='utf-8')

    # Create a row for the disclosure view before the existing probability
    # calculation. Do not run this over gachaResult or change draw responses.
    path = web / 'js/gacha/GachaProbability.js'
    text = _patch(path.read_text(encoding='utf-8'),
                  'c.each(f.gachaDrawList,function(d,b){d.probability={};',
                  'c.each(f.gachaDrawList,function(row,b){var d=window.mgProbabilityRow7113(row);d.probability={};', path)
    path.write_text(text, encoding='utf-8')
