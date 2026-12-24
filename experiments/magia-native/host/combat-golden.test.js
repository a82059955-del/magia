/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// Golden tests for combat.js: the original CN QbUnitTest fixtures (7 damage
// + 2 MP + 2 mechanics + element matrix) plus engine self-checks derived
// from the CN iOS 2.2.1 / US 1.0.0 / 1.2.0 binaries. No API calls.
// golden.test.cjs —— 国服原厂 QbUnitTest 金标准（7 伤害 + 2 MP + 2 机制 + 元素矩阵）
// 伤害断言直接从 fixture JSON 解析（CONDITION_GOOD 不再硬编码）。
'use strict';
const fs = require('fs');
const path = require('path');
const { calcDamage, calcMpGain, getAttackGainMp, adjustAddedMp, calcChargeComboValue, checkChainCombo, applyChain, resolveProvoke, resolveAttackTarget, targetShape, resolveAttack, resolveBattle, resolveTurn, resolveQuest, resolveProtect, resolveMagia, dotDamage, resolveConnect, resolveStatusTurn, resolveNativeBattle, linkBossParts, parseMagia, isDead, applyDamage, isEliminated, discName, discToType, drawDiscs, aiTarget, hitRate, alignmentRate, DISC, isImmobile } = require('../src/combat.js');

(async()=>{
const FIX = path.join(__dirname, 'fixtures');
function loadFixture(file) {
  return JSON.parse(fs.readFileSync(path.join(FIX, file + '.json'), 'utf-8'));
}

// fixture 文件名 → 测试名 + 期望伤害 + 盘种/蓄力（盘种来自各 prepExecute 的 entryTicketByAttack）
const DAMAGE_CASES = [
  { file: 'json_df8f2d', name: 'DamageUp',       base: 1200, disc: 'NORMAL' },
  { file: 'json_e09327', name: 'WeakWater',      base: 2000, disc: 'NORMAL' },
  { file: 'json_dfd756', name: 'WeakBlast',      base: 2400, disc: 'BLAST_H' },
  { file: 'json_e0ab88', name: 'WeakChargeDone', base: 2800, disc: 'NORMAL', chargeCount: 1 },
  { file: 'json_dfed6f', name: 'DebuffCharging', base: 800,  disc: 'CHARGE' },
  { file: 'json_e081f6', name: 'BuffCharging',   base: 1200, disc: 'CHARGE' },
  { file: 'json_e0158a', name: 'BuffDoppel',     base: 1200, disc: 'NORMAL', isDoppel: true },  // BUFF/DOPPEL 仅 Doppel 攻击生效
];

// 从 fixture 解析战斗状态（两遍：先探测弱化(异常状态)，再汇总增伤）
function parseFixtureState(obj) {
  const player = obj.playerList[0];
  const enemy = obj.waveList[0].enemyList[0];
  const state = {
    attack: player.attack, defence: enemy.defence || 0,
    align: player.align, targetAlign: enemy.align,
    damageUp: 0, damageDown: 0, doppelUp: 0, weakWater: 0, weakBlast: 0, weakCharge: 0,
  };
  // 第一遍：目标是否挂了弱化(异常状态)
  let targetBad = false;
  for (const a of obj.artList || []) {
    if (a.sub === 'WEAK_WATER' || a.sub === 'WEAK_BLAST' || a.sub === 'WEAK_CHARGE_DONE') targetBad = true;
  }
  // 第二遍：汇总效果
  for (const a of obj.artList || []) {
    const code = a.code, sub = a.sub, eff = a.effect || 0;
    if (sub === 'DAMAGE_UP') {
      if (code === 'CONDITION_GOOD') { if (!targetBad) state.damageUp += eff; }   // 目标无异常才生效
      else state.damageUp += eff;                                                 // BUFF 无条件
    } else if (sub === 'DAMAGE_DOWN') state.damageDown += eff;
    else if (sub === 'WEAK_WATER') state.weakWater = -eff;
    else if (sub === 'WEAK_BLAST') state.weakBlast = -eff;
    else if (sub === 'WEAK_CHARGE_DONE') state.weakCharge = -eff;
    else if (sub === 'CHARGING') { code === 'DEBUFF' ? state.damageDown += eff : state.damageUp += eff; }
    else if (sub === 'DOPPEL') state.doppelUp += eff;
  }
  return state;
}

let pass = 0, fail = 0;
for (const c of DAMAGE_CASES) {
  const obj = loadFixture(c.file);
  const s = Object.assign(parseFixtureState(obj), { disc: c.disc, chargeCount: c.chargeCount || 0, arena: 0, orderIndex: 0, isDoppel: !!c.isDoppel });
  const exact = calcDamage({ ...s, rand: 0.05 });
  const lo = calcDamage({ ...s, rand: 0.099999 });
  const hi = calcDamage({ ...s, rand: 0.0 });
  const wantLo = Math.round(c.base * 0.95), wantHi = Math.round(c.base * 1.05);
  const ok = exact === c.base && lo >= wantLo && hi <= wantHi;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name.padEnd(16)} exact=${exact}(want ${c.base})  range=[${lo},${hi}]  up=${s.damageUp} down=${s.damageDown} weakW=${s.weakWater} weakB=${s.weakBlast} weakC=${s.weakCharge}`);
}

// ── 2 个 MP 断言 ──
{
  const gain = calcMpGain({ discType: DISC.BLAST_H, order: 2, blastExtraMp: 100 });
  const ok = gain === 100; ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  MpPlusBlast     mpGain=${gain} (want 100)`);
}
{
  const base = getAttackGainMp(DISC.CHARGE, 2, false);
  const gain = adjustAddedMp(base, 1.0, 100);
  const mp = 1000 + gain;
  const ok = mp === 1044; ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  BuffGaugeMpOver100  mp=${mp} (want 1044)`);
}

// ── ChargeCombo / IgnoreProvoke ──
{
  // 3 张 Charge 盘(5) → 连锁类型 5 → chargeComboValue = C_COMBO_PLUS(1) + 2 = 3
  const chain = applyChain({ discTypes: [5, 5, 5], cComboPlusLevel: 1 });
  const ok = chain.chainType === 5 && chain.chargeComboValue === 3 && chain.chargeComboValue > 2;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ChargeCombo      chainType=${chain.chainType} combo=${chain.chargeComboValue} (want chain=5, combo=3>2)`);
}
// applyChain 连锁效果自检（Accele +200MP / Blast 计数 / 无链）
{
  const accele = applyChain({ discTypes: [4, 4, 4], cComboPlusLevel: 0 });
  const blast = applyChain({ discTypes: [2, 2, 2], cComboPlusLevel: 0 });
  const none = applyChain({ discTypes: [1, 2, 3], cComboPlusLevel: 0 });
  const ok = accele.acceleChain && accele.mpGainAll === 200 && blast.blastChain && none.chainType === 0;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  applyChain      accele(+200MP)=${accele.mpGainAll} blast=${blast.blastChain} none=${none.chainType}`);
}
{
  const provoker = { id: 2, hasProvoke: true };
  const attacker = { id: 1, lockOnTarget: { id: 3 } };
  const camp = { enemies: [provoker, { id: 3 }] };
  const r1 = resolveAttackTarget({ attacker, camp, hasIgnoreProvoke: true });
  const ok1 = r1.target === attacker.lockOnTarget && r1.provokeUnit === null;
  const r2 = resolveAttackTarget({ attacker, camp, hasIgnoreProvoke: false });
  const ok2 = r2.target === provoker && r2.provokeUnit === provoker;
  const ok = ok1 && ok2;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  IgnoreProvoke    ignore→provoke=null(${ok1})  provoke→target=provoker(${ok2})`);
}

