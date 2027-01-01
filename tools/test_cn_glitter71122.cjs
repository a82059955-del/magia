// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_glitter71122.cjs <staged www/magica>
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(process.argv[2], name), 'utf8')
const drops = '#itemResult.anim .effectWrap .effectGlitter'
const mission = '#missionItemList.canGet .effectWrap .effectGlitter'
const dropAnimation = '.5s .25s alternate both itemGlitterEffect'
const frame = /@-webkit-keyframes itemGlitterEffect\{(?:[^{}]*\{[^{}]*\})+\}/g
const expected = read('css/quest/QuestResult.css').match(frame)
assert.equal(expected?.length, 1)
assert.match(expected[0], /0%\{opacity:0;.*50%\{opacity:1\}to\{opacity:0;/)

for (const [name, root, effects] of [
  ['quest/QuestResult', 'QuestResult', [[drops, dropAnimation],
    ['#ResultWrap ' + mission, '.5s 3s alternate both itemGlitterEffect']]],
  ['patrol/PatrolResult', 'PatrolResult', [[drops, dropAnimation]]],
  ['patrol/PatrolLumpResult', 'PatrolResult', [[drops, dropAnimation]]],
  ['event/dungeon/EventDungeonClearAnimation', 'SectionClearAnimation', [
    ['#resultMissionFrame ' + mission, 'itemGlitterEffect .5s ease .25s 1 alternate;-webkit-animation-fill-mode:both']]]
]) {
  const html = read('template/' + name + '.html')
  const css = read('css/' + name + '.css')
  assert(html.includes('id="' + root + '"'), name)
  assert.equal(html.match(/class="effectGlitter"/g)?.length, effects.length, name)
  assert.equal(css.match(/questresult\/ef_item_glitter\.png/g)?.length, effects.length, name)
  assert(!css.includes('itemEffectEffect'), name)
  assert.deepEqual(css.match(frame), expected, name)
  for (const [selector, animation] of effects)
    assert(css.includes('#' + root + ' ' + selector + '{-webkit-animation:' + animation + '}'), name)
}
console.log('5 chest glitter effects use the shipped keyframes and original delays')
