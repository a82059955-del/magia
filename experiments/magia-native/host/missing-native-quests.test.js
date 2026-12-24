/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// 27 条无原生配置记录的准入测试：
// - 未合并的目录：准入必须干净拒绝 quest_native_data_not_available（此前 undefined 穿透崩溃）。
// - 已合并的目录（tools/jp-chapter11-native.js 的产物）：27 条必须有 native。
// 用法：node tests/missing-native-quests.test.js <catalog 文件（MCATBIN1）>
// 无参数时跳过（portable 环境没有目录文件）。
const assert = require('node:assert');
const path = require('node:path');

const catalogPath = process.argv[2];
if (!catalogPath) {
  console.log('SKIP missing-native-quests (no catalog path)');
  process.exit(0);
}
const read = require('../tools/read-compact-catalog.js');
const battle = require('../src/battle.js');
const catalog = read(catalogPath);

const MISSING = [
  // 103201 やちよの家・いろはの部屋（9）
  '10320151', '10320152', '10320153', '10320154', '10320155', '10320156', '10320157', '10320158', '10320159',
  // 103202 海（6）
  '10320251', '10320252', '10320253', '10320254', '10320255', '10320256',
  // 103203 果てなしのミラーズ（1）
  '10320357',
  // 103204 自動浄化システム・コア（7）
  '10320451', '10320452', '10320453', '10320454', '10320455', '10320456', '10320457',
  // 103304 北養区・森（4）
  '10330451', '10330452', '10330453', '10330454',
];
let pass = 0, fail = 0;
const merged = MISSING.every(function (id) { return catalog.battle.quests[id] && catalog.battle.quests[id].native; });
(async()=>{
for (const id of MISSING) {
  const def = catalog.battle.quests[id];
  const q = catalog.tables.questBattle[id];
  if (!def || !q) { console.log('MISSING_INPUT ' + id); fail++; continue; }
  if (merged) {
    // 已合并：native 必须存在且可跑结算合同
    const input = Object.assign({}, def.native, { playerList: [{ cardId: 20014, pos: 5, hp: 30000, attack: 9000, defence: 9000, align: 'LIGHT', blast: 0, charge: 0, mpup: 0, rateGainMpAtk: 1000, rateGainMpDef: 1000, discType1: 'RANGE_V', discType2: 'RANGE_V', discType3: 'CHARGE' }] });
    const result = await require('../src/combat.js').resolveNativeBattle(input);
    const ok = result && (result.result === 'SUCCESSFUL' || result.result === 'FAILED');
    if (ok) pass++; else fail++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  native-merged result=${result && result.result}`);
    continue;
  }
  let err = null;
  try {
    battle.build({}, catalog, { questBattleId: Number(id), deckType: 1 }, 'r-' + id, 0, 0, 0, {});
  } catch (e) { err = e; }
  const ok = err && err.message === 'quest_native_data_not_available';
  if (ok) pass++; else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  ${err ? err.message : 'no-rejection'}`);
}
console.log(`${pass} passed, ${fail} failed`);
})().catch(e=>{console.error(e);process.exit(1)});
process.exit(fail ? 1 : 0);