// ── 元素克制矩阵自检 ──
{
  const checks = [['FIRE','TIMBER',1.5],['WATER','FIRE',1.5],['TIMBER','WATER',1.5],['LIGHT','DARK',1.5],['DARK','LIGHT',1.5],['FIRE','WATER',0.5]];
  let ok = true;
  for (const [a, d, want] of checks) if (Math.abs(alignmentRate(a, d) - want) > 1e-9) ok = false;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ElementMatrix   火木水光暗 1.5/0.5`);
}

// ── 3x3 站位范围形状自检（getTargetWidth/Height/Cross/All）──
{
  const units = [1,2,3,4,5,6,7,8,9].map(pos => ({ pos }));
  const ids = (arr) => arr.map(u => u.pos).sort().join(',');
  let ok = true;
  const expect = {
    ROW:   { pos: 5, want: '4,5,6' },   // 中排
    COL:   { pos: 5, want: '2,5,8' },   // 中列
    CROSS: { pos: 5, want: '2,4,5,6,8' },// 十字
    ALL:   { pos: 1, want: '1,2,3,4,5,6,7,8,9' },
    SINGLE:{ pos: 5, want: '5' },
  };
  for (const [shape, c] of Object.entries(expect)) {
    if (ids(targetShape(units, c.pos, shape)) !== c.want) { ok = false; console.log(`  ${shape}: ${ids(targetShape(units, c.pos, shape))} != ${c.want}`); }
  }
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  RangeShape      横排/纵排/十字/全体/单体`);
}

// ── 一次攻击完整结算（垂直切片：WeakWater 场景，敌人 hp=400 被 2000 击杀）──
{
  const attacker = { attack: 1000, align: 'WATER' };
  const enemies = [{ pos: 5, hp: 400, defence: 0, align: 'WATER' }];
  const r = resolveAttack({ attacker, enemies, disc: 'NORMAL', effects: { weakWater: -1000 }, rand: 0.05 });
  const ok = r.damage === 2000 && r.dealt === 400 && r.killed && r.win;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ResolveAttack   damage=${r.damage} dealt=${r.dealt} killed=${r.killed} win=${r.win}`);
}

// ── 完整回执（resolveBattle：吃输入 → 吐 settlement 结果）──
{
  const player = { attack: 1000, align: 'WATER', hp: 42550, maxHp: 42550, mp: 0 };
  const wave = { enemyList: [{ pos: 5, hp: 400, defence: 0, align: 'WATER', enemyKey: 'w0-e0' }] };
  const res = resolveBattle({ player, wave, disc: 'NORMAL', effects: { weakWater: -1000 }, rand: 0.05 });
  const ok = res.result === 'SUCCESSFUL' && res.killNum === 1 && res.waveList[0].totalDamage === 2000 && res.rateHp === 100 && res.enemyList[0].hpRemain === 0;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ResolveBattle   result=${res.result} killNum=${res.killNum} totalDamage=${res.waveList[0].totalDamage} rateHp=${res.rateHp}`);
}

// ── 多回合完整战斗（resolveQuest：敌方 AI 反击 + 回合上限）──
{
  const players = [{ attack: 1000, hp: 10000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 0 }];
  const wave = { enemyList: [{ pos: 5, hpStart: 2000, hp: 2000, attack: 500, defence: 0, align: 'FIRE', enemyKey: 'w0-e0' }] };
  const res = await resolveQuest({ players, waves: [wave], discs: ['NORMAL'], effects: {}, turnLimit: 99, rand: 0.05 });
  const ok = res.result === 'SUCCESSFUL' && res.totalTurn === 2 && res.killNum === 1 && res.waveList[0].totalDamage === 2000 && res.rateHp === 95;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ResolveQuest    result=${res.result} turn=${res.totalTurn} killNum=${res.killNum} totalDamage=${res.waveList[0].totalDamage} rateHp=${res.rateHp}`);
}

// ── 多波次（resolveQuest：两波，逐波出 waveList）──
{
  const players = [{ attack: 1000, hp: 100000, maxHp: 100000, defence: 0, align: 'FIRE', mp: 0 }];
  const w1 = { enemyList: [{ pos: 5, hpStart: 1000, hp: 1000, attack: 100, defence: 0, align: 'FIRE', enemyKey: 'w0-e0' }] };
  const w2 = { enemyList: [{ pos: 5, hpStart: 2000, hp: 2000, attack: 100, defence: 0, align: 'FIRE', enemyKey: 'w1-e0' }] };
  const res = await resolveQuest({ players, waves: [w1, w2], discs: ['NORMAL'], effects: {}, turnLimit: 99, rand: 0.05 });
  const ok = res.result === 'SUCCESSFUL' && res.totalWave === 2 && res.totalTurn === 3 && res.killNum === 2 && res.waveList.length === 2 && res.waveList[0].totalDamage === 1000 && res.waveList[1].totalDamage === 2000;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  MultiWave       result=${res.result} wave=${res.totalWave} turn=${res.totalTurn} killNum=${res.killNum} waveList=${JSON.stringify(res.waveList)}`);
}

