/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// 第 11 章（CN 第 10 章后篇）27 条 native 的接入验证：
// 1) 目录里这 27 条有 native；2) resolveNativeBattle 能跑出合同回执；
// 3) combat-predict.verify 通过。
// 用法：node tests/chapter11-native.test.js <合并后的 catalog（MCATBIN1）>
const assert = require('node:assert');
const read = require('../tools/read-compact-catalog.js');
const combat = require('../src/combat.js');
const predict = require('../src/combat-predict.js');

const catalogPath = process.argv[2];
if (!catalogPath) { console.log('SKIP chapter11-native (no catalog path)'); process.exit(0); }
const catalog = read(catalogPath);
const IDS = ['10320151','10320152','10320153','10320154','10320155','10320156','10320157','10320158','10320159',
  '10320251','10320252','10320253','10320254','10320255','10320256','10320357',
  '10320451','10320452','10320453','10320454','10320455','10320456','10320457',
  '10330451','10330452','10330453','10330454'];
const PLAYER = { cardId: 20014, pos: 5, hp: 30000, hpStart: 30000, attack: 9000, defence: 9000, align: 'LIGHT', blast: 0, charge: 0, mpup: 0, rateGainMpAtk: 1000, rateGainMpDef: 1000, discType1: 'RANGE_V', discType2: 'RANGE_V', discType3: 'CHARGE' };

let pass = 0, fail = 0;
(async()=>{
for (const id of IDS) {
  const def = catalog.battle.quests[id];
  if (!def || !def.native) { console.log('FAIL  ' + id + '  no-native'); fail++; continue; }
  const input = Object.assign({}, def.native, { playerList: [PLAYER] });
  let result, verify;
  try {
    result = combat.resolveNativeBattle(input);
    verify = predict.verify(Object.assign({}, def.native, { playerList: [PLAYER] }), result);
  } catch (e) { console.log('FAIL  ' + id + '  threw ' + e.message); fail++; continue; }
  const ok = result && (result.result === 'SUCCESSFUL' || result.result === 'FAILED') && verify.ok;
  if (ok) pass++; else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  result=${result.result} turn=${result.totalTurn} kill=${result.killNum} dmg=${verify.totalDamage}${verify.reasons.length ? ' reasons=' + verify.reasons.join('|') : ''}`);
}
console.log(`${pass} passed, ${fail} failed`);
})().catch(e=>{console.error(e);process.exit(1)});
process.exit(fail ? 1 : 0);
