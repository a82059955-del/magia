/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// quest_runner 宿主测试：用序章三场与第 11 章一条，验证 prepare/start/finish 全链；
// 回执必须通过 combat-predict.verify（settlement.js validateResult 的形状级不变量）。
const fs = require('node:fs');
const path = require('node:path');
const combat = require(path.join(__dirname, '..', '..', 'experiments', 'magia-native', 'combat', 'combat.js'));
const predict = require(path.join(__dirname, '..', '..', 'experiments', 'magia-native', 'combat', 'combat-predict.js'));
global.resolveNativeBattle = combat.resolveNativeBattle;
const createQuestRunner = require('./quest_runner.js');

const fixtures = path.join(__dirname, '..', '..', 'experiments', 'magia-native', 'combat', 'fixtures');
const jp = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', '..', 'magia-packs', 'jp-api', 'chapter10-27.json'), 'utf8'));
let pass = 0, fail = 0;
function run(name, input, id) {
  const host = createQuestRunner();
  const scene = host.prepare(input);
  let finished = null;
  const events = {
    finish(report) { finished = report; return Promise.resolve(report); },
    quoteContinue() { throw Error('not used'); },
    confirmContinue() { throw Error('not used'); },
    abandon() { throw Error('not used'); },
    retrySave() { throw Error('not used'); },
  };
  const data = Object.assign({}, input, { webData: { userQuestBattleResultList: [{ id }] } });
  return Promise.resolve(scene.start(data, events)).then(() => {
    // 严格对照：settlement.js validateResult 的形状级不变量（verify 不含会话/奖励计划检查）
    const v = finished ? predict.verify(data, finished, data.victoryRule) : null;
    const ok = finished && (finished.result === 'SUCCESSFUL' || finished.result === 'FAILED') &&
      finished.userQuestBattleResultId === id && v && v.ok;
    if (ok) pass++; else fail++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(16)} result=${finished && finished.result} turn=${finished && finished.totalTurn} kill=${finished && finished.killNum} verify=${v ? (v.ok ? 'ok' : v.reasons.join('|')) : 'no-report'}`);
  }).catch(e => { fail++; console.log('FAIL  ' + name + '  threw ' + e.message); });
}
(async () => {
  for (const n of ['prologueBattle1', 'prologueBattle2', 'prologueBattle3']) {
    const input = JSON.parse(fs.readFileSync(path.join(fixtures, n + '.json'), 'utf8'));
    // 序章战在普通关卡流程里按 QUEST 接入（battleType 由入场回执决定，引擎只看波次/盘池）
    await run(n, input, 'r-' + n);
  }
  const jpInput = jp['10320151'].data;
  const minimalParty = { cardId: 20014, pos: 5, hp: 30000, hpStart: 30000, attack: 9000, defence: 9000, align: 'LIGHT', blast: 0, charge: 0, mpup: 0, rateGainMpAtk: 1000, rateGainMpDef: 1000, discType1: 'RANGE_V', discType2: 'RANGE_V', discType3: 'CHARGE' };
  await run('jp-10320151', Object.assign({}, jpInput, { playerList: [minimalParty] }), 'r-jp1');
  // 特殊胜负规则：入场回执携带 victoryRule（主机 battle.js 随 get() 下发）→ 回合上限存活判胜
  const surviveInput = {
    battleType: 'NO_CONTINUE', scenario: { questType: 'SINGLERAID', limitTurn: 3 },
    victoryRule: { policy: 'survive-turn-limit-v1', turnLimit: 3 },
    playerList: [{ cardId: 1, pos: 5, hp: 2000, attack: 0, defence: 0, align: 'FIRE', blast: 0, charge: 0, mpup: 0, rateGainMpAtk: 1000, rateGainMpDef: 1000, discType1: 'NORMAL' }],
    waveList: [{ enemyList: [{ pos: 2, enemyKey: 's-w0-e0', hp: 999999, hpStart: 999999, attack: 100, defence: 0, align: 'FIRE', ai: 0, discType1: 'NORMAL' }] }],
  };
  await run('survive-rule', surviveInput, 'r-survive');
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