// ── 保护(protect)机制：攻击被保护目标时改打保护者 ──
{
  const protector = { pos: 4, hp: 1000, protectTarget: null };
  const target = { pos: 5, hp: 100 };
  protector.protectTarget = target;
  const units = [protector, target];
  const r1 = resolveProtect(target, units);   // 目标被保护 → 改打保护者
  const r2 = resolveProtect(protector, units); // 保护者自身不是保护目标 → 保持
  const ok = r1 === protector && r2 === protector;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  Protect         target→protector(${r1 === protector})  self→self(${r2 === protector})`);
}

// ── Magia 结算：消耗 MP + 按 art 效果造成伤害 ──
{
  const attacker = { attack: 1000, mp: 1000, align: 'FIRE' };
  const enemies = [{ pos: 5, hp: 3000, defence: 0, align: 'FIRE' }];
  const r = resolveMagia({ attacker, enemies, magiaEffect: 3000, mpCost: 1000, rand: 0.05 });
  const ok = r.ok && r.damage === 3000 && r.mp === 0 && r.killed && r.win;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  Magia           damage=${r.damage} mp=${r.mp} killed=${r.killed} win=${r.win}`);
  // 结算合同（offline/src/settlement.js validateResult）：结果行回显输入属性；胜负=全部波次+全部击杀
  const q = await resolveNativeBattle({
    scenario: { limitTurn: 99 },
    playerList: [{ cardId: 20014, pos: 5, hp: 5000, attack: 4800, defence: 3800, align: 'LIGHT', blast: 0, charge: 0, mpup: 0, rateGainMpAtk: 1000, rateGainMpDef: 1000, discType1: 'RANGE_V', discType2: 'RANGE_V', discType3: 'RANGE_V' }],
    waveList: [{ enemyList: [{ pos: 2, enemyKey: 'q1-w0-e0', hp: 100, attack: 0, defence: 0, align: 'LIGHT', ai: 0, discType1: 'NORMAL' }] }],
  });
  const row = q.playerList[0];
  const okRow = q.result === 'SUCCESSFUL' && q.totalWave === 1 && q.killNum === 1 && q.totalTurn === 1 &&
    row.cardId === 20014 && row.pos === 5 && row.hp === 5000 && row.hpRemain <= 5000 &&
    row.attack === 4800 && row.defence === 3800 && row.blast === 0 && row.charge === 0 && row.mpup === 0 &&
    row.rateGainMpAtk === 1000 && row.rateGainMpDef === 1000 &&
    q.waveList.length === 1 && q.waveList[0].mostDamage <= q.waveList[0].totalDamage &&
    q.enemyList.length === 1 && q.enemyList[0].enemyKey === 'q1-w0-e0' && q.enemyList[0].hpRemain === 0;
  okRow ? pass++ : fail++;
  console.log(`${okRow ? 'PASS' : 'FAIL'}  SettleContract  result=${q.result} kill=${q.killNum} hpRemain=${row.hpRemain} failedType=${q.failedType}`);
  // 敌方 tickets 先定后打：首个击杀不改变后续敌方已定目标（resolveBattle 契约）
  const tkPlayers = [{ hp: 100, attack: 0, defence: 0, align: 'FIRE', pos: 1 }, { hp: 10, attack: 0, defence: 0, align: 'FIRE', pos: 2 }, { hp: 100, attack: 0, defence: 0, align: 'FIRE', pos: 3 }];
  const tkEnemies = [
    { pos: 4, hp: 99999, attack: 100, defence: 0, align: 'FIRE', ai: 3, discPool: [1], mp: 0 },
    { pos: 5, hp: 99999, attack: 100, defence: 0, align: 'FIRE', ai: 3, discPool: [1], mp: 0 },
  ];
  resolveTurn({ players: tkPlayers, enemies: tkEnemies, discPool: [], discs: ['NORMAL', 'NORMAL', 'NORMAL'], rand: 0.05, aiOpts: { rand100: 0, randPick: 0 } });
  const tkOk = tkPlayers[0].hp === 0 && tkPlayers[1].hp === 10 && tkPlayers[2].hp === 100; // 两个敌人先定同目标 pos1，pos1 死后第二发不改目标
  tkOk ? pass++ : fail++;
  console.log(`${tkOk ? 'PASS' : 'FAIL'}  EnemyTickets    hp=${tkPlayers.map(p => p.hp).join('/')} (want 0/10/100)`);
  // 苏生记忆：持有 RESURRECT 的玩家死亡时以 round(maxHp×effect/1000) 复活（一次性）
  const rsPlayer = { hp: 100, maxHp: 1000, attack: 0, defence: 0, align: 'FIRE', pos: 1, resurrect: 500 };
  const rsEnemy = { pos: 2, hp: 99999, attack: 100, defence: 0, align: 'FIRE', ai: 0, discPool: [1], mp: 0 };
  const rs = resolveTurn({ players: [rsPlayer], enemies: [rsEnemy], discPool: [], discs: [], rand: 0.05, aiOpts: { rand100: 0, randPick: 0 } });
  const rsOk = rs.deadNum === 1 && rsPlayer.hp === 500 && rsPlayer.resurrect === 0; // 死了 1 次，复活到 50% = 500
  rsOk ? pass++ : fail++;
  console.log(`${rsOk ? 'PASS' : 'FAIL'}  Resurrect       hp=${rsPlayer.hp}(want500) deadNum=${rs.deadNum} left=${rsPlayer.resurrect}`);
  // 敌方 Magia：magiaId → parseMagia → MP 攒满（≥1000）后释放（敌方也走 parseMagia/parseDoppel）
  const enMagia = parseMagia([{ magiaId: 9001, artList: [555] }], 9001, [{ artId: 555, code: 'ATTACK', target: 'ALL', effect: 3000 }]);
  const emPlayer = { hp: 5000, attack: 0, defence: 0, align: 'FIRE', pos: 1, rateGainMpAtk: 1.0, rateGainMpDef: 1.0 };
  const emEnemy = { pos: 2, hp: 99999, attack: 1000, defence: 0, align: 'FIRE', ai: 0, discPool: [1], mp: 1000, magia: enMagia, rateGainMpAtk: 1.0, rateGainMpDef: 1.0 };
  resolveTurn({ players: [emPlayer], enemies: [emEnemy], discPool: [], discs: [], rand: 0.05, aiOpts: { rand100: 0, randPick: 0 } });
  const emOk = emPlayer.hp === 2000 && emEnemy.mp === 0; // 3000 伤害（1000 攻×300%），MP 1000→0
  emOk ? pass++ : fail++;
  console.log(`${emOk ? 'PASS' : 'FAIL'}  EnemyMagia      hp=${emPlayer.hp}(want2000) mp=${emEnemy.mp}(want0)`);
  // onTurn 钩子（交互战斗）：每回合按 UI 所选盘结算（此处固定 3 张 NORMAL）
  const ot = await resolveNativeBattle({
    scenario: { limitTurn: 99 },
    playerList: [{ cardId: 1, pos: 5, hp: 5000, attack: 1000, defence: 0, align: 'FIRE', blast: 0, charge: 0, mpup: 0, rateGainMpAtk: 1000, rateGainMpDef: 1000, discType1: 'NORMAL', discType2: 'NORMAL', discType3: 'NORMAL' }],
    waveList: [{ enemyList: [{ pos: 2, enemyKey: 'ot-w0-e0', hp: 5000, attack: 0, defence: 0, align: 'FIRE', ai: 0, discType1: 'NORMAL' }] }],
    onTurn: async (state) => ['NORMAL', 'NORMAL', 'NORMAL'],
  });
  const otOk = ot.result === 'SUCCESSFUL' && ot.totalTurn === 2 && ot.killNum === 1 && ot.waveList[0].totalDamage === 5000;
  otOk ? pass++ : fail++;
  console.log(`${otOk ? 'PASS' : 'FAIL'}  OnTurnHook      result=${ot.result} turn=${ot.totalTurn} dmg=${ot.waveList[0].totalDamage} (want SUCCESSFUL/2/5000)`);
  // 目标锁定：onTurn 返回 {discs, target} → 伤害集中到锁定敌人（第 2 回合末 pos3 已掉 3000、pos1 无损）
  let lockMid = null;
  const lock = await resolveNativeBattle({
    scenario: { limitTurn: 99 },
    playerList: [{ cardId: 1, pos: 5, hp: 5000, attack: 1000, defence: 0, align: 'FIRE', blast: 0, charge: 0, mpup: 0, rateGainMpAtk: 1000, rateGainMpDef: 1000, discType1: 'NORMAL', discType2: 'NORMAL', discType3: 'NORMAL' }],
    waveList: [{ enemyList: [
      { pos: 1, enemyKey: 'l-w0-e0', hp: 5000, attack: 0, defence: 0, align: 'FIRE', ai: 0, discType1: 'NORMAL' },
      { pos: 3, enemyKey: 'l-w0-e1', hp: 5000, attack: 0, defence: 0, align: 'FIRE', ai: 0, discType1: 'NORMAL' },
    ] }],
    onTurn: async (state) => {
      if (state.turn === 2) lockMid = state.enemies.map(e => e.hp);
      return { discs: ['NORMAL', 'NORMAL', 'NORMAL'], target: 3 };
    },
  });
  const lockOk = lock.result === 'SUCCESSFUL' && lock.killNum === 2 &&
    lockMid && lockMid[0] === 5000 && lockMid[1] === 2000;
  lockOk ? pass++ : fail++;
  console.log(`${lockOk ? 'PASS' : 'FAIL'}  TargetLock      mid=${lockMid ? lockMid.join('/') : '?'} (want 5000/2000) kill=${lock.killNum}`);
  // 特殊胜负规则（settlement.js victoryRule）：回合上限存活即胜（survive / rebel）
  const survBase = {
    players: [{ hp: 2000, attack: 0, defence: 0, align: 'FIRE', pos: 1, cardId: 1, rateGainMpAtk: 1, rateGainMpDef: 1 }],
    waves: [{ enemyList: [{ pos: 2, hp: 999999, attack: 100, defence: 0, align: 'FIRE', enemyKey: 'e0', ai: 0, discPool: [1], mp: 0, rateGainMpAtk: 1, rateGainMpDef: 1 }] }],
    discPool: [], discs: ['NORMAL', 'NORMAL', 'NORMAL'], rand: 0.05,
  };
  const surv = await resolveQuest(Object.assign(JSON.parse(JSON.stringify(survBase)), { victoryRule: { policy: 'survive-turn-limit-v1', turnLimit: 3 } }));
  const survOk = surv.result === 'SUCCESSFUL' && surv.totalTurn === 3 && surv.totalWave === 1 && surv.killNum === 0;
  survOk ? pass++ : fail++;
  console.log(`${survOk ? 'PASS' : 'FAIL'}  SurviveRule     result=${surv.result} turn=${surv.totalTurn} kill=${surv.killNum} (want SUCCESSFUL/3/0)`);
  const reb = await resolveQuest(Object.assign(JSON.parse(JSON.stringify(survBase)), { victoryRule: { policy: 'rebel1065-turn-or-elimination-v1', turnLimit: 3 } }));
  const rebOk = reb.result === 'SUCCESSFUL' && reb.totalTurn === 3 && reb.failedType === 'NONE';
  rebOk ? pass++ : fail++;
  console.log(`${rebOk ? 'PASS' : 'FAIL'}  RebelRule       result=${reb.result} turn=${reb.totalTurn} (want SUCCESSFUL/3)`);
  const survLose = await resolveQuest(Object.assign(JSON.parse(JSON.stringify(survBase)), { victoryRule: { policy: 'survive-turn-limit-v1', turnLimit: 3 }, players: [{ hp: 10, attack: 0, defence: 0, align: 'FIRE', pos: 1, cardId: 1, rateGainMpAtk: 1, rateGainMpDef: 1 }], waves: [{ enemyList: [{ pos: 2, hp: 999999, attack: 100, defence: 0, align: 'FIRE', enemyKey: 'e0', ai: 0, discPool: [1], mp: 0, rateGainMpAtk: 1, rateGainMpDef: 1 }] }] }));
  const survLoseOk = survLose.result === 'FAILED' && survLose.failedType === 'GAMEOVER'; // 回合内全灭 = 失败
  survLoseOk ? pass++ : fail++;
  console.log(`${survLoseOk ? 'PASS' : 'FAIL'}  SurviveLose     result=${survLose.result}/${survLose.failedType} (want FAILED/GAMEOVER)`);
  // 5061021 同型（4+1 两波，全灭路径 = ELIMINATION）：rebel 规则 + 回合上限 99
  const bell2Base = {
    players: [{ hp: 99999, attack: 0, defence: 0, align: 'FIRE', pos: 1, cardId: 1, rateGainMpAtk: 1, rateGainMpDef: 1 }],
    waves: [
      { enemyList: [1, 2, 3, 4].map(p => ({ pos: p, hp: 100, attack: 0, defence: 0, align: 'FIRE', enemyKey: 'b-w0-e' + p, ai: 0, discPool: [1], mp: 0, rateGainMpAtk: 1, rateGainMpDef: 1 })) },
      { enemyList: [{ pos: 5, hp: 1000, attack: 0, defence: 0, align: 'FIRE', enemyKey: 'b-w1-e0', ai: 0, discPool: [1], mp: 0, rateGainMpAtk: 1, rateGainMpDef: 1 }] },
    ],
    discPool: [], discs: ['NORMAL', 'NORMAL', 'NORMAL'], rand: 0.05,
  };
  const bell2 = await resolveQuest(Object.assign(JSON.parse(JSON.stringify(bell2Base)), { victoryRule: { policy: 'rebel1065-turn-or-elimination-v1', turnLimit: 99 } }));
  const bell2Ok = bell2.result === 'SUCCESSFUL' && bell2.totalWave === 2 && bell2.killNum === 5 && bell2.totalTurn <= 99;
  bell2Ok ? pass++ : fail++;
  console.log(`${bell2Ok ? 'PASS' : 'FAIL'}  BellSecond      result=${bell2.result} wave=${bell2.totalWave} kill=${bell2.killNum} (want SUCCESSFUL/2/5)`);
  // nanoha1096 同型（1 波 5 体，回合上限 10 存活路径）
  const nanoBase = JSON.parse(JSON.stringify(survBase));
  nanoBase.players[0].hp = 99999;
  const nano = await resolveQuest(Object.assign(nanoBase, { victoryRule: { policy: 'rebel1065-turn-or-elimination-v1', turnLimit: 10 } }));
  const nanoOk = nano.result === 'SUCCESSFUL' && nano.totalTurn === 10;
  nanoOk ? pass++ : fail++;
  console.log(`${nanoOk ? 'PASS' : 'FAIL'}  NanohaLimit     result=${nano.result} turn=${nano.totalTurn} (want SUCCESSFUL/10)`);
  // Boss 部位：部位 HP=本体 maxHp；攻击部位不掉本体血；本体死即全灭（部位随本体消灭）
  const waves = linkBossParts([{ enemyList: [
    { pos: 2, hp: 0, maxHp: 0, attack: 0, defence: 100, align: 'WATER', part: true, posBody: 5 },
    { pos: 5, hp: 5000, maxHp: 5000, attack: 0, defence: 100, align: 'WATER', part: false },
  ] }]);
  const parts = waves[0].enemyList;
  const part = parts.find(e => e.part);
  const body = parts.find(e => !e.part);
  const partLinked = part.hp === 5000 && part.body === body;
  const atk = resolveAttack({ attacker: { attack: 1000, align: 'FIRE' }, enemies: parts, disc: 'NORMAL', rand: 0.05 });
  const partOnly = part.hp === 5000 - atk.damage && body.hp === 5000; // 首目标=部位，本体不掉血
  const partHpAtk = part.hp, bodyHpAtk = body.hp;
  applyDamage(body, 99999);
  const elim = isEliminated(parts) && parts.every(p => isDead(p)); // 本体死 → 部位也消灭
  const okBoss = partLinked && partOnly && elim;
  okBoss ? pass++ : fail++;
  console.log(`${okBoss ? 'PASS' : 'FAIL'}  BossParts       partHp=${partHpAtk}(want${5000 - atk.damage}) bodyHp=${bodyHpAtk}(want5000) elim=${elim}`);
  // Magia 目标类型：ALL 全体 / RANDOMn 随机 n / ONE 单体
  const allAtk = { attack: 1000, mp: 1000, align: 'FIRE' };
  const allEns = [{ pos: 2, hp: 10000, defence: 0, align: 'FIRE' }, { pos: 4, hp: 10000, defence: 0, align: 'FIRE' }, { pos: 5, hp: 10000, defence: 0, align: 'FIRE' }];
  const rAll = resolveMagia({ attacker: allAtk, enemies: allEns, magiaEffect: 3000, mpCost: 1000, rand: 0.05, targetType: 'ALL' });
  const okAll = rAll.damage === 9000 && allEns.every(x => x.hp === 7000);
  const rndAtk = { attack: 1000, mp: 1000, align: 'FIRE' };
  const rndEns = [{ pos: 1, hp: 5000, defence: 0, align: 'FIRE' }, { pos: 2, hp: 5000, defence: 0, align: 'FIRE' }, { pos: 3, hp: 5000, defence: 0, align: 'FIRE' }];
  const rRnd = resolveMagia({ attacker: rndAtk, enemies: rndEns, magiaEffect: 3000, mpCost: 1000, rand: 0.05, targetType: 'RANDOM2' });
  const okRnd = rRnd.damage === 6000 && rndEns.filter(x => x.hp === 2000).length === 2 && rndEns.filter(x => x.hp === 5000).length === 1;
  ok && okAll && okRnd ? pass++ : fail++;
  console.log(`${ok && okAll && okRnd ? 'PASS' : 'FAIL'}  MagiaTarget     all=${rAll.damage}(want9000) random2=${rRnd.damage}(want6000)`);
}

