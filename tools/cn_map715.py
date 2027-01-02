# SPDX-License-Identifier: GPL-3.0-only
"""Reuse the CN raid HUD on the archived Android single-raid routes."""

from pathlib import Path
import json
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


def _rumors_positions(src):
    """Register the 2021 recording to the two 2019 map tiles, in display pixels only."""
    def read(name):
        prefix = 'var ' + name + '='
        start = src.index(prefix) + len(prefix)
        return json.JSONDecoder().raw_decode(src, start)[0]

    def identity(row):
        # Reissues need not use the old section, quest or reward IDs.
        return (row['k'], row['c'], row['a'], row['i'], row['title'], row['bg'],
                tuple(row['m']), tuple(tuple(q[1:5]) for q in row['q']))

    first = read('rumors1075Visual')
    replay = read('replay1122Defs')
    by_area = {identity(row): row.get('xy') for row in first.values()}
    peers = {key: by_area.get(identity(row)) for key, row in replay.items()}
    if not (len(first) == len(by_area) == len(replay)) or set(by_area) != {identity(row) for row in replay.values()}:
        raise ValueError('Rumors map area definitions no longer match')
    anchors = [(row['xy'], peers[key]) for key, row in replay.items() if row.get('xy') and peers[key]]
    # 22 common markers locate the crop, with <3 pixels residual per axis.
    # Keep the replay's three unique measured positions. Never extrapolate a
    # point for areas absent from both sets of measurements.
    def fit(axis):
        n = len(anchors)
        if n < 3:
            raise ValueError('Insufficient Rumors map markers')
        xs, ys = zip(*((a[axis], b[axis]) for a, b in anchors))
        x0, y0 = sum(xs) / n, sum(ys) / n
        spread = sum((x - x0) ** 2 for x in xs)
        scale = sum((x - x0) * (y - y0) for x, y in zip(xs, ys)) / spread if spread else 0
        def project(x):
            return y0 + scale * (x - x0)
        if scale <= 0 or any(abs(project(x) - y) > 3 for x, y in zip(xs, ys)):
            raise ValueError('Conflicting Rumors map coordinates')
        return project

    px, py = fit(0), fit(1)
    for key, row in replay.items():
        if row.get('xy') and not peers[key]:
            x, y = row['xy']
            peers[key] = [round(px(x)), round(py(y))]
    return {key: xy for key, xy in peers.items() if xy}


