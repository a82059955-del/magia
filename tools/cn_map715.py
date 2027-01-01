# SPDX-License-Identifier: GPL-3.0-only
"""Reuse the CN raid HUD on the archived Android single-raid routes."""

from pathlib import Path
import re

# The archive routes have different unlock/intro/return handlers. Keep them as
# the sole source of available buttons. The regular server map route is intact.
_ROUTES = {
    'openRumorsFirst': 'defs, null, ret',
    'openRumorsReplay': 'defs, null, ret',
    'openRebel1101': 'defs',
    'openRebel1065': 'defs',
    'openRebel1061': 'defs',
    'openBell1015': 'bell1015Defs, backgrounds',
    'openRebel1072': 'defs',
    'openCross1023': 'db',
    'openDaze1008': 'db',
    'openDaze1109': 'db',
    'openBlueMap': 'null',
}


def _actors(src):
    """Attach actors to the current section or the page-owned solo model."""
    if 'const eventActors715 =' in src:
        return src

    def edit(old, new):
        nonlocal src
        if src.count(old) != 1:
            raise ValueError('unexpected CN quest actor dispatcher: ' + old[:55])
        src = src.replace(old, new)

    edit("async function open(data,stock,native){\n   const root=document.getElementById('QuestBattleSelect')",
         "async function open(data,stock,native,eventHost){\n   const root=eventHost||document.getElementById('QuestBattleSelect')")
    edit(' function generalStory(c,op){', """ const eventActors715 = new Map([
  ['EventSingleRaidTop','EventSingleRaidSelect'],
  ['EventStoryRaidTop','EventStoryRaidSelect'],
  ['EventAccomplishTop','EventAccomplishTop'],
  ['EventDailyTowerTop','EventDailyTower'],
  ['EventTowerTop','EventTower'],
  ['EventTrainingCharaSelect','EventTrainingCharaSelect'],
  ['EventArenaMissionTop','EventArenaMissionTop'],
  ['EventDungeonTop','EventDungeonTop'],
  ['EventWitchExchangePage','EventWitchExchangeTop'],
  ['CampaignBoxGachaTop','CampaignBoxGachaTop'],
  ['CampaignSummerMissionTop','CampaignSummerMissionList'],
  ['PanelMissionTop','panelMissionTop'],
  ['CampaignQuizTop','CampaignQuizTop'],
  ['NewYearLogin','NewYearLogin']
 ])
 function eventHost715(page){
  const node=document.getElementById(eventActors715.get(page))
  if(node)return node
  if(page!=='EventSingleRaidTop')return null
  // Some saved selections have dialogue but no quest list.
  const blue=document.getElementById('dependenceBlueSelection')
  return blue?.querySelector('.dbMap[hidden]')?blue:null
 }
 function generalStory(c,op){""")
    edit("  const section=route()==='QuestBattleSelect'&&String(data?.id)==='0'",
         """  const event=eventActors715.has(route())
  const eventHost=event&&eventHost715(route())
  const solo=event&&/^\\d{6}$/.test(data?.id)&&!data.subId&&
    (data.key==='idle'||/^vo_char_\\d{4}_\\d{2}_\\d{2,3}$/.test(data.voice||data.key))
  if(event&&(!eventHost||(!solo&&(String(data?.type)!=='1'||String(data?.id)!=='0'))))return true
  const section=(eventHost||route()==='QuestBattleSelect')&&String(data?.id)==='0'""")
    edit("  if(section&&String(data.type)==='1'){",
         "  if(section&&String(data.type)==='1'||solo&&!stock26.has(String(data.id))){")
    edit("    if(send(c))layers.add(312)", "    if(solo?mgCharacter38.dispatch(c,send):send(c))layers.add(312)")
    edit("    else owner26=null\n    sync()\n   })",
         "    else owner26=null\n    sync()\n   },eventHost)")
    dispatch = "  if([311,312,481,482].includes(op)&&['ShopTop','QuestBattleSelect'].includes(route()))"
    edit(dispatch, "  if((op===311||op===481)&&eventActors715.has(route()))return generalStory(c,op)\n" + dispatch)
    return src


def stage_map715(web):
    entry = Path(web) / 'entry.js'
    source = entry.read_text(encoding='utf-8')
    patched = _actors(source)
    # The tower constructs its login cue from LIVE2D_ID, but originally
    # submitted that cue as a numeric oneShot with actor zero. Preserve all
    # date-bound selection atoms, which use the other branch.
    tower = Path(web) / 'js/event/tower/EventTowerTop.js'
    if tower.is_file():
        text = tower.read_text(encoding='utf8')
        old = 'else if(live2dId){var charaId=live2dId.substring'
        new = 'else if(live2dId){l2dPrm.id=live2dId;l2dPrm.type=0;var charaId=live2dId.substring'
        if new not in text:
            from cn_web_v17 import once
            tower.write_text(once(text, old, new), encoding='utf8')
    path = Path(web) / 'js/event/singleraid/EventSingleRaidTop.js'
    src = path.read_text(encoding='utf-8')
    marker = 'function bindRaidMap715('
    hook = 'var map715 = bindRaidMap715(root, cap, function(){return review;}, '
    if marker in src:
        if src.count(hook) != len(_ROUTES):
            raise ValueError('incomplete archived raid map hooks')
        if source != patched:
            entry.write_text(patched, encoding='utf-8')
        return
    impl = Path(__file__).with_suffix('.js').read_text(encoding='utf-8')
    slots = list(re.finditer(r'function (open\w+)\(cap\)\s*\{', src))
    if [m.group(1) for m in slots] != list(_ROUTES):
        raise ValueError('archived raid views changed')
    for i in reversed(range(len(slots))):
        m = slots[i]
        end = slots[i + 1].start() if i + 1 < len(slots) else src.index('var cnRetainedOwner=', m.end())
        body = src[m.start():end]
        name = m.group(1)
        matches = list(re.finditer(r'return \{dispose(?::function)?\(\)\{', body))
        if len(matches) != 1 or body.count('a.content.append(root)') != 1:
            raise ValueError('unexpected archive lifecycle ' + name)
        pos = matches[0]
        head = body[:pos.start()]
        if name in ('openRumorsFirst', 'openRumorsReplay'):
            marker = 'function ret(){if(dead)return;'
            if head.count(marker) != 1:
                raise ValueError('unexpected Rumors return handler ' + name)
            head = head.replace(marker, 'function ret(e){if(dead||map715?.consumeBack?.(e)||rumorsBusy)return;')
        src = (src[:m.start()] + head + hook + _ROUTES[name] + ');\n   '
               + pos.group() + 'map715.disconnect();' + src[m.start() + pos.end():])
    src = src[:slots[0].start()] + impl + '\n' + src[slots[0].start():]
    path.write_text(src, encoding='utf-8')
    if source != patched:
        entry.write_text(patched, encoding='utf-8')