// ── 状态异常 DOT（毒/烧）每回合伤害 ──
{
  const a = dotDamage(100, 10000);   // 10% 最大HP = 1000
  const b = dotDamage(500, 10000);   // 效果钳到 300 → 3000
  const c = dotDamage(100, 200000);  // 1000×200=20000 → 钳到 10000
  const ok = a === 1000 && b === 3000 && c === 10000;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  DOT             10%=${a} 30%cap=${b} 10000cap=${c}`);
}

// ── Connect（连携）HP 回复 + buff + 追击伤害 ──
{
  const connectee = { hp: 5000, maxHp: 10000 };
  const r = resolveConnect({ connectee, connectArt: { code: 'HEAL', sub: 'HP', effect: 300 } });
  const ok1 = r.heal === 3000 && connectee.hp === 8000;
  // buff：DAMAGE_UP
  const buffee = { attack: 1000, hp: 10000, maxHp: 10000 };
  const rb = resolveConnect({ connectee: buffee, connectArt: { code: 'BUFF', sub: 'DAMAGE_UP', effect: 200 } });
  const ok2 = rb.damageUp === 200 && buffee.damageUp === 200;
  // 追击：ATTACK effect 500 → 1000 × 0.5 = 500
  const chaser = { attack: 1000, hp: 10000, maxHp: 10000, align: 'FIRE' };
  const target = { hp: 1000, defence: 0, align: 'FIRE' };
  const rc = resolveConnect({ connectee: chaser, connectArt: { code: 'ATTACK', effect: 500 }, target, rand: 0.05 });
  const ok3 = rc.damage === 500 && target.hp === 500;
  const ok = ok1 && ok2 && ok3;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  Connect         heal=${r.heal} buff=${rb.damageUp} chase=${rc.damage} (want 3000/200/500)`);
}

