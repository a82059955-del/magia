/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// 主机侧参考预测器：用 combat.js 对原生输入做结算预测，并校验原生回执的合同。
// 注意：战斗盘型与 AI 随机由原生引擎自持，预测与回执的 totalDamage 允许差异；
// 本模块只校验 settlement.js validateResult 的形状级不变量，绝不虚构战斗结果。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./combat.js'));
  else root.MagiaOfflineCombatPredict = factory(root.MagiaOfflineCombat);
}(this, function (combat) {
  function integer(n) { return Number.isInteger(n) && n >= 0; }

  // 预测：native input（battle.js 构建的原生输入）→ combat.js 结算回执
  function predict(nativeInput) {
    return combat.resolveNativeBattle(nativeInput);
  }

  // 合同校验（settlement.js validateResult 的形状级不变量；不含会话/奖励计划相关的检查）
  // victoryRule：{policy, turnLimit}（survive-turn-limit-v1 / rebel1065-turn-or-elimination-v1 / bell1061-three-or-elimination-v1）
  function verify(native, result, victoryRule) {
    const reasons = [];
    function bad(reason) { reasons.push(reason); }
    if (!result || (result.result !== 'SUCCESSFUL' && result.result !== 'FAILED')) bad('unsupported_native_result');
    else if (result.result === 'SUCCESSFUL' && result.failedType !== 'NONE') bad('success_with_failure_type');
    else if (result.result === 'FAILED' && ['RETIRE', 'GIVEUP', 'GAMEOVER'].indexOf(result.failedType) < 0) bad('unsupported_failure_type');
    ['totalWave', 'totalTurn', 'continueNum', 'clearTime', 'killNum', 'deadNum'].forEach(function (k) {
      if (!integer(result[k])) bad('invalid_result_' + k);
    });
    if (!Array.isArray(native.waveList) || !native.waveList.length) bad('empty_native_waves');
    if (!Array.isArray(result.waveList) || result.waveList.length > native.waveList.length || result.totalWave !== result.waveList.length) bad('invalid_result_waves');
    var total = 0;
    result.waveList.forEach(function (w) {
      if (!integer(w.totalDamage) || !integer(w.mostDamage)) bad('invalid_wave_damage');
      else if (w.mostDamage > w.totalDamage) bad('invalid_wave_damage');
      total += w.totalDamage;
    });
    // enemyCount（settlement.js 37-47）：部位（posBody>0 且≠自身）不是独立击杀，不计入 requiredKills
    var enemies = 0;
    native.waveList.forEach(function (w) {
      (w.enemyList || []).forEach(function (e) {
        if (e.posBody && e.posBody !== e.pos) {
          var body = (w.enemyList || []).find(function (b) { return b.pos === e.posBody; });
          if (e.hp !== 0 || e.hpStart !== 0 || !body || !(body.hp > 0) || (body.posBody && body.posBody !== body.pos)) bad('invalid_enemy_body_link');
          return;
        }
        enemies++;
      });
    });
    var requiredKills = enemies;
    var rule = victoryRule || null;
    var limit = (rule && rule.turnLimit) || (native.scenario && native.scenario.limitTurn) || 99;
    var policy = rule && rule.policy;
    var survivePolicy = policy === 'survive-turn-limit-v1' || policy === 'rebel1065-turn-or-elimination-v1';
    if (result.result === 'SUCCESSFUL') {
      if (result.totalTurn > limit) bad('invalid_survival_turn_count');
      var survived = result.totalTurn === limit && (result.playerList || []).some(function (r) { return r.hpRemain > 0; });
      var cleared = result.totalWave === native.waveList.length && result.killNum >= requiredKills;
      if (!cleared && !(survivePolicy && survived)) bad('incomplete_victory');
    }
    if (!Array.isArray(result.playerList) || result.playerList.length !== native.playerList.length) bad('invalid_result_players');
    var seen = {}, dead = 0;
    (result.playerList || []).forEach(function (row) {
      var key = row.cardId + ':' + row.pos;
      if (seen[key]) { bad('duplicate_result_player'); return; }
      seen[key] = true;
      var original = (native.playerList || []).find(function (p) { return p.pos === row.pos; });
      if (!original || row.cardId !== original.cardId || !integer(row.hp) || row.hp !== original.hp || !integer(row.hpRemain) || row.hpRemain > row.hp) bad('mismatched_result_player');
      if (!integer(row.mpRemain)) bad('invalid_mp_remain');
      if (row.hpRemain === 0) dead++;
      ['attack', 'defence', 'blast', 'charge', 'mpup', 'rateGainMpAtk', 'rateGainMpDef'].forEach(function (k) {
        if (row[k] !== original[k]) bad('mismatched_result_stat_' + k);
      });
    });
    if (result.deadNum < dead) bad('inconsistent_dead_count');
    if (Array.isArray(result.enemyList)) {
      var keys = {};
      native.waveList.forEach(function (w, wi) {
        (w.enemyList || []).forEach(function (e, ei) {
          keys[e.enemyKey || ('w' + wi + '-e' + ei)] = e;
        });
      });
      result.enemyList.forEach(function (e) {
        var orig = e && typeof e.enemyKey === 'string' ? keys[e.enemyKey] : null;
        if (!orig || !integer(e.hpRemain) || e.hpRemain < 0) bad('foreign_or_invalid_enemy');
        // settlement 的 hpRemain≤hpStart 校验只作用于 nanoha 的无部位波次；部位（posBody>0）
        // 的 hpStart 为 0、HP 运行时派生。CN 数据里 Boss 本体也可能 hpStart=0（真实 HP 在 hp），
        // 边界取 (hpStart||hp)。
        else if (!(orig.posBody > 0) && e.hpRemain > (orig.hpStart || orig.hp)) bad('foreign_or_invalid_enemy');
        else if (orig.posBody > 0) {
          var body = (native.waveList[0] && native.waveList[0].enemyList || []).find(function (b) { return b.pos === orig.posBody; });
          if (body && e.hpRemain > (body.hpStart || body.hp)) bad('foreign_or_invalid_enemy');
        }
      });
    }
    return { ok: reasons.length === 0, reasons, totalDamage: total };
  }

  return { predict, verify };
}));
