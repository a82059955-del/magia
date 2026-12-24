/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// combat-predict 主机侧合同测试：三场序章战的原生输入 → 预测回执必须满足
// settlement.js validateResult 的形状级不变量。胜负是随机抽样（盘型随机），只打印。
const fs = require('node:fs');
const path = require('node:path');
const { predict, verify } = require('../src/combat-predict.js');

(async()=>{
const names = ['prologueBattle1', 'prologueBattle2', 'prologueBattle3'];
let pass = 0, fail = 0;
for (const name of names) {
  const native = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name + '.json'), 'utf8'));
  const result = await predict(native);
  const v = verify(native, result);
  const ok = v.ok && result.totalTurn >= 1;
  if (ok) pass++; else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(16)} result=${result.result} turn=${result.totalTurn} wave=${result.totalWave} kill=${result.killNum} dmg=${v.totalDamage}${v.reasons.length ? ' reasons=' + v.reasons.join('|') : ''}`);
}
// 特殊胜负规则：回合上限存活（verify 的胜利条件随 victoryRule 放宽）
const survive = {
  scenario: { limitTurn: 3 },
  victoryRule: { policy: 'survive-turn-limit-v1', turnLimit: 3 },
  playerList: [{ cardId: 1, pos: 1, hp: 2000, attack: 0, defence: 0, align: 'FIRE', blast: 0, charge: 0, mpup: 0, rateGainMpAtk: 1000, rateGainMpDef: 1000, discType1: 'NORMAL' }],
  waveList: [{ enemyList: [{ pos: 2, enemyKey: 's-w0-e0', hp: 999999, hpStart: 999999, attack: 100, defence: 0, align: 'FIRE', ai: 0, discType1: 'NORMAL' }] }],
};
{
  const r = await predict(survive);
  const v = verify(survive, r, survive.victoryRule);
  const ok = v.ok && r.result === 'SUCCESSFUL' && r.totalTurn === 3 && r.killNum === 0;
  if (ok) pass++; else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  surviveRule     result=${r.result} turn=${r.totalTurn} kill=${r.killNum}${v.reasons.length ? ' reasons=' + v.reasons.join('|') : ''}`);
  const vNoRule = verify(survive, r);
  const okNoRule = !vNoRule.ok && vNoRule.reasons.indexOf('incomplete_victory') >= 0;
  if (okNoRule) pass++; else fail++;
  console.log(`${okNoRule ? 'PASS' : 'FAIL'}  surviveStrict   without-rule rejected=${vNoRule.reasons.join('|')}`);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})().catch(e=>{console.error(e);process.exit(1)});