// ── 状态回合末结算（DOT + 持续回合递减 + 诅咒禁止回复）──
{
  const unit = { hp: 10000, maxHp: 10000, statuses: [{ type: 'POISON', effect: 100, turn: 2 }] };
  const r1 = resolveStatusTurn(unit);   // DOT 1000，turn 2→1
  const r2 = resolveStatusTurn(unit);   // DOT 1000，turn 1→0（移除）
  const ok1 = r1.dot === 1000 && r2.dot === 1000 && unit.hp === 8000 && unit.statuses.length === 0;
  const cursed = { hp: 5000, maxHp: 10000, statuses: [{ type: 'CURSE', turn: 1 }] };  // 呪い（bit13）→ 无法回复
  const heal = resolveConnect({ connectee: cursed, connectArt: { code: 'HEAL', sub: 'HP', effect: 300 } }).heal;
  const ok = ok1 && heal === 0 && cursed.hp === 5000;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  StatusTurn      dot=${r1.dot}/${r2.dot} hp=${unit.hp} left=${unit.statuses.length} curseHeal=${heal}`);
}

// ── 原生输入适配层（resolveNativeBattle：直接吃 fixture → 回执）──
{
  const obj = loadFixture('json_e09327');  // WeakWater：敌人 hp400，水弱点，任一盘一回合击杀
  const res = await resolveNativeBattle(obj);
  const ok = res.result === 'SUCCESSFUL' && res.killNum === 1 && res.waveList[0].totalDamage >= 2000;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  NativeBattle    result=${res.result} killNum=${res.killNum} totalDamage=${res.waveList[0].totalDamage} (盘池抽盘)`);
}

