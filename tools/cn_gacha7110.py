# SPDX-License-Identifier: GPL-3.0-only
"""Bind existing CN gacha views to the 1.8.9 schedule's own artwork."""
import json
import re

from cn_web_v17 import once

# These four routes have multiple notices. Use the notice selected by
# assets/magia/offline/calendar.json, regardless of the order in the web copy.
PREFERRED = {304: 288, 414: 358, 539: 478, 756: 661}
ROOT = '/magica/resource/image_web/'


def promotions(web):
    rows = json.loads((web / 'json/event_banner/event_banner.json').read_bytes())
    paths = {}
    for row in rows:
        route = re.fullmatch(r'#/GachaTop/(\d+)(?:-(\d+))?', row.get('bannerLink') or '')
        if not route:
            continue
        start, last = int(route[1]), int(route[2] or route[1])
        path = row['imagePath'].strip().removeprefix(ROOT) + '_m.png'
        if not re.fullmatch(r'banner/(?:announce/banner|gacha/(?:gacha)?banner)_\d+(?:_\d+)?_m\.png', path):
            raise ValueError('Unknown schedule artwork ' + path)
        for ident in range(start, last + 1):
            if PREFERRED.get(ident, row['bannerId']) != row['bannerId']:
                continue
            if ident in paths and paths[ident] != path:
                raise ValueError('Ambiguous gacha schedule %d' % ident)
            paths[ident] = path
    if (len(paths) != 1235 or paths.get(210) != 'banner/announce/banner_0194_m.png'
            or paths.get(216) != 'banner/announce/banner_0200_m.png'):
        raise ValueError('Unexpected 1.8.9 gacha routes')
    return paths


# This is a view helper. Receipts have no group ID and need not have an
# imageBanner. Never enrich a receipt or change the saved draw parameters.
HISTORY = r"""
var promotions7110 = __PATHS__;
function historyArt7110(row) {
    var s = row.gachaSchedule || {}, kind = s.gachaType, name = s.imageBanner || "";
    var id = Number(s.id == null ? row.gachaScheduleId : s.id);
    if (kind === "SELECTABLE_TUTORIAL") return "gacha/gacha_049_banner_s.png";
    if (kind === "STARTDASH") return "banner/announce/banner_0119_m.png";
    if (kind === "STARTDASH_MEMORIA") return "banner/gacha/gachabanner_0730_m.png";
    // Dedicated small images exist through 410, except for 210. The 001
    // carried over by historical clones is only correct on the regular pool.
    var stem = /^gacha_(\d+)_banner$/.exec(name);
    var borrowed = !name || name === "gacha_001_banner";
    var shared = (id >= 1063 && id <= 1067 && name === "gacha_1063_banner") ||
                 (id >= 1072 && id <= 1076 && name === "gacha_1072_banner");
    var missing = stem && +stem[1] === id && (id === 210 || id > 410);
    var eligible = /^(RARE|PICKUP|SPECIAL|SELECTABLE_PICKUP|SELECTABLE_MEMORIA_PICKUP)$/.test(kind);
    if (eligible && promotions7110[id] && (borrowed || missing || shared))
        return promotions7110[id];
    if (/^gacha_[0-9]+_banner(?:_[a-z])?$/.test(name)) return "gacha/" + name + "_s.png";
    return "";
}
"""

# Compile this once per AMD module. The CN history template is itself an
# Underscore template: even the old HTML-commented split('_') was executed.
HISTORY_IMG = r"""<%="<% if(art7110) { %\>"%>
<img class="gachaBanner<%="<%= art7110.indexOf('banner/') === 0 ? ' announce' : model.gachaSchedule.gachaType === 'SELECTABLE_TUTORIAL' ? ' tutorial' : '' %\>"%>" src="/magica/resource/image_web/<%="<%= art7110 %\>"%>">
<%="<% } %\>"%>"""


def history(web, paths):
    js = web / 'js/view/present/GachaHistoryPartsView.js'
    src = js.read_text(encoding='utf8')
    helper = HISTORY.replace('__PATHS__', json.dumps(paths, separators=(',', ':')))
    src = once(src, 'return Backbone.View.extend(', helper + 'return Backbone.View.extend(')
    src = once(src, 'this.template({model:_model})',
               'this.template({model:_model,art7110:historyArt7110(_model)})')
    html = web / 'template/present/GachaHistory.html'
    template = html.read_text(encoding='utf8')
    start = template.index("""<%="<% if(model.gachaSchedule.gachaType === 'STARTDASH')""")
    end = template.index(' </div> </script> <script type="text/template" id="ResultPopTemp">', start)
    template = once(template, template[start:end], HISTORY_IMG)
    template = once(template, '_.forEach(model.gachaSchedule.gachaKindList,',
                    '_.forEach((model.gachaSchedule || {}).gachaKindList || [],')
    js.write_text(src, encoding='utf8')
    html.write_text(template, encoding='utf8')


def top(web, paths):
    html = web / 'template/gacha/GachaTop.html'
    src = html.read_text(encoding='utf8')
    # Limit the two exceptions to their live group. Leave the native card,
    # mini, probability, selection and draw controls in charge of their state.
    src = once(src, 'var isStepup = (model.viewParameterMap', (
        'var promo210 = model.id === 210 && model.gachaType === "RARE" && '
        'model.gachaGroupId === 1700000210 && model.imageBanner === "gacha_210_banner"; '
        'var promo216 = model.id === 216 && model.gachaType === "SELECTABLE_PICKUP" && '
        'model.gachaGroupId === 1600000216 && model.imageBanner === "gacha_001_banner"; '
        'var isStepup = (model.viewParameterMap'))
    guard = r"""<%='<% if(!model.offlineMissingOriginalBanner) { %\>'%>"""
    large = '<div id="gachaLargeTitleWrap">'
    before = r"""<%='<% if(!this.selectableCardId) { %\>'%>""" + '\n\t\t\t'
    select = r"""<div id="gachaLargeTitleWrap" <%='<% if(promo216) { %\>'%>style="width:680px;height:180px;left:172px;top:122px;bottom:auto;pointer-events:none"<%='<% } %\>'%>>
<%='<% if(promo216) { %\>'%>
                <img width="680" height="180" src="/magica/resource/image_web/__216__" alt="">
<%='<% } else if(!model.offlineMissingOriginalBanner) { %\>'%>"""
    src = once(src, before + large + '\n' + guard, before + select.replace('__216__', paths[216]))
    title = src.index('<div id="gachaTitleWrap">')
    promo = r"""<%='<% if(promo210 || (promo216 && this.selectableCardId)) { %\>'%>
        <img style="width:408px;height:108px;top:52px;left:40px;pointer-events:none" src="/magica/resource/image_web/<%='<%= promo210 ? "__210__" : "__216__" %\>'%>" alt="">
<%='<% } else if(!promo216 && !model.offlineMissingOriginalBanner) { %\>'%>"""
    src = src[:title] + once(src[title:], guard, promo.replace('__210__', paths[210]).replace('__216__', paths[216]))
    src = once(src, 'if(!model.offlineMissingOriginalChara)',
               'if(!promo210 && !promo216 && !model.offlineMissingOriginalChara)')
    html.write_text(src, encoding='utf8')


def stage_gacha7110(web):
    paths = promotions(web)
    history(web, paths)
    top(web, paths)
    print('V71.10 gacha banner routes', len(paths))
    from cn_gacha_calendar7111 import stage_calendar7111
    from cn_gacha_view7111 import stage_view7111
    stage_calendar7111(web)
    stage_view7111(web)
