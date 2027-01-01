# SPDX-License-Identifier: GPL-3.0-only
"""Gate CN limited-mission links on MissionTop's historical projection."""
from cn_web_v17 import once


def _engine(source):
    # MissionTop refreshes its groups on each visit. Use the same profile,
    # clock and catalog here too, including selection overrides and late claims.
    # Never cache membership in the shared event master or copy mission rows.
    marker = '    function auxiliaryDispatch(saved,id,catalog,method,path,params,shopEntrySaved){'
    source = once(source, marker, """    function missionLinks717(saved,catalog,body,key){
      var groups=museumMissions.groups(saved.profile,catalog,now());
      body.cnMissionEvents717=groups.filter(function(g){
        return g[key]&&g.viewType!=='PANEL';
      }).map(function(g){return g[key];});
      return groups;
    }
""" + marker)
    training = '          return ok(eventTraining.page(saved.profile,catalog,contentTime(),trainingPage.body));'
    source = once(source, training,
                  "          if(path.endsWith('/EventTrainingTop'))missionLinks717(saved,catalog,trainingPage.body,'eventId');\n"
                  + training)
    costume = 'towerPage.cnOfflineTower1007CostumeMission='
    source = once(source, costume + 'museumMissions.groups(saved.profile,catalog,now())',
                  costume + "missionLinks717(saved,catalog,towerPage,'eventId')")
    daily = 'cnMaid1081Visible(towerPage.body,saved.profile,catalog.activityOverrideScope);'
    source = once(source, daily, daily + "missionLinks717(saved,catalog,towerPage.body,'eventId');")
    museum = '          return museumPage;'
    return once(source, museum, "          missionLinks717(saved,catalog,museumPage.body,'regularEventId');\n" + museum)


def _template(source, kind):
    target = 'eventMaster.regularEventId' if kind == 'museum' else 'eventId'
    href = 'data-href="#/MissionTop/<%= ' + target + ' %>"'
    start = source.rindex('<div ', 0, source.index(href))
    end = source.index('</div>', start) + len('</div>')
    link = source[start:end]
    ids = 'cnMissionEvents717' if kind in ('training', 'museum') else 'model.cnMissionEvents717'
    gate = f'<% if(typeof {ids}!=="undefined" && {ids}.indexOf(Number({target}))!==-1){{ %>'
    # EventTowerTop.addClass still positions this node when there is no
    # speaker. Preserve its DOM reference without creating a clickable link.
    empty = '<% }else{ %><div id="missionLinkBtn" hidden style="display:none"></div>' if kind == 'tower' else ''
    return once(source, link, gate + link + empty + '<% } %>')


def stage_mission717(web):
    engine = web / 'engine.js'
    engine.write_text(_engine(engine.read_text('utf8')), encoding='utf8')
    templates = {
        'dailytower': 'event/dailytower/EventDailyTowerTop.html',
        'tower': 'event/tower/EventTowerTop.html',
        'training': 'event/training/EventTrainingTop.html',
        'museum': 'regularEvent/accomplish/RegularEventAccomplishTop.html',
    }
    for kind, name in templates.items():
        path = web / 'template' / name
        path.write_text(_template(path.read_text('utf8'), kind), encoding='utf8')