// ── 回执字段对齐 settlement.js（playerList/enemyList/计数）──
{
  const obj = loadFixture('json_e09327');
  const res = await resolveNativeBattle(obj);
  const p = res.playerList[0];
  const e = res.enemyList[0];
  const ok = res.result === 'SUCCESSFUL'
    && p.hp !== undefined && p.hpRemain !== undefined && p.mpRemain !== undefined
    && typeof e.enemyKey === 'string' && e.hpRemain === 0
    && res.diskAcceleNum !== undefined && res.diskBlastNum !== undefined && res.diskChargeNum !== undefined;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ResultFormat    player=[${JSON.stringify(p)}] enemy=[${JSON.stringify(e)}] disks=[${res.diskAcceleNum}/${res.diskBlastNum}/${res.diskChargeNum}]`);
}

// ── 盘选择（抽 5 选 3）：盘名映射 + 洗牌抽盘 ──
{
  const ok1 = discName(4) === 'ACCELE' && discName(2) === 'BLAST_H' && discName(5) === 'CHARGE' && discToType('ACCELE') === 4;
  const drawn = drawDiscs([4, 4, 2, 2, 5], 3);
  const ok2 = drawn.length === 3 && drawn.every(d => ['ACCELE', 'BLAST_H', 'CHARGE'].includes(d));
  const ok = ok1 && ok2;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  DiscSelect      names→${discName(4)}/${discName(2)}/${discName(5)} drawn=${drawn}`);
}

// ── 敌方 AI 选目标（10 种策略；编号按二进制跳转表：1/2/3/10随机、4最低HP、5队长、6元素优势、7最高MP、8已挂异常、9非队长）──
{
  const a = { id: 'a', hp: 100, mp: 0, isLeader: true };
  const b = { id: 'b', hp: 50, mp: 100, isLeader: false, statuses: [{ type: 'STUN', turn: 1 }] };
  const dead = { id: 'd', hp: 0, mp: 0 };
  const d = { rand100: 0 }; // 关闭 30% 回落，保证确定性
  const ok = aiTarget([a, b], 4, null, d) === b     // 最低 HP
    && aiTarget([a, b], 7, null, d) === b           // 最高 MP
    && aiTarget([a, b], 8, null, d) === b           // 已挂异常
    && aiTarget([a, b], 5, null, d) === a           // 队长
    && aiTarget([a, b], 9, null, d) === b           // 非队长
    && aiTarget([dead, a], 4, null, d) === a;       // 死亡过滤
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  AiTarget        lowestHP/maxMP/badCond/leader/死滤 全策略`);
}

// ── Magia 自动触发（MP 攒满放）+ 晕跳过回合 ──
{
  const p = { attack: 1000, hp: 10000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 1000 };
  const enemies = [{ pos: 5, hp: 10000, defence: 0, align: 'FIRE', attack: 0 }];
  const r = resolveTurn({ players: [p], enemies, discs: ['NORMAL','NORMAL','NORMAL'], effects: {}, magia: { effect: 3000, cost: 1000 }, rand: 0.05 });
  const ok1 = r.totalDamage === 6000 && p.mp === 40 && enemies[0].hp === 4000; // 被击方回蓝 40（敌方反击打玩家）
  // 晕：玩家被晕 → 不攻击
  const stunned = { attack: 1000, hp: 10000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 0, statuses: [{ type: 'STUN', turn: 1 }] };
  const e2 = [{ pos: 5, hp: 1000, defence: 0, align: 'FIRE', attack: 0 }];
  const r2 = resolveTurn({ players: [stunned], enemies: e2, discs: ['NORMAL'], effects: {}, rand: 0.05 });
  const ok2 = e2[0].hp === 1000 && r2.totalDamage === 0;
  const ok = ok1 && ok2;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  MagiaTrigger    dmg=${r.totalDamage} mp=${p.mp} (want 6000/40)  stunSkip(${ok2})`);
}

