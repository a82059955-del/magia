# SPDX-License-Identifier: GPL-3.0-only
"""Stage the shared PatrolCutin on both of the original result screens."""
import json
from pathlib import Path
import re

from cn_web_v17 import once
from cn_result_pages62 import _unbind, _VIEW


def _motion(css, suffix):
    """Read the shipped CSS, including per-segment easing and duplicate stops.

    A WebKit engine without a registered CSS animation can still run the same
    keyframes via Element.animate. Do not maintain a second set of timings.
    """
    name = 'patrolResult_' + suffix
    (duration, easing, delay), = re.findall(
        r'-webkit-animation:([.0-9]+)s (ease-in-out) (?:([.0-9]+)s )?both ' + name + r'(?=[;}])', css)
    body, = re.findall(r'@-webkit-keyframes ' + name + r'\{((?:[^{}]+\{[^{}]*\})+)\}', css)
    stops = {}
    for label, rules in re.findall(r'([^{}]+)\{([^{}]+)\}', body):
        offset = 1 if label == 'to' else float(label.rstrip('%')) / 100
        frame = stops.setdefault(offset, {'offset': offset, 'easing': easing})
        for rule in rules.strip(';').split(';'):
            prop, value = rule.split(':', 1)
            if prop not in ('-webkit-transform', 'transform', 'opacity'):
                raise ValueError('Unsupported patrol animation property: ' + prop)
            frame[prop.replace('-webkit-', '')] = value
    if not {0, 1} <= stops.keys():
        raise ValueError('Incomplete patrol animation: ' + name)
    return {'frames': [stops[t] for t in sorted(stops)], 'duration': float(duration) * 1000,
            'delay': float(delay or 0) * 1000}


def _styles(css):
    tracks = {k: _motion(css, k) for k in ('curtain', 'text', 'textBg1', 'textBg2_1', 'textBg2_2')}
    # A cut-in is inserted under display:none during ready.show. Hold the
    # original closed position until the page is laid out and visible.
    closed = tracks['curtain']['frames'][0]['transform']
    animation, = re.findall(r'(-webkit-animation:[^;{}]+ both patrolResult_curtain);', css)
    css = once(css, animation + ';', '-webkit-transform:' + closed + ';transform:' + closed + ';')
    standard = animation.replace('-webkit-animation:', 'animation:')
    css += '\n#PatrolCutin.open71122 .curtainWrap{' + animation + ';' + standard + '}\n'
    return css, tracks


def _script(source, helper, bulk):
    # The startAll receipt goes to PatrolResult. Only endAll uses the
    # sorted reward list in PatrolLumpResult. Keep the original pose commands,
    # text class, reading pause, reward transitions and taps in both views.
    cmd, view, data, mode = ('k', 'r', 'm', 'p') if bulk else ('h', 'p', 'l', 'n')
    s = _unbind(source, '.cutinAnimation', 'animationTrigger', 4)
    # Reuse the quest result observer for the optional reward chest, never
    # for a required cut-in. Some item rows have no .maskWrap to fire an end.
    s = _unbind(s, '#itemResult .maskWrap', 'itemAnimEnd', 4)
    sound = cmd + '.startSe(1604)'
    s = once(s, sound + '},itemAnimEnd:', '(' + sound + ''',afterResult62(this,"#itemResult .maskWrap",
    ["itemBoxOpen","rareItemBoxOpen","SSRItemBoxOpen","addedItemBoxOpen"],
    function(){this.itemAnimEnd()}))},itemAnimEnd:''')
    s = once(s, 'this.trigger("removeChildView");', 'this.cancelResult62?.();this.trigger("removeChildView");')
    anchor = cmd + '.showMultiMiniChara(this.sdCharaList);a.ready.hide()'
    s = once(s, anchor, anchor + ';this.cutin71122=patrolCutin71122(this,' + mode + ')')
    s = once(s, 'a.addClass(a.doc.getElementById("textWrap"),"anim")',
             'a.addClass(this.el.querySelector("#textWrap"),"anim")')
    s = once(s, 'setTimeout(function(){this.removeView()}.bind(this),b)',
             'this.cutin71122.read(b)')
    close = cmd + '.hideMultiMiniChara();this.off();this.remove();' + view + '=null;'
    s = once(s, close, 'if(!this.cutin71122.live())return;this.cutin71122.detach();' +
             cmd + '.hideMultiMiniChara();' + view + '=null;')
    # A router teardown is not an animation completion. In particular the
    # bulk view must never build the first reward screen with a cleared model.
    release = data + '=' + mode + '=null;'
    s = once(s, release + view + '&&' + view + '.removeView();x&&x.removeView();',
             'if(' + view + '){' + view + '.cutin71122.detach();' + view + '=null;}' +
             'if(x){x.removeView();x=null;}' + release + '$(a.ready.target).off(".patrol71122");')
    s = once(s, '$(a.ready.target).on("webkitAnimationEnd",',
             '$(a.ready.target).off(".patrol71122").on("webkitAnimationEnd.patrol71122 animationend.patrol71122",')
    guard = 'a.patrolStartResponse=null;a.patrolEndResponse=null;window.isLocal'
    s = once(s, guard, guard.replace('window.isLocal',
             'if((window.__MAGIA_OFFLINE_DOCUMENT__===true||DATA)&&!DATA?.userPatrolResultList?.[0])'
             '{location.replace("#/PatrolTop");return}window.isLocal'.replace('DATA', data)))
    anchor = ';return{needModelIdObj:'
    return once(s, anchor, ';\n' + helper + _VIEW + '\nreturn{needModelIdObj:')


def stage_patrol71122(web):
    helper = Path(__file__).with_suffix('.js').read_text(encoding='utf8')
    for name in ('PatrolResult', 'PatrolLumpResult'):
        script = web / 'js/patrol' / (name + '.js')
        style = web / 'css/patrol' / (name + '.css')
        css, tracks = _styles(style.read_text(encoding='utf8'))
        body = once(helper, '/* PATROL_TRACKS */{}', json.dumps(tracks, separators=(',', ':')))
        js = _script(script.read_text(encoding='utf8'), body, name == 'PatrolLumpResult')
        style.write_text(css, encoding='utf8')
        script.write_text(js, encoding='utf8')