def _branch_maps(web, pan):
    """Use the retained Android summer chart for CN's first edition too."""
    from cn_web_v17 import once

    branch = Path(web) / 'js/event/branch'
    renderer = branch / 'LostRecordMap.js'
    if not renderer.exists():
        return
    module = renderer.read_text('utf8')
    top = branch / 'EventBranchTop.js'
    view = top.read_text('utf8')
    if 'function bindPan715(' in module:
        if 'h.eventId===1032||h.eventId===1058' not in view:
            raise ValueError('incomplete summer map staging')
        return

    # Unlike the rerun, 1032 has native charaId/title and no cnArchive*
    # fields. Keep the original chart's visibility rules and the detail
    # template's original 1032 artwork, IDs, choices and selection handler.
    module = once(module, '  var active=null;', pan + '\n  var active=null;')
    module = once(module, '&&(([1049,1083]', """&&(
    (Number(event.eventId)===1032&&event.viewParameterMap.BG_IMG==='web_ev_1032_20251')||
    ([1049,1083]""")
    module = once(module, 'if(+data.eventMaster.eventId===1058)return summerMap',
                  'if([1032,1058].includes(+data.eventMaster.eventId))return summerMap')
    # The guide shows a label over every open stamp. The two Android
    # editions have matching cnNodeLabel and only 18 bound story images.
    # Don't guess an illustration for unbound challenge/free nodes.
    module = once(module, "   const key=add(b,'i','lr-key'", """   const name=add(b,'i','lr-title',14,14,90,21);
   name.textContent=p.cnNodeLabel||p.title;
   const key=add(b,'i','lr-key'""")
    module = once(module, '  var recordCss=[', """  var recordCss=[
    "#EventBranch.lr-local-map .lr-title{font:bold 12px/21px sans-serif;text-align:center;white-space:nowrap;color:white;text-shadow:0 0 2px #24073b,0 1px 3px #24073b}",""")
    module = once(module, 'const rows=data.userEventBranchPointList.filter(r=>r.point.eventPartNo===(part||1));',
                  """const first=+data.eventMaster.eventId===1032;
  const rows=data.userEventBranchPointList.filter(r=>r.point.eventPartNo===(part||1)&&(!first||r.status!=='HIDE'));""")
    module = once(module, 'locked=row.status===\'HIDE\',id=p.cnArchiveCharaId;',
                  """locked=row.status==='HIDE'||row.status==='DISABLE',id=first?p.charaId:p.cnArchiveCharaId;
    const label=first?p.title:p.cnNodeLabel;""")
    module = once(module, "p.cnNodeLabel+' '", "label+' '")
    module = once(module, "p.cnNodeLabel.split(' ')", "label.split(' ')")
    module = once(module, '/event/branch/1058/bg_quest_', "/event/branch/'+data.eventMaster.eventId+'/bg_quest_")
    # Column/row neighbours in 1032 can be only one cell apart. Reserve
    # sufficient space for the 128x88 buttons, status ribbons and arrows.
    module = once(module, 'const pos=p=>[104+(p.pointX-1)*83,118+(p.pointY-1)*70];',
                  'const pos=p=>[104+(p.pointX-1)*(first?166:83),118+(p.pointY-1)*(first?140:70)];')
    for old in ('active={wrap:wrap};', 'active={wrap};'):
        module = once(module, old, 'active={wrap,stop:bindPan715(wrap)};')
    module = once(module, 'function destroy(){', 'function destroy(){\n    if(active)active.stop();')
    module = module.replace('touch-action:pan-x pan-y', 'touch-action:none')
    view = once(view, 'if(h.eventId===1058&&LR.accepts(h)){',
                'if((h.eventId===1032||h.eventId===1058)&&LR.accepts(h)){')
    view = once(view, 'b.cnLocalMap=LR.accepts(h);', 'b.cnLocalMap=h.eventId!==1032&&LR.accepts(h);')
    view = once(view, 'if(!LR.accepts(h)){d.startBgm(',
                'if(h.eventId===1032&&LR.accepts(h))d.startBgm(h.viewParameterMap.BGM);\n      if(!LR.accepts(h)){d.startBgm(')
    # Keep the original pending-choice protocol for 1032. Switching only
    # the renderer must never turn an absent response into an empty choice.
    view = once(view, '(c && c.alternativeIdList || LR.accepts(h))',
                '(c && c.alternativeIdList || h.eventId!==1032&&LR.accepts(h))')
    view = once(view, 'LR.accepts(h)?{eventId:h.eventId,alternativeIdList:',
                'h.eventId!==1032&&LR.accepts(h)?{eventId:h.eventId,alternativeIdList:')
    renderer.write_text(module, 'utf8')
    top.write_text(view, 'utf8')


def stage_map715(web):
    from cn_web_v17 import once

    pan = Path(__file__).with_name('cn_map_pan715.js').read_text('utf8')
    _branch_maps(web, pan)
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
    impl = once(impl, '  /* MAP_PAN_715 */', pan)
    impl = once(impl, '/* REPLAY_POINTS_7117 */{}',
                json.dumps(_rumors_positions(src), separators=(',', ':')))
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
        # Like the CN view's K(), replace the previous page's global
        # stylesheet. The Android archive installs CSS below root, leaving
        # MyPage's #globalBackBtn{display:none} in #headStyle otherwise.
        head = once(body[:pos.start()], 'a.setGlobalView();', 'a.setStyle(T + U);a.setGlobalView();')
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