// ── Doppel 自动触发（MP 溢出到 200%，checkEnabledDoppel 需 MP≥2000）──
{
  const p = { attack: 1000, hp: 10000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 2000 };
  const enemies = [{ pos: 5, hp: 10000, defence: 0, align: 'FIRE', attack: 0 }];
  const r = resolveTurn({ players: [p], enemies, discs: ['NORMAL','NORMAL','NORMAL'], effects: {}, doppel: { effect: 3000, cost: 2000 }, rand: 0.05 });
  const ok = r.totalDamage === 6000 && p.mp === 40 && r.doppelNum === 1;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  Doppel          dmg=${r.totalDamage} mp=${p.mp} doppelNum=${r.doppelNum} (want 6000/40/1)`);
}

// ── Connect 触发（2+ 玩家链接，施加连携技能；敌方 AI 最低 HP 打被连携者）──
{
  const players = [
    { attack: 1000, hp: 10000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 0 },
    { attack: 1000, hp: 5000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 0 },
  ];
  const enemies = [{ pos: 5, hp: 10000, defence: 0, align: 'FIRE', attack: 0, ai: 4 }]; // ai=最低HP（二进制跳转表 4）
  const connect = { arts: [{ code: 'HEAL', sub: 'HP', effect: 300 }] };
  const r = resolveTurn({ players, enemies, discs: ['NORMAL','NORMAL','NORMAL'], effects: {}, connect, rand: 0.05, aiOpts: { rand100: 0 } });
  // Connect 回复 3000（5000→8000），敌方 AI 打最低 HP（8000→7500）
  const ok = players[1].hp === 7500 && r.connectNum === 1;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ConnectTrigger  hp=${players[1].hp} connectNum=${r.connectNum} (want 7500/1)`);
}

// ── 端到端整关回执（多波次 + 完整 native input → 完整回执）──
{
  const input = {
    scenario: { limitTurn: 99 },
    playerList: [{ cardId: 10011, attack: 1000, defence: 0, hp: 100000, hpStart: 100000, align: 'FIRE', pos: 9,
      discType1: 'MPUP', discType2: 'MPUP', discType3: 'RANGE_H', discType4: 'RANGE_H', discType5: 'CHARGE',
      connectId: 10011, magiaId: 100111, rateGainMpAtk: 1000 }],
    waveList: [
      { enemyList: [{ pos: 5, hp: 1000, hpStart: 1000, attack: 100, defence: 0, align: 'FIRE', enemyKey: 'w0-e0' }] },
      { enemyList: [{ pos: 5, hp: 2000, hpStart: 2000, attack: 100, defence: 0, align: 'FIRE', enemyKey: 'w1-e0' }] },
    ],
    artList: [{ artId: 200400401, code: 'HEAL', target: 'CONNECT', sub: 'HP', effect: 300 },
              { artId: 100300101, code: 'ATTACK', target: 'ALL', effect: 3000 }],
    magiaList: [{ magiaId: 100111, artList: [100300101] }],
    connectList: [{ connectId: 10011, artList: [200400401] }],
  };
  const res = await resolveNativeBattle(input);
  const ok = res.result === 'SUCCESSFUL' && res.totalWave === 2 && res.killNum === 2 && res.waveList.length === 2 && res.enemyList.length === 2;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  EndToEnd        result=${res.result} wave=${res.totalWave} turn=${res.totalTurn} killNum=${res.killNum} enemyList=${res.enemyList.length}`);
}

// ── 魅了（行动不能组 bit7：跳过回合，不攻击友军）──
{
  const players = [{ attack: 0, hp: 10000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 0 }];
  const charmEnemy = { pos: 4, hp: 1000, attack: 0, defence: 0, align: 'FIRE', statuses: [{ type: 'CHARM', turn: 1 }] };
  const allyEnemy = { pos: 5, hp: 1000, attack: 0, defence: 0, align: 'FIRE' };
  const r = resolveTurn({ players, enemies: [charmEnemy, allyEnemy], discs: [], effects: {}, rand: 0.05 });
  // 魅惑敌人跳过回合；正常敌人打玩家(500→player)
  const ok = players[0].hp === 9500 && allyEnemy.hp === 1000 && charmEnemy.hp === 1000;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  Charm           playerHp=${players[0].hp} allyHp=${allyEnemy.hp} charmHp=${charmEnemy.hp} (want 9500/1000/1000)`);
}

// ── 其余状态：束缚(无法行动) + 黑暗(攻击 miss) + 状态12(受伤×1.2) ──
{
  const restrained = { attack: 1000, hp: 10000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 0, statuses: [{ type: 'RESTRAINT', turn: 1 }] };
  const e1 = [{ pos: 5, hp: 1000, defence: 0, align: 'FIRE', attack: 0 }];
  const r1 = resolveTurn({ players: [restrained], enemies: e1, discs: ['NORMAL'], effects: {}, rand: 0.05 });
  const ok1 = e1[0].hp === 1000 && r1.totalDamage === 0;
  const dark = { attack: 1000, hp: 10000, maxHp: 10000, defence: 0, align: 'FIRE', mp: 0, dazzle: true };
  const e2 = [{ pos: 5, hp: 1000, defence: 0, align: 'FIRE' }];
  const r2 = resolveAttack({ attacker: dark, enemies: e2, disc: 'NORMAL', effects: {}, rand: 0.05 });
  const ok2 = r2.damage === 1000 && e2[0].hp === 0;  // 离线 2.2.1 幻惑不造成 miss
  const dmg1 = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05 });
  const dmg2 = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, targetDamageUp: true });
  const ok3 = dmg2 === Math.round(dmg1 * 1.2);
  // 命中率：离线 2.2.1 无「雾系」命中下降
  const ok4 = hitRate({ fog: true }) === 1.0 && hitRate({ darkness: true }) === 1.0 && hitRate({ dazzle: true }) === 1.0;
  const ok = ok1 && ok2 && ok3 && ok4;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  StatusMore      restraint(${ok1}) noFogMiss(${ok2}) dmgUp1.2(${dmg1}→${dmg2}) hitRate(${ok4})`);
}

// ── 暴击（CRITICAL_RATE=2.0，汇编 0x1002bf218-0x1002bf22c）：倍率≤1.0 → ×2；倍率>1.0 → +1 ──
{
  const normal = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05 });
  const crit = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, critical: true });
  const debuff = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, damageDown: 500 });   // 倍率 0.5
  const debuffCrit = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, damageDown: 500, critical: true }); // 0.5×2=1.0
  const buff = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, damageUp: 500 });          // 倍率 1.5
  const buffCrit = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, damageUp: 500, critical: true }); // 1.5+1=2.5
  const ok = normal === 1000 && crit === 2000 && debuff === 500 && debuffCrit === 1000 && buff === 1500 && buffCrit === 2500;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  Critical        normal=${normal} crit=${crit} debuff=${debuff} debuffCrit=${debuffCrit} buff=${buff} buffCrit=${buffCrit} (want 1000/2000/500/1000/1500/2500)`);
}

