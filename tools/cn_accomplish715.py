# SPDX-License-Identifier: GPL-3.0-only
"""Repair the historical ACCOMPLISH deck using the original formation view."""
from pathlib import Path

from cn_web_v17 import once


def stage_accomplish715(web):
    web = Path(web)
    path = web / 'template/event/accomplish/EventAccomplishDeck.html'
    source = path.read_text(encoding='utf8')
    # The team preview has a local cardModel. The separate roster gauge only
    # receives {model: c} from EventAccomplishDeck.T (including revive ticks).
    # Use the client's working DeckFormation gauge calculation, keeping the
    # historical event's own death/MP/DP rules and both cards' real bonuses.
    start = source.index('id="gaugeTemp"')
    gauge = source[start:source.index('</script>', start)]
    if gauge.count('cardModel.composeAttribute.composed.HP') != 4:
        raise ValueError('Unknown historical formation gauge')
    fixed = gauge.replace('cardModel.composeAttribute.composed.HP', 'model.composeAttribute.composed.HP')
    ordinary = (web / 'template/formation/DeckFormation.html').read_text(encoding='utf8')
    formula = fixed.split('var hpGauge', 1)[1].split('%', 1)[0].strip()
    if formula not in ordinary or 'cardModel' in fixed:
        raise ValueError('Formation gauges diverged')
    path.write_text(once(source, gauge, fixed), encoding='utf8')
