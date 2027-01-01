# SPDX-License-Identifier: GPL-3.0-only
"""Bind the CN list, odds and draw paths to one request-local gacha calendar."""
from pathlib import Path
from cn_web_v17 import once


def stage_calendar7111(web):
    path = web / 'engine.js'
    engine = path.read_text('utf8')
    hook = Path(__file__).resolve().parents[1] / 'original/cn-offline/MagiaGachaCalendar7111.js'
    marker = '    function dispatch(method, url, input, committedRestart) {'
    engine = once(engine, marker, hook.read_text('utf8') + '\n' + marker)
    anchor = '        decodePageProjection(url,path,params);'
    engine = once(engine, anchor, anchor + r"""
        if(/^\/magica\/api\/(?:page\/Gacha(?:Top|Result)|gacha\/(?:probability|draw))$/.test(path))
          catalog=calendar7111(catalog,contentTime(),path.indexOf('/page/')!==-1);""")
    # Selectables are appended after ordinary schedules in Android. Keep the
    # dated offer first even when the only limited pool is a selectable one.
    anchor = 'if(contentTime)pools=pools.concat(selectable.schedules(profile,catalog,contentTime));'
    engine = once(engine, anchor, anchor + """
    var gap7111=pools.findIndex(s=>s.id===1573 && s.offlineSimulation?.policy==='cn-dated-permanent-gap-v1');
    if(gap7111>=0) pools.push(pools.splice(gap7111,1)[0]);""")
    # A trip back before the January 2018 rules change must not consume or
    # reset a previously earned group-1 counter. Hide that counter in CN too.
    anchor = 'group.count=lottery.sinceTop;'
    engine = once(engine, anchor, 'if(!pool.localReconstruction?.preCounter)' + anchor)
    template = web / 'template/gacha/GachaTop.html'
    anchor = 'this.gachaGroupCount !== null'
    body = once(template.read_text('utf8'), anchor,
                anchor + ' && !(gachaModelJson.offlineSimulation && gachaModelJson.offlineSimulation.preCounter)')
    template.write_text(body, 'utf8')
    path.write_text(engine, 'utf8')