// ── 破防（无视防御）+ 限定增伤 ──
{
  const normal = calcDamage({ attack: 1000, defence: 300, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05 });
  const pierce = calcDamage({ attack: 1000, defence: 300, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, defenseIgnored: true });
  const limited = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, limitedBonus: 200 });
  const ok = normal === 900 && pierce === 1000 && limited === 1200;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  PiercingLimit   normal=${normal} pierce=${pierce} limited=${limited} (want 900/1000/1200)`);
}

// ── 附魔：元素覆盖（取克制倍率更高者）──
{
  const noEnchant = calcDamage({ attack: 1000, defence: 0, align: 'WATER', targetAlign: 'TIMBER', disc: 'NORMAL', rand: 0.05 });
  const enchant = calcDamage({ attack: 1000, defence: 0, align: 'WATER', targetAlign: 'TIMBER', disc: 'NORMAL', rand: 0.05, enchantAlign: 'FIRE' });
  const ok = noEnchant === 500 && enchant === 1500;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  Enchant         water→timber=${noEnchant} enchantFire=${enchant} (want 500/1500)`);
}

// ── 完整增益总和（BlastUP 仅 Blast 盘、DoppelUP 仅 Doppel 攻击生效）──
{
  const normal = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05 });
  const multi = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, damageUp: 200, doppelUp: 100, blastDiscUp: 300 });
  const multiBlast = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'BLAST_H', rand: 0.05, damageUp: 200, doppelUp: 100, blastDiscUp: 300 });
  const doppelHit = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, damageUp: 200, doppelUp: 100, isDoppel: true });
  const ok = normal === 1000 && multi === 1200 && multiBlast === 1800 && doppelHit === 1300;
  // multi: doppelUp/blastDiscUp 因非 Doppel/非 Blast 不生效 → 1200；multiBlast: 200+300=500 → 1.5×1.2=1800；doppelHit: 200+100=300 → 1300
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  GainSum         normal=${normal} multi=${multi} multiBlast=${multiBlast} doppel=${doppelHit} (want 1000/1200/1800/1300)`);
}

// ── 敌状态异常时伤害UP（仅目标异常时生效）──
{
  const normal = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, vsBadConditionUp: 200, targetConditionBad: false });
  const bad = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, vsBadConditionUp: 200, targetConditionBad: true });
  const ok = normal === 1000 && bad === 1200;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  VsBadCondition  normal=${normal} bad=${bad} (want 1000/1200)`);
}

// ── 弱点条件：weakWater 仅水属性攻击者、weakBlast 仅 Blast 盘、weakCharge 仅蓄力后；Blast+Charge 合并单因子 ──
{
  const w1 = calcDamage({ attack: 1000, defence: 0, align: 'WATER', targetAlign: 'WATER', disc: 'NORMAL', rand: 0.05, weakWater: -1000 });
  const w2 = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, weakWater: -1000 });
  const b1 = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'BLAST_H', rand: 0.05, weakBlast: -1000 });
  const b2 = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, weakBlast: -1000 });
  const c1 = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, chargeCount: 1, weakCharge: -1000 });
  const c2 = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'NORMAL', rand: 0.05, chargeCount: 0, weakCharge: -1000 });
  const merged = calcDamage({ attack: 1000, defence: 0, align: 'FIRE', targetAlign: 'FIRE', disc: 'BLAST_H', rand: 0.05, weakBlast: -500, weakCharge: -500, chargeCount: 1 });
  // merged: 单因子 clamp(1000+500+500,300,5000)/1000=2.0 × 盘种1.2 × 蓄力1.4 = 3360（若分开乘则 1.5×1.5→3780）
  const ok = w1 === 2000 && w2 === 1000 && b1 === 2400 && b2 === 1000 && c1 === 2800 && c2 === 1000 && merged === 3360;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  WeakCondition   water=${w1}/${w2} blast=${b1}/${b2} charge=${c1}/${c2} merged=${merged} (want 2000/1000 2400/1000 2800/1000 3360)`);
}

// ── 盘链：非指令盘终止计数（v16=0 后全部忽略）──
{
  const c1 = checkChainCombo([1, 1, 1]);            // 3×NORMAL → 链型 1（无效果但成链判定为 1）
  const c2 = checkChainCombo([2, 2, 2]);            // 3×Blast → 2
  const c3 = checkChainCombo([2, 2, 0, 2]);         // 第 3 张非指令盘 → 终止 → 计数 2 → 无链
  const c4 = checkChainCombo([2, 2, 3, 2]);         // 3 归一为 2 → 计数 3 → 链
  const ok = c1 === 1 && c2 === 2 && c3 === 0 && c4 === 2;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ChainSemantic   ${c1}/${c2}/${c3}/${c4} (want 1/2/0/2)`);
}

// ── 雾系组（雾/暗闇/幻惑，bit9）=miss；DOT组（毒/燒傷/呪い，bit8）=每回合伤害；raid 单位（QuestType6/7，bit2）不致死 ──
{
  const ok1 = hitRate({ statuses: [{ type: 'FOG', turn: 1 }] }) === 0
    && hitRate({ statuses: [{ type: 'DARKNESS', turn: 1 }] }) === 0
    && hitRate({ statuses: [{ type: 'DAZZLE', turn: 1 }] }) === 0
    && hitRate({}) === 1.0;
  const burn = { hp: 500, maxHp: 10000, statuses: [{ type: 'BURN', effect: 100, turn: 1 }] };
  const r1 = resolveStatusTurn(burn);  // 燒傷 DOT 10% = 1000 → hp 0（普通单位可致死）
  const ok2 = burn.hp === 0 && r1.dot === 1000;
  const raid = { hp: 500, maxHp: 10000, questType: 6, statuses: [{ type: 'POISON', effect: 300, turn: 1 }] };
  const r2 = resolveStatusTurn(raid);  // raid 单位 DOT 3000 > hp 500 → 钳到 499，剩 1（不致死）
  const ok3 = raid.hp === 1 && r2.dot === 499;
  const ok = ok1 && ok2 && ok3;
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  FogDarkness     fogMiss=${ok1} burnHp=${burn.hp} burnDot=${r1.dot} raidHp=${raid.hp} raidDot=${r2.dot} (want true/0/1000/1/499)`);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})().catch(e=>{console.error(e);process.exit(1)});
