/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// combat-predict 主机侧合同测试：三场序章战的原生输入 → 预测回执必须满足
// settlement.js validateResult 的形状级不变量。胜负是随机抽样（盘型随机），只打印。
const fs = require('node:fs');
const path = require('node:path');
const { predict, verify } = require('./combat-predict.js');

const names = ['prologueBattle1', 'prologueBattle2', 'prologueBattle3'];
let pass = 0, fail = 0;
for (const name of names) {
  const native = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name + '.json'), 'utf8'));
  const result = predict(native);
  const v = verify(native, result);
  const ok = v.ok && result.totalTurn >= 1;
  if (ok) pass++; else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(16)} result=${result.result} turn=${result.totalTurn} wave=${result.totalWave} kill=${result.killNum} dmg=${v.totalDamage}${v.reasons.length ? ' reasons=' + v.reasons.join('|') : ''}`);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
