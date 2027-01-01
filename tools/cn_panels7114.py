# SPDX-License-Identifier: GPL-3.0-only
"""Bound offset lists before backboneCommon.scrollSet measures the viewport."""
import re

from cn_web_v17 import once


# Each frame starts below a header. Only adjust the frame that owns the
# scroller. Keep full-height maps, film effects, backgrounds and menus alone.
# path, selector, top, amount previously subtracted from the parent height
FRAMES = (
    ('quest/scene0/SideStorySelect', '#Scene0SideStorySelect .mainSec #storyListSec', 66, 0),
    ('quest/scene0/StorySelectBeforeFilm1', '#Scene0StorySelectBeforeFilm1 .mainSec .questListSec', 100, 50),
    ('quest/QuestBattleSelect', '#QuestBattleSelect #questLinkListWrap', 226, 211),
    ('event/accomplish/EventAccomplishTop', '#EventAccomplishTop #questWrap', 80, 65),
    ('event/tower/EventTower', '#EventTower.EventTowerTop #questWrap', 138, 115),
    ('collection/CharaCollection', '#CharaCollection #charaWrap', 133, 118),
    ('memoria/MemoriaSetEquip', '#MemoriaSetEquip #setListWrap', 158, 142),
)
REWARDS = ('user/EventRecord',) + tuple(
    'regularEvent/groupBattle/RegularEventGroupBattle' + part
    for part in ('Boss', 'Ranking', 'Result', 'Top'))


def stage_panels7114(web):
    frames = FRAMES + tuple((name, '#rewardPopup #rewardListWrap', 150, 138) for name in REWARDS)
    for name, selector, top, previous in frames:
        path = web / 'css' / (name + '.css')
        css = path.read_text(encoding='utf8')
        rule = selector + '{'
        # Ranking also has a separate 64px-high header and a clipped list.
        matches = [s for s in re.findall(re.escape(rule) + r'([^}]+)', css)
                   if f'top:{top}px;' in s and 'position:' in s]
        if len(matches) != 1:
            raise ValueError('Unexpected frame position: ' + name)
        props = matches[0]
        height = f'-webkit-calc(100% - {previous}px)' if previous else '100%'
        bounded = once(props, 'height:' + height + ';', f'height:calc(100% - {top + 12}px);')
        css = once(css, rule + props, rule + bounded)
        # A first child's margin can collapse outside scrollInner, so the
        # game misses it when measuring offsetHeight. Keep top spacing in
        # the scrollable region and remove the obsolete offscreen tail.
        if name == 'quest/scene0/SideStorySelect':
            css = once(css, '.scrollInner{width:100%;height:auto;min-height:100%}',
                       '.scrollInner{width:100%;height:auto;min-height:100%;padding-top:10px}')
            css += selector + ' #scrollWrap .scrollInner .listWrapSec:first-child{margin-top:0}'
            css = once(css, '.listWrapSec:last-child{padding:30px 10px 80px}',
                       '.listWrapSec:last-child{padding:30px 10px 42px}')
        elif name == 'quest/scene0/StorySelectBeforeFilm1':
            css = once(css, '.scrollInner{width:100%;height:auto;min-height:100%}',
                       '.scrollInner{width:100%;height:auto;min-height:100%;padding-top:24px}')
            css += selector + ' .scene0QuestListSecWrap:first-child{margin-top:0}'
            css = once(css, '.scene0QuestListSecWrap:last-child{padding:0 0 100px}',
                       '.scene0QuestListSecWrap:last-child{padding:0 0 16px}')
        path.write_text(css, encoding='utf8')
