# SPDX-License-Identifier: GPL-3.0-only
"""Keep the CN event actor path and archived raid controls on mobile."""
from pathlib import Path
from cn_web_v17 import once
from cn_raid7111 import stage_raid7111


# Backbone accepts both #EventName and #/EventName. Read only the first
# component for page checks, keeping the complete fragment as scene owner.
_ROUTE = r'location.hash.replace(/^#\/?/,"")'
_PAGE = _ROUTE + '.split(/[/?]/)[0]'


def _twice(source, before, after):
    if source.count(before) != 2:
        raise ValueError("V71.9 unexpected page guards near " + before)
    return source.replace(before, after)


_TOUCH = """
  // commonEvent plays the CN sound and prevents WebKit's compatibility
  // click on se_tabs, se_decide and se_cancel. Only bridge controls
  // that the archive itself owns, including its click-only party rows.
  // Never promote a locked row, a native link or an unhandled battle.
  function raidTouch719(e) {
    const btn = e.target.closest('#EventSingleRaidSelect #questDetailWrap .missionBtn,'
      + '#EventSingleRaidSelect #questLinkList .quest[data-quest][role=button],'
      + '.raid715 [data-area715][role=button],'
      + '.raid715 [role=button].se_decide,.raid715 [role=button].se_tabs,.raid715 [role=button].se_cancel');
    if (!btn || !root.contains(btn) || btn.closest('[hidden],.linkBtn,[aria-disabled=true]') || e.defaultPrevented) return;
    e.preventDefault();
    if (a.isScrolled() || a.isDoubleTouch() || e.touches.length || e.changedTouches.length !== 1) return;
    btn.click();
  }
  if (a.cgti === 'touchend') root.addEventListener('touchend', raidTouch719, {passive:false});
"""


def stage_raid719(web):
    web = Path(web)
    file = web / 'entry.js'
    body = _twice(file.read_text('utf8'), 'location.hash.slice(2).split(/[/?]/)[0]', _PAGE)
    file.write_text(body, 'utf8')

    file = web / 'js/_common/backboneCommon.js'
    body = once(file.read_text('utf8'), 'location.hash.split(/[/?]/)[1]===name', _PAGE + '===name')
    file.write_text(body, 'utf8')
    for name in ('EventTrainingTop', 'EventTrainingCharaSelect'):
        file = web / 'js/event/training' / (name + '.js')
        check = '!=="' + name + '"'
        body = _twice(file.read_text('utf8'), 'location.hash.split(/[/?]/)[1]' + check, _PAGE + check)
        file.write_text(body, 'utf8')

    # The result and deck guards accept a query, but no path arguments.
    # Leave return tickets and comparisons with an exact saved hash intact.
    for module, page, quote in (
        ('accomplish/EventAccomplishTop', 'EventAccomplishDeck', "'"),
        ('arenaMission/EventArenaMissionResult', 'EventArenaMissionResult', '"'),
        ('arenaranking/view/EventArenaResultView', 'EventArenaRankingResult', '"'),
    ):
        file = web / 'js/event' / (module + '.js')
        check = f'.split({quote}?{quote})[0]==={quote}'
        body = once(file.read_text('utf8'), 'location.hash' + check + '#/' + page + quote,
                    _ROUTE + check + page + quote)
        file.write_text(body, 'utf8')

    file = web / 'js/_common/ajaxControl.js'
    body = once(file.read_text('utf8'), 'location.hash.indexOf("#/EventDailyTowerTop/")===0',
                _ROUTE + '.indexOf("EventDailyTowerTop/")===0')
    file.write_text(body, 'utf8')

    file = web / 'js/event/singleraid/EventSingleRaidTop.js'
    body = once(file.read_text('utf8'), '-1 < location.hash.indexOf("#/EventSingleRaidTop")',
                _PAGE + '==="EventSingleRaidTop"')
    body = once(body, '  root.appendChild(shell);', '  root.appendChild(shell);' + _TOUCH)
    body = once(body, '  return {disconnect:function(){\n    observer.disconnect();',
                "  return {disconnect:function(){\n    root.removeEventListener('touchend', raidTouch719);\n    observer.disconnect();")
    file.write_text(body, 'utf8')
    stage_raid7111(web)
