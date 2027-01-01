# SPDX-License-Identifier: GPL-3.0-only
"""Bind the original chest glitter effect to its keyframes on result pages."""
from pathlib import Path
import re


def stage_glitter71122(web):
    css = Path(web) / 'css'
    # Quest and both patrol pages ship the same effect. The dungeon overlay
    # injects its own stylesheet without loading QuestResult.css.
    frames = re.compile(r'@-webkit-keyframes itemGlitterEffect\{(?:[^{}]*\{[^{}]*\})+\}')
    rule = re.compile(r'(\.effectGlitter\{[^{}]*?animation:[^{}]*?\b)item(?:Effect|Glitter)Effect\b')
    original = None
    updates = {}
    for name, count in (('quest/QuestResult', 2), ('patrol/PatrolResult', 1),
                        ('patrol/PatrolLumpResult', 1), ('event/dungeon/EventDungeonClearAnimation', 1)):
        path = css / (name + '.css')
        source = path.read_text(encoding='utf8')
        fixed, matched = rule.subn(r'\g<1>itemGlitterEffect', source)
        if matched != count or 'itemEffectEffect' in fixed:
            raise ValueError(f'Unexpected chest glitter selectors in {path}')
        keys = frames.findall(source)
        if name == 'quest/QuestResult' and len(keys) == 1:
            original = keys[0]
        if not keys and name == 'event/dungeon/EventDungeonClearAnimation':
            fixed += '\n' + original + '\n'
        elif keys != [original]:
            raise ValueError(f'Unexpected chest glitter keyframes in {path}')
        if fixed != source:
            updates[path] = fixed
    for path, fixed in updates.items():
        path.write_text(fixed, encoding='utf8')
