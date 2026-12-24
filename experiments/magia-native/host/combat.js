/* SPDX-License-Identifier: GPL-3.0-only
 * Pure-JS reimplementation of the Magia Record battle settlement engine,
 * verified against the CN iOS 2.2.1 Mach-O and US 1.0.0/1.2.0 armv7 binaries.
 */
// combat.js —— 《魔法纪录》战斗数值引擎（纯 JS 重写，v1.0）
//
// 依据：国服 iOS 2.2.1 反编译（ARM64 Mach-O，符号表 + capstone 逐条核对）
//     + 美服 com.aniplex.magireco.en 1.0.0/1.2.0（armv7）交叉验证
//     + 原厂 QbUnitTest 金标准（7 伤害 + 2 MP + 2 机制 + 元素矩阵）。
// 常量均来自二进制 __const 段（QbDef 表已 dump 核对）。
// 已知未覆盖（数据驱动，非公式）：敌方反应指令（QbAiCommandAnalyzer 的 fnActionTable 数据在游戏文件）、
//   连携 DEBUFF/RESURRECT 类 art（fixture 无样本）、限定单位类型匹配（数据字段）。

'use strict';

const K = {
  // 攻击力 = attack × 1.0
  ATTACK_RATE: 1.0,
  // 防御力按 1/3 进入伤害（UNIT_DAMAGE_DEFENCE_RATE）
  DEFENCE_RATE: 1 / 3,
  // 伤害下限
  DAMAGE_MIN: 500,
  // 随机浮动：rand ∈ [0, 0.1) = [0, 2*RANDOM_RATE)，倍率 = (1+RANDOM_RATE) - rand ∈ (0.95, 1.05]
  RANDOM_RATE: 0.05,
  RANDOM_MAX: 1.05,
  // 增益千分比钳制 [300, 3000] → 倍率 [0.3, 3.0]
  BUFF_PCT_MIN: 300,
  BUFF_PCT_MAX: 3000,
  // 弱点倍率上限
  WEAK_WATER_MIN: 300,
  WEAK_WATER_MAX: 2000,   // UNIT_ALIGNMENT_WEAK_DAMAGE_UP_MAX
  WEAK_BLAST_MIN: 300,
  WEAK_BLAST_MAX: 5000,   // UNIT_WEAK_DAMAGE_UP_MAX
  WEAK_CHARGE_MIN: 300,
  WEAK_CHARGE_MAX: 5000,
  // 竞技场
  ARENA_DISC_RATE: 0.7,       // ARENA_DAMAGE_DISC_RATE
  ARENA_MAGIA_RATE: 0.5,      // ARENA_DAMAGE_MAGIA_RATE
  // 上限
  DAMAGE_CAP: 9999999,
  // Blast 顺位奖励
  ORDER_BONUS_BLAST: [1.0, 1.1, 1.2],
  // 蓄力连携表（ChargeRateTable，索引 3*(chargeCount-1)+discOffset）
  CHARGE_RATE: [
    1.4, 1.1, 1.3,   // chargeCount=1
    1.7, 1.2, 1.6,   // chargeCount=2
    2.0, 1.3, 1.9,   // chargeCount=3
    2.3, 1.4, 2.2,   // chargeCount=4
    2.5, 1.5, 2.5,   // chargeCount=5
    2.7, 1.6, 2.7,   // chargeCount=6
    2.9, 1.7, 2.9,   // chargeCount=7
    3.1, 1.8, 3.1,   // chargeCount=8
    3.3, 1.9, 3.3,   // chargeCount=9
    3.5, 2.0, 3.5,   // chargeCount=10
  ],
  // 蓄力倍率上限（@0x100cef61c = 5.5）
  CHARGE_RATE_MAX: 5.5,
  // 盘种基础伤害倍率（从金标准反推；Normal/Accele/Charge=1.0，Blast=1.2）
  DISC_RATE: {
    NORMAL: 1.0,
    BLAST_H: 1.2,
    BLAST_V: 1.2,
    ACCELE: 1.0,
    CHARGE: 1.0,
  },
  // 盘种基础回蓝（DiscBonusMpTable，按盘种 0-5 索引）
  DISC_BONUS_MP: [0, 0, 0, 0, 70, 20],  // NONE, Normal, BlastH, BlastV, Accele, Charge
  // 回蓝顺序加成（OrderBonusMpTable）
  ORDER_BONUS_MP: [1.0, 1.5, 2.0],
  // 首张 Accele 回蓝加成
  MP_BONUS_1ST_ACCELE: 30,
  // 攻击回蓝倍率（QUEST_ATTACK_MP_GAIN_RATE=1.0，ARENA=1.5）
  MP_GAIN_RATE: 1.0,
};

// 盘种枚举（getDiscName 确认）
const DISC = {
  NONE: 0, NORMAL: 1, BLAST_H: 2, BLAST_V: 3, ACCELE: 4, CHARGE: 5,
};

// 状态位分组（getStatus 表 @0x100d0735c：condition 1-13 → 位 7,7,7,8,8,8,9,9,9,10,11,13,14；反编译实锤）
// bit7=行动不能组（魅了/晕/束缚，isEnabledAction 测 0x80）
// bit8=DOT组（毒/燒傷/呪い，updateTurnEvent bit8 门控 trigger17 DOT，clamp(0,300)/1000×maxHp 上限10000）
// bit9=雾系组（雾/暗闇/幻惑，isMissAttack→miss）
// bit10=技能不可、bit11=魔女不可、bit13=HP回復禁止、bit14=MP回復禁止
// 附加位：bit12（各组第2档，如燒傷/暗闇）=被伤害×1.2；bit13（各组第3档，如呪い/幻惑）=无法回复HP
const STATUS = {
  CHARM: 1, STUN: 2, RESTRAINT: 3, POISON: 4, BURN: 5, CURSE: 6,
  FOG: 7, DARKNESS: 8, DAZZLE: 9,
  BAN_SKILL: 10, BAN_MAGIA: 11,
  INVALID_HEAL_HP: 13, INVALID_HEAL_MP: 14,
};

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

// 蓄力连携倍率（伤害用；disc=Accele 时取第 2 项，其余盘取第 1 项）
function chargeRate(chargeCount, disc) {
  if (!chargeCount || chargeCount < 1) return 1.0;
  const off = disc === 'ACCELE' ? 1 : 0;
  const idx = 3 * (chargeCount - 1) + off;
  return idx < K.CHARGE_RATE.length ? K.CHARGE_RATE[idx] : K.CHARGE_RATE[K.CHARGE_RATE.length - 1];
}

// 元素枚举（QbDef::Alignment）
const ALIGN = { VOID: 0, FIRE: 1, WATER: 2, TIMBER: 3, LIGHT: 4, DARK: 5, ALL: 6 };

// 元素克制矩阵（QbModel::getAttackAlignmentRate，普通战 isWeak=false）
// 火→木→水→火 1.5/0.5，光↔暗 1.5，其余 1.0
const ALIGNMENT_MATRIX = {
  FIRE:   { FIRE: 1.0, WATER: 0.5, TIMBER: 1.5, LIGHT: 1.0, DARK: 1.0 },
  WATER:  { FIRE: 1.5, WATER: 1.0, TIMBER: 0.5, LIGHT: 1.0, DARK: 1.0 },
  TIMBER: { FIRE: 0.5, WATER: 1.5, TIMBER: 1.0, LIGHT: 1.0, DARK: 1.0 },
  LIGHT:  { FIRE: 1.0, WATER: 1.0, TIMBER: 1.0, LIGHT: 1.0, DARK: 1.5 },
  DARK:   { FIRE: 1.0, WATER: 1.0, TIMBER: 1.0, LIGHT: 1.5, DARK: 1.0 },
};

// 元素克制倍率（isWeak 为「弱点」艺术时优势从 1.5 放大到 3.0）
function alignmentRate(attackerAlign, defenderAlign, isWeak) {
  const base = (ALIGNMENT_MATRIX[attackerAlign] && ALIGNMENT_MATRIX[attackerAlign][defenderAlign]) || 1.0;
  if (isWeak && base === 1.5) return 3.0;
  return base;
}

// 千分比增益总和 → 倍率（钳到 [0.3, 3.0]）；暴击（CRITICAL_RATE=2.0，汇编 0x1002bf218-0x1002bf22c / 0x1002bf5a0）：
// 倍率 ≤1.0（净 debuff）→ ×2.0；倍率 >1.0（净 buff）→ +1.0
function buffMultiplier(sum, critical) {
  let m = clamp(sum + 1000, K.BUFF_PCT_MIN, K.BUFF_PCT_MAX) / 1000;
  if (critical) {
    if (m <= 1.0) m *= 2.0;  // 净 debuff/持平：×CRITICAL_RATE
    else m += 1.0;           // 净 buff：+CRITICAL_RATE−1
  }
  return m;
}

// 弱点倍率 = clamp(1000 - debuff, lo, hi) / 1000（debuff 为负值）
function weakFactor(debuff, lo, hi) {
  return clamp(1000 - debuff, lo, hi) / 1000;
}

/**
 * 计算一次攻击的伤害。
 * @param {object} s
 *  attack 攻击力、defence 防御、align/targetAlign 元素、disc 盘种、
 *  damageUp/damageDown 千分比、weakWater/weakBlast/weakCharge 弱点 debuff(负)、
 *  chargeCount 蓄力层数、conditionGood 条件好调(暂用)、arena、orderIndex、rand
 */
function calcDamage(s) {
  // 1) 基础 = 攻击 - 防御/3（破防时无视防御）
  const defence = s.defenseIgnored ? 0 : (s.defence || 0);
  let power = s.attack * K.ATTACK_RATE - defence * K.DEFENCE_RATE;

  // 2) 下限
  let dmg = Math.max(power, K.DAMAGE_MIN);

  // 3) 元素克制（附魔时取「自身元素/附魔元素」克制倍率更高者）
  const align = Math.max(
    alignmentRate(s.align, s.targetAlign),
    s.enchantAlign ? alignmentRate(s.enchantAlign, s.targetAlign) : 0
  );

  // 4) 随机
  const roll = K.RANDOM_MAX - s.rand; // s.rand ∈ [0, 0.1)

  // 5) 盘种倍率 × 蓄力连携 × 技能/魔女审判效果倍率（art effect，普通攻击=1.0）
  // 蓄力连携仅指令盘≠Charge 时生效（resolveAttackNormal: v5 != 5 && isCommandDiscType && chargeCount>=1）
  // 竞技场蓄力 ×0.9（@0x100cef608），上限 5.5（@0x100cef61c）
  const discRate = K.DISC_RATE[s.disc] !== undefined ? K.DISC_RATE[s.disc] : 1.0;
  let combo = (s.disc === 'CHARGE') ? 1.0 : chargeRate(s.chargeCount || 0, s.disc);
  if (combo > 1.0 && s.arena) combo *= 0.9;
  combo = Math.min(combo, K.CHARGE_RATE_MAX);
  const artEffect = (s.artEffect !== undefined ? s.artEffect : 1.0);

  dmg = dmg * roll * align * discRate * combo * artEffect;

  // Blast 顺位奖励（仅 Blast 盘且 order≥0；OrderBonusBlastDiscTable=[1.0,1.1,1.2]）
  if ((s.disc === 'BLAST_H' || s.disc === 'BLAST_V') && s.orderIndex !== undefined && s.orderIndex >= 0) {
    dmg *= K.ORDER_BONUS_BLAST[Math.min(s.orderIndex, 2)];
  }

  // 6) 增益总和（完整版；Doppel伤害UP 仅 Doppel 攻击时计入；敌异常时伤害UP 仅目标异常时生效；Blast/Charge盘 buff 仅对应盘种生效）
  const isBlast = (s.disc === 'BLAST_H' || s.disc === 'BLAST_V');
  const isCharge = (s.disc === 'CHARGE');
  const gainSum = (s.damageUp || 0) + (s.isDoppel ? (s.doppelUp || 0) : 0)
    + (s.targetConditionBad ? (s.vsBadConditionUp || 0) : 0)
    - (s.damageDown || 0) + (s.letterUp || 0) - (s.targetDamageEffect || 0)
    + (isCharge ? ((s.chargeDiscUp || 0) - (s.chargeDiscDown || 0)) : 0)
    + (isBlast ? (s.blastDiscUp || 0) : 0);
  dmg *= buffMultiplier(gainSum, s.critical);

  // 7) 弱点（getWeakEffect：Blast/Charge后 被伤害UP 合为一个因子 clamp(1000−b13−b14,300,5000)/1000，
  //    Blast 部分仅 Blast 盘生效、Charge 部分仅蓄力后生效；getAlignmentWeakEffect：属性被伤害UP 仅攻击方为水属性）
  const weakDiscSum = (isBlast ? (s.weakBlast || 0) : 0)
    + ((s.chargeCount || 0) >= 1 ? (s.weakCharge || 0) : 0);
  if (weakDiscSum) dmg *= weakFactor(weakDiscSum, K.WEAK_BLAST_MIN, K.WEAK_BLAST_MAX);
  if (s.weakWater && s.align === 'WATER') dmg *= weakFactor(s.weakWater, K.WEAK_WATER_MIN, K.WEAK_WATER_MAX);

  // 8) 状态12（受伤害提升）：×1.2（calcDamageByPower: isStatus(target, 12) → ×1.2）
  if (s.targetDamageUp) dmg *= 1.2;

  // 8.5) 限定增伤（LimitedUnit/LimitedEnemyType）：×(1 + limitedBonus/1000)
  if (s.limitedBonus) dmg *= 1 + s.limitedBonus / 1000;

  // 9) 竞技场（普通盘 ×0.7，Magia ×0.5；二进制 v3=isMagiaType 分支）
  if (s.arena) dmg *= s.magia ? K.ARENA_MAGIA_RATE : K.ARENA_DISC_RATE;

  // 10) 最终保底（v144<250 → 250×(1.05−rand)；calcDamageByPower L1162-1172，500×0.5）+ 上限 + 取整
  if (dmg < 250) dmg = 250 * (K.RANDOM_MAX - s.rand);
  return Math.round(Math.min(dmg, K.DAMAGE_CAP));
}

// 盘种字符串 → 枚举
function discToType(name) {
  return DISC[name] !== undefined ? DISC[name] : DISC.NORMAL;
}

// 攻击回蓝基础值（QbUnit::getAttackGainMp）
// getAttackGainMp = DiscBonusMpTable[disc] × MP_GAIN_RATE × OrderBonusMpTable[order] + (leader ? 30 : 0)
function getAttackGainMp(discType, order, isLeader) {
  const discMp = K.DISC_BONUS_MP[discType] || 0;
  const orderBonus = K.ORDER_BONUS_MP[Math.min(order, 2)];
  let mp = discMp * K.MP_GAIN_RATE * orderBonus;
  if (isLeader) mp += K.MP_BONUS_1ST_ACCELE;
  return mp; // 二进制返回浮点，不在此取整（取整在 adjustAddedMp 的 floor）
}

// 回蓝结算（QbUnit::adjustAddedMp）
// floor(mp × rateGainMp × (1 + over100Buff/1000))
function adjustAddedMp(mp, rateGainMpAtk, over100Buff) {
  return Math.floor(mp * rateGainMpAtk * (1 + (over100Buff || 0) / 1000));
}

/**
 * 计算一次攻击后攻击方的 MP 增量（不含 Blast 额外回蓝时返回基础部分）。
 * @param {object} s
 *  discType 盘种枚举、order 盘顺序(0/1/2)、isLeader、rateGainMpAtk、over100Buff、blastExtraMp
 */
function calcMpGain(s) {
  if (s.noMpHeal) return 0; // 禁止 MP 回复（BAD_INVALID_HEAL_MP）
  const base = getAttackGainMp(s.discType, s.order || 0, s.isLeader);
  let gain = 0;
  // MP100以上時MP獲得量UP 仅当前 MP≥1000 时生效（updateTurnEvent: if (mp >= 1000) +over100）
  const over100 = ((s.mp || 0) >= 1000) ? (s.over100Buff || 0) : 0;
  if (base >= 1) gain = adjustAddedMp(base, s.rateGainMpAtk || 1.0, over100);
  if (s.blastExtraMp) gain += s.blastExtraMp;
  return gain;
}

// 蓄力连携值 = C_COMBO_PLUS 效果等级 + 2（QbCamp::checkChainCombo：field_f4 = getChargeComboUpArtValue() + 2）
function calcChargeComboValue(cComboPlusLevel) {
  return cComboPlusLevel + 2;
}

// 盘链检测（QbCamp::checkChainCombo）
// 计数首个指令盘型的出现次数（中途异类型不打断）；遇到非指令盘 v16=0，其后全部忽略；≥3 成链；BlastV(3) 归一为 BlastH(2)
// 返回：0=无链，2=Blast，4=Accele，5=Charge
function checkChainCombo(discTypes) {
  let first = 0, count = 0;
  for (const raw of (discTypes || [])) {
    const t = (raw === 3) ? 2 : raw;
    if (t < 1 || t > 5) break; // 非指令盘：v16=0 → 之后全部跳过（终止计数）
    if (first === 0) first = t;
    if (t === first) count++;
  }
  return count >= 3 ? first : 0;
}

/**
 * 连锁结算（checkChainCombo 之后的链效果）
 * - Accele(4)：给每个存活单位 +200 MP
 * - Charge(5)：chargeComboValue = C_COMBO_PLUS等级 + 2，chargeCount += value（钳 0-20）
 * - Blast(2/3)：blast 连携计数 +1
 */
function applyChain({ discTypes, cComboPlusLevel, chargeCount }) {
  const chainType = checkChainCombo(discTypes);
  const r = { chainType, acceleChain: false, blastChain: false, chargeComboValue: 0, chargeCount: chargeCount || 0 };
  if (chainType === 4) {
    r.acceleChain = true;
    r.mpGainAll = 200;
  } else if (chainType === 5) {
    r.chargeComboValue = cComboPlusLevel + 2;
    r.chargeCount = clamp((chargeCount || 0) + r.chargeComboValue, 0, 20);
  } else if (chainType === 2 || chainType === 3) {
    r.blastChain = true;
  }
  return r;
}

// 目标选择·无视挑衅（QbTicketAttack::getUnitProvoke）
// 攻击方有 IGNORE 效果时跳过挑衅单位，getUnitProvoke 返回 null
function resolveProvoke(provokeUnit, ignoreProvoke) {
  return ignoreProvoke ? null : provokeUnit;
}

// 在阵营中找一个「挑衅」单位（QbCamp::getProvokeInMember）
function findProvokeUnit(camp, _target) {
  const units = camp ? (camp.enemies || camp.units || []) : [];
  return units.find(u => u && u.hasProvoke) || null;
}

/**
 * 普通攻击目标选择（resolveAttackNormal 的目标段）
 * 1. 锁定目标（checkLockOnTarget）；无则返回 null（不可攻击）
 * 2. 挑衅：有挑衅单位且攻击方无 IGNORE 效果 → 改打挑衅单位
 * @returns {{ target:*, provokeUnit:*|null }}
 */
function resolveAttackTarget({ attacker, camp, hasIgnoreProvoke, lockOnTarget }) {
  let target = lockOnTarget || (attacker && attacker.lockOnTarget) || null;
  if (!target) {
    // 无锁定目标（测试/简化输入）：取首个存活敌人（二进制 checkLockOnTarget 失败则不可攻击）
    const units = camp ? (camp.enemies || camp.units || []) : [];
    target = units.find(u => u && !isDead(u)) || null;
  }
  if (!target) return { target: null, provokeUnit: null };
  const provokeUnit = findProvokeUnit(camp, target);
  if (provokeUnit && !hasIgnoreProvoke) {
    return { target: provokeUnit, provokeUnit };
  }
  return { target, provokeUnit: null };
}

// 3x3 站位（pos 1-9，行优先：1-3 上排、4-6 中排、7-9 下排）
function gridOf(pos) {
  const cell = pos - 1;
  return { x: cell % 3, y: Math.floor(cell / 3) };
}

/**
 * 范围形状展开（QbLogicTarget::getTargetWidth/Height/Cross/All）
 * @param {Array} units 敌方单位列表（每项有 pos）
 * @param {number} targetPos 目标站位
 * @param {string} shape  'SINGLE'|'ROW'(横排)|'COL'(纵排)|'CROSS'(十字)|'ALL'(全体)
 */
function targetShape(units, targetPos, shape) {
  const alive = (units || []).filter(u => u && !isDead(u));
  if (shape === 'ALL') return alive;
  const t = gridOf(targetPos);
  if (shape === 'ROW') return alive.filter(u => gridOf(u.pos).y === t.y);
  if (shape === 'COL') return alive.filter(u => gridOf(u.pos).x === t.x);
  if (shape === 'CROSS') return alive.filter(u => { const g = gridOf(u.pos); return g.x === t.x || g.y === t.y; });
  return alive.filter(u => u.pos === targetPos); // SINGLE
}

// 是否死亡（QbUnit::isDead）：HP ≤ 0
function isDead(unit) {
  return !unit || unit.hp <= 0;
}

// 扣血（QbUnit::applyDamage）：HP = max(0, HP - damage)，返回实际扣血量；记录每次击倒事件（settlement 的 killNum 语义：计入击倒，含复活后再被击倒）
function applyDamage(unit, damage) {
  const before = unit.hp;
  unit.hp = Math.max(0, before - damage);
  if (unit.hp === 0 && before > 0) unit.defeatedCount = (unit.defeatedCount || 0) + 1;
  return before - unit.hp;
}

// Boss 部位同步：本体死亡时部位一并消灭（linkBoss bit1；本体死亡即战斗结束）
function syncParts(units) {
  for (const u of (units || [])) {
    if (u.part && u.body && isDead(u.body) && !isDead(u)) {
      u.hp = 0;
      u.defeatedCount = (u.defeatedCount || 0) + 1;
    }
  }
}

// 是否全灭（QbCamp::isElminate）：所有非部位单位死亡（部位随本体消灭）
function isEliminated(units) {
  syncParts(units);
  const bodies = (units || []).filter(u => !u.part);
  return bodies.length > 0 && bodies.every(u => isDead(u));
}

/**
 * 一次普通攻击的完整结算（resolveAttackNormal 目标段：锁定→挑衅→范围→保护→算伤害→扣血→判定）
 * @returns {{ target:*, damage:number, dealt:number, killed:boolean, win:boolean }}
 */
function resolveAttack({ attacker, enemies, disc, effects, rand, orderIndex, hitRoll, chargeCount, lockOnTarget }) {
  const e = effects || {};
  // 1) 锁定目标 + 挑衅（resolveAttackTarget）
  const sel = resolveAttackTarget({ attacker, camp: { enemies }, hasIgnoreProvoke: !!(attacker && attacker.ignoreProvoke), lockOnTarget });
  if (!sel.target) return { target: null, damage: 0, dealt: 0, killed: false, win: false };
  // 2) 范围（resolveAttackNormal：BlastH=横排、BlastV=纵排，其余单体）
  const shape = (disc === 'BLAST_H') ? 'ROW' : (disc === 'BLAST_V') ? 'COL' : 'SINGLE';
  const targets = targetShape(enemies, sel.target.pos, shape);
  // 命中判定：离线 2.2.1 无「雾系」命中下降（hitRate 恒 1.0，此分支为预留接口）
  const hr = hitRate(attacker);
  if (hr < 1) {
    const roll = (hitRoll !== undefined ? hitRoll : Math.random());
    if (roll > hr) return { target: sel.target, damage: 0, dealt: 0, killed: false, win: false };
  }
  // 3) 逐目标：保护（scanProtectUnit）→ 伤害 → 扣血 → 被击方回蓝（40‰，竞技场 60‰ @0x100cef670/674）
  let totalDamage = 0, dealt = 0, anyKilled = false, kills = 0;
  for (const t of targets) {
    const resolved = resolveProtect(t, enemies);
    // 限定敌人类型增伤（LIMITED_ENEMY_TYPE）：genericValue 匹配才生效
    let limitedBonus = 0;
    const lk = resolved.enemyKindType || resolved.genericValue;
    if (lk && e.limitedUp && e.limitedUp[lk]) limitedBonus = e.limitedUp[lk];
    const damage = calcDamage({
      attack: attacker.attack, defence: resolved.defence || 0,
      align: attacker.align, targetAlign: resolved.align,
      disc: disc, damageUp: e.damageUp || 0, damageDown: e.damageDown || 0,
      vsBadConditionUp: e.vsBadConditionUp || 0, targetConditionBad: isConditionBad(resolved),
      chargeDiscUp: e.chargeDiscUp || 0, chargeDiscDown: e.chargeDiscDown || 0,
      weakWater: e.weakWater || 0, weakBlast: e.weakBlast || 0, weakCharge: e.weakCharge || 0,
      chargeCount: chargeCount !== undefined ? chargeCount : (e.chargeCount || 0),
      arena: 0, orderIndex: orderIndex || 0, rand: rand,
      targetDamageUp: isDamageUpState(resolved),
      limitedBonus,
    });
    const before = resolved.hp;
    dealt += applyDamage(resolved, damage);
    totalDamage += damage;
    if (isDead(resolved)) { anyKilled = true; if (before > 0) kills++; }
    // 被击方回蓝：adjustAddedMp(被击方, 40/60, mode=2) = floor(40 × rateGainMpDef × buffs)
    if (!isDead(resolved)) {
      resolved.mp = (resolved.mp || 0) + Math.floor(40 * (resolved.rateGainMpDef || 1.0));
    }
  }
  return { target: sel.target, damage: totalDamage, dealt, killed: anyKilled, kills, win: isEliminated(enemies) };
}

/**
 * 一场战斗的最小结算（吃 battle.js 输入 → 吐 settlement.js 回执）。
 * 当前支持：单波、玩家一次普通攻击（单体）、胜负判定。敌方 AI / 多回合 / 连携为后续项。
 * @returns 原生结果对象（与 settlement.js 校验字段对齐）
 */
function resolveBattle({ player, wave, disc, effects, rand }) {
  const enemies = (wave && wave.enemyList) || [];
  const r = resolveAttack({ attacker: player, enemies, disc, effects, rand });
  const totalDamage = r.damage;
  const killNum = enemies.filter(e => isDead(e)).length;
  const hpRemain = player && player.maxHp ? Math.round(player.hp / player.maxHp * 100) : 100;
  return {
    result: r.win ? 'SUCCESSFUL' : 'FAILED',
    failedType: r.win ? 'NONE' : 'GAMEOVER',
    totalWave: 1,
    totalTurn: 1,
    continueNum: 0,
    clearTime: 0,
    killNum,
    deadNum: 0,
    waveList: [{ totalDamage, mostDamage: totalDamage }],
    playerList: [{ hp: player && player.hp, mp: (player && player.mp) || 0 }],
    enemyList: enemies.map(e => ({ enemyKey: e.enemyKey, hpRemain: e.hp })),
    rateHp: hpRemain,
    diskAcceleNum: 0, diskBlastNum: 0, diskChargeNum: 0,
    connectNum: 0, skillNum: 0, magiaNum: 0, doppelNum: 0,
    chargeMax: 0,
  };
}

// 敌方/自动 AI 选目标（QbLogicTarget::getTargetByAiDirect 跳转表 0x100d07a98，aiType 1-10）
// 1/2/3/10=随机、4=最低HP、5=队长、6=元素优势、7=最高MP、8=已挂异常、9=非队长；
// 每个策略均有 30% 概率回落随机（getRand(100) > 69）
// opts: { rand100, randPick } 注入随机源便于测试
function aiTarget(players, aiType, attacker, opts) {
  const alive = (players || []).filter(p => !isDead(p));
  if (!alive.length) return null;
  if (alive.length === 1) return alive[0];
  const o = opts || {};
  const r100 = o.rand100 !== undefined ? o.rand100 : Math.random() * 100;
  const pick = o.randPick !== undefined ? o.randPick : Math.random();
  if (r100 > 69) return alive[Math.floor(pick * alive.length)]; // 30% 回落随机
  const t = aiType || 1;
  if (t === 4) return alive.reduce((a, b) => ((a.hp || 0) <= (b.hp || 0) ? a : b));            // 最低 HP
  if (t === 5) return alive.find(p => p.isLeader) || alive[0];                                 // 队长
  if (t === 6 && attacker) {                                                                    // 元素优势
    return alive.reduce((a, b) => (alignmentRate(attacker.align, a.align) >= alignmentRate(attacker.align, b.align) ? a : b));
  }
  if (t === 7) return alive.reduce((a, b) => ((a.mp || 0) >= (b.mp || 0) ? a : b));            // 最高 MP
  if (t === 8) return alive.find(p => isConditionBad(p)) || alive[0];                          // 已挂异常
  if (t === 9) return alive.find(p => !p.isLeader) || alive[0];                                // 非队长
  // 默认 1/2/3/10：均匀随机
  return alive[Math.floor(pick * alive.length)];
}

// 盘种数字 → 名称
const DISC_NAMES = { 1: 'NORMAL', 2: 'BLAST_H', 3: 'BLAST_V', 4: 'ACCELE', 5: 'CHARGE' };
function discName(num) { return DISC_NAMES[num] || 'NORMAL'; }

// 客户端盘名 → 原生盘种枚举（battle.js 用 MPUP/RANGE_H/RANGE_V/CHARGE）
const CLIENT_DISC = { MPUP: 4, RANGE_H: 2, RANGE_V: 3, CHARGE: 5, NORMAL: 1 };
function clientDiscToNum(name) { return CLIENT_DISC[name] || 1; }

// 洗牌（QbDiscPool::shuffle 的随机排序近似为 Fisher-Yates）
function shuffleDiscs(pool) {
  const a = (pool || []).slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 抽 n 张盘（洗牌后取前 n），返回盘名数组
function drawDiscs(pool, n) {
  return shuffleDiscs(pool).slice(0, n).map(discName);
}

// 是否被晕（跳过回合；QbUnit::isStatus(BAD_STUN) 的简化）
function isStunned(unit) {
  return !!(unit && unit.statuses && unit.statuses.some(s => s.type === 'STUN' && s.turn > 0));
}

// 是否被魅惑（行动不能组 bit7 一员：魅了/晕/束缚均无法行动；离线 2.2.1 无「攻击友军」行为）
function isCharmed(unit) {
  return !!(unit && unit.statuses && unit.statuses.some(s => s.type === 'CHARM' && s.turn > 0));
}

// 是否无法行动（行动不能组 bit7：魅了 + 晕 + 束缚；isEnabledAction/isEnabledArt 测 0x80）
function isImmobile(unit) {
  return isStunned(unit) || isCharmed(unit) || !!(unit && unit.statuses && unit.statuses.some(s => s.type === 'RESTRAINT' && s.turn > 0));
}

// 是否处于异常状态（QbUnit::isCurrentConditionBad：有任一坏状态位）
function isConditionBad(unit) {
  return !!(unit && unit.statuses && unit.statuses.some(s => s.turn > 0));
}

// 是否受伤害×1.2（bit12：各组第2档 晕/束缚/燒傷/呪い/暗闇/幻惑；calcDamageByPower isStatus(12)）
function isDamageUpState(unit) {
  return !!(unit && unit.statuses && unit.statuses.some(s =>
    (s.type === 'STUN' || s.type === 'RESTRAINT' || s.type === 'BURN' || s.type === 'CURSE' || s.type === 'DARKNESS' || s.type === 'DAZZLE') && s.turn > 0));
}

// 是否无法回复 HP（bit13：束缚/呪い/幻惑 各组第3档 + HP回復禁止；healHp 检查位 13）
function isNoHeal(unit) {
  return !!(unit && unit.statuses && unit.statuses.some(s =>
    (s.type === 'RESTRAINT' || s.type === 'CURSE' || s.type === 'DAZZLE' || s.type === 'INVALID_HEAL_HP') && s.turn > 0));
}

// 命中率：雾系组（雾/暗闇/幻惑，bit9）→ isMissAttack → miss（离线 2.2.1 为布尔 miss，无 25/35/50 档位）
function hitRate(unit) {
  if (unit && unit.statuses && unit.statuses.some(s => (s.type === 'FOG' || s.type === 'DARKNESS' || s.type === 'DAZZLE') && s.turn > 0)) return 0;
  return 1.0;
}

// 是否被禁 Magia/技能（BAD_BAN_MAGIA / BAD_BAN_SKILL）
function isBanned(unit, type) {
  return !!(unit && unit.statuses && unit.statuses.some(s => s.type === type && s.turn > 0));
}

// 一回合：玩家抽 3 盘攻击（含 MP 回蓝，晕者跳过）+ Magia/Doppel 自动触发 + Connect 链接 + 敌方全体反击
function resolveTurn({ players, enemies, discPool, discs, effects, magia, doppel, connect, rand, aiOpts, lockOnPos }) {
  let totalDamage = 0, mostDamage = 0, killNum = 0, deadNum = 0;
  let diskAccele = 0, diskBlast = 0, diskCharge = 0, magiaNum = 0, doppelNum = 0, connectNum = 0;
  const drawn = (discPool && discPool.length) ? drawDiscs(discPool, 3) : (discs || (effects && effects.discs) || ['NORMAL']);
  // 盘链（checkChainCombo + applyChain）：Accele 链全体 +200 MP；Charge 链加蓄力值
  const chain = applyChain({
    discTypes: drawn.map(discToType),
    cComboPlusLevel: (effects && effects.cComboPlusLevel) || 0,
    chargeCount: (effects && effects.chargeCount) || 0,
  });
  if (chain.acceleChain) {
    for (const u of (players || [])) if (!isDead(u)) u.mp = (u.mp || 0) + chain.mpGainAll;
  }
  let cc = chain.chargeCount;
  // 锁定目标（UI 点选的敌方格位）：锁定=该单位；未锁定/已死=引擎自动（首个存活/挑衅/范围）
  const lock = lockOnPos ? ((enemies || []).find(e => e.pos === lockOnPos && !isDead(e)) || null) : null;
  drawn.forEach((disc, i) => {
    const p = (players || []).find(x => !isDead(x) && !isImmobile(x));
    if (!p) return;
    if (disc === 'ACCELE') diskAccele++;
    else if (disc === 'BLAST_H' || disc === 'BLAST_V') diskBlast++;
    else if (disc === 'CHARGE') diskCharge++;
    const r = resolveAttack({ attacker: p, enemies, disc, effects, rand, orderIndex: i, chargeCount: cc, lockOnTarget: lock });
    totalDamage += r.damage;
    if (r.damage > mostDamage) mostDamage = r.damage;
    if (r.killed) killNum += (r.kills || 0);
    if (disc === 'CHARGE') cc += 1; // 每张蓄力盘 +1 蓄力
    const mp = calcMpGain({ discType: discToType(disc), order: i, isLeader: !!p.isLeader, mp: p.mp, rateGainMpAtk: p.rateGainMpAtk || 1.0, over100Buff: p.over100Buff || 0, blastExtraMp: 0 });
    p.mp = (p.mp || 0) + mp; // addMp 无上限钳制（MP 可溢到 200% 放 Doppel）
    if (isEliminated(enemies)) return;
  });
  // Magia 自动触发（MP 攒满时放；禁 Magia 者跳过）
  if (magia) {
    const caster = (players || []).find(x => !isDead(x) && !isImmobile(x) && !isBanned(x, 'BAN_MAGIA') && (x.mp || 0) >= (magia.cost || 1000));
    if (caster && !isEliminated(enemies)) {
      const m = resolveMagia({ attacker: caster, enemies, magiaEffect: magia.effect, mpCost: magia.cost, rand, targetType: magia.targetType });
      if (m.damage > 0) { totalDamage += m.damage; if (m.damage > mostDamage) mostDamage = m.damage; }
      if (m.killed) killNum += (m.kills || 0);
      magiaNum++;
    }
  }
  // Doppel 自动触发（MP 溢到 200% 时放；禁 Magia 者跳过；checkEnabledDoppel 需 MP≥2000）
  if (doppel) {
    const caster = (players || []).find(x => !isDead(x) && !isImmobile(x) && !isBanned(x, 'BAN_MAGIA') && (x.mp || 0) >= (doppel.cost || 2000));
    if (caster && !isEliminated(enemies)) {
      const m = resolveMagia({ attacker: caster, enemies, magiaEffect: doppel.effect, mpCost: doppel.cost, rand, isDoppel: true, doppelUp: (effects && effects.doppelUp) || 0, targetType: doppel.targetType });
      if (m.damage > 0) { totalDamage += m.damage; if (m.damage > mostDamage) mostDamage = m.damage; }
      if (m.killed) killNum += (m.kills || 0);
      doppelNum++;
    }
  }
  // Connect 触发（2+ 存活玩家时链接，施加连携技能）
  if (connect && !isEliminated(enemies)) {
    const alive = (players || []).filter(x => !isDead(x));
    if (alive.length >= 2) {
      const connectee = alive[1];
      const target = (enemies || []).find(x => !isDead(x));
      for (const art of connect.arts) {
        const rc = resolveConnect({ connectee, connectArt: art, target, rand });
        if (rc.damage > 0) { totalDamage += rc.damage; if (rc.damage > mostDamage) mostDamage = rc.damage; if (isDead(target)) killNum++; }
      }
      connectNum++;
    }
  }
  // 敌方反击（行动不能组 bit7：魅了/晕/束缚者跳过；AI 类型选目标；MP 攒满放 Magia/Doppel；盘池随机选盘）
  // resolveBattle 契约：先给每个敌方单位定盘+定目标（tickets），再按序结算——前面的击杀不改变后面已定的目标
  const enemyTickets = [];
  for (const e of (enemies || []).filter(x => !isDead(x) && !isImmobile(x) && !(x.part && (x.attack || 0) <= 0))) {
    const t = aiTarget(players, e.ai, e, aiOpts);
    if (!t) break;
    if (e.doppel && (e.mp || 0) >= (e.doppel.cost || 2000)) { enemyTickets.push({ e, kind: 'doppel' }); continue; }
    if (e.magia && (e.mp || 0) >= (e.magia.cost || 1000)) { enemyTickets.push({ e, kind: 'magia' }); continue; }
    const disc = (e.discPool && e.discPool.length) ? drawDiscs(e.discPool, 1)[0] : 'NORMAL';
    enemyTickets.push({ e, kind: 'disc', disc, target: t });
  }
  for (const tk of enemyTickets) {
    if (isEliminated(players)) break;
    const e = tk.e;
    if (tk.kind === 'doppel') { resolveMagia({ attacker: e, enemies: players, magiaEffect: e.doppel.effect, mpCost: e.doppel.cost, rand, isDoppel: true, targetType: e.doppel.targetType }); continue; }
    if (tk.kind === 'magia') { resolveMagia({ attacker: e, enemies: players, magiaEffect: e.magia.effect, mpCost: e.magia.cost, rand, targetType: e.magia.targetType }); continue; }
    // 目标段（锁定=AI选择 → 挑衅 → 范围 → 保护）复用 resolveAttack
    const r = resolveAttack({ attacker: e, enemies: players, disc: tk.disc, effects: {}, rand, lockOnTarget: tk.target });
    if (r.killed) {
      deadNum++;
      // 苏生记忆：死者持有 RESURRECT 时以 round(maxHp×effect/1000) 复活，一次性消耗（QbUnit::revive）
      for (const p of players) {
        if (isDead(p) && (p.resurrect || 0) > 0) {
          p.hp = Math.round((p.maxHp || p.hp) * p.resurrect / 1000);
          p.resurrect = 0;
        }
      }
    }
    // 敌方 MP 回蓝（盘种基础 × rateGainMpAtk）
    e.mp = (e.mp || 0) + calcMpGain({ discType: discToType(tk.disc), order: 0, mp: e.mp, rateGainMpAtk: e.rateGainMpAtk || 1.0, over100Buff: 0 });
  }
  return { totalDamage, mostDamage, killNum, deadNum, diskAccele, diskBlast, diskCharge, magiaNum, doppelNum, connectNum };
}

// 多回合完整战斗（多波次，简化敌方 AI；每回合从盘池抽 3 张）
// Boss 部位链接（QbCampEnemy::linkBoss）：部位 posBody>0 → 链到本体；部位 HP 从本体继承（数据里全部为 0，运行时取本体 maxHp）
function linkBossParts(waves) {
  for (const w of (waves || [])) {
    for (const part of (w.enemyList || []).filter(e => e.part)) {
      const body = (w.enemyList || []).find(e => !e.part && e.pos === part.posBody);
      if (body) {
        part.body = body;
        part.maxHp = body.maxHp;
        part.hp = body.maxHp;
      }
    }
  }
  return waves;
}

// 特殊胜负规则（offline/src/settlement.js 的 victoryRule 对齐）：
// - 默认：全部波次全灭（totalWave=波数、killNum≥requiredKills）
// - survive-turn-limit-v1：回合上限到达且有人存活即胜（波次计满）
// - rebel1065-turn-or-elimination-v1：全灭或回合上限存活（波次可不满，但 totalWave>0）
// - bell1061-three-or-elimination-v1：3 回合内全灭（与默认一致，回合上限=3）
// onTurn 钩子（可选异步）：每回合出手前调用，返回该回合的盘（如 UI 选盘）；
// 返回 null/undefined 时按盘池随机抽（自动战斗）。onTurn 存在时 resolveQuest 返回 Promise。
async function resolveQuest({ players, waves, discPool, discs, effects, magia, doppel, connect, turnLimit, rand, victoryRule, onTurn }) {
  const waveList = (waves || []).map(w => ({
    enemyList: (w.enemyList || []).map(e => ({ ...e, hp: e.hpStart || e.hp })),
  }));
  linkBossParts(waveList);
  let turn = 0, killNum = 0, deadNum = 0;
  let diskAcceleNum = 0, diskBlastNum = 0, diskChargeNum = 0, magiaNum = 0, doppelNum = 0, connectNum = 0;
  const resultWaveList = [];
  const rule = victoryRule || null;
  const limit = (rule && rule.turnLimit) || turnLimit || 99;
  let allClear = true;

  for (let wi = 0; wi < waveList.length; wi++) {
    const wave = waveList[wi];
    let waveDamage = 0, waveMax = 0;
    while (turn < limit && !isEliminated(wave.enemyList) && !isEliminated(players)) {
      turn++;
      let chosen = null;
      if (onTurn) chosen = await onTurn({ players, enemies: wave.enemyList, discPool, turn, wave: wi + 1, waveCount: waveList.length, limit });
      // onTurn 返回：盘数组，或 {discs, target}（目标=UI 点选的敌方格位）
      const chosenDiscs = Array.isArray(chosen) ? chosen : (chosen && chosen.discs);
      const lockOnPos = chosen && !Array.isArray(chosen) && chosen.target ? chosen.target : null;
      const r = resolveTurn({ players, enemies: wave.enemyList, discPool, discs: chosenDiscs && chosenDiscs.length ? chosenDiscs : discs, effects, magia, doppel, connect, rand, lockOnPos });
      waveDamage += r.totalDamage;
      waveMax = Math.max(waveMax, r.mostDamage);
      killNum += r.killNum;
      deadNum += r.deadNum;
      diskAcceleNum += r.diskAccele;
      diskBlastNum += r.diskBlast;
      diskChargeNum += r.diskCharge;
      magiaNum += r.magiaNum;
      doppelNum += r.doppelNum;
      connectNum += r.connectNum;
    }
    resultWaveList.push({ totalDamage: waveDamage, mostDamage: waveMax });
    if (!isEliminated(wave.enemyList)) { allClear = false; break; }
    if (isEliminated(players) || turn >= limit) break;
  }

  const cleared = allClear && waveList.length > 0 && waveList.every(w => isEliminated(w.enemyList));
  const survivedAtLimit = turn >= limit && players.some(p => !isDead(p)) && resultWaveList.length > 0;
  let win = cleared;
  if (rule && (rule.policy === 'survive-turn-limit-v1' || rule.policy === 'rebel1065-turn-or-elimination-v1')) {
    // 回合上限存活即胜（rebel 允许波次不满；survive 的实际关卡在最后一波到达上限，波次计满）
    win = cleared || survivedAtLimit;
  }
  // killNum 语义（settlement）：累计击倒事件，含部位随本体消灭、复活后再被击倒
  const killTotal = waveList.flatMap(w => w.enemyList).reduce((s, e) => s + (e.defeatedCount || 0), 0);
  const enemyList = [];
  waveList.forEach(w => w.enemyList.forEach(e => enemyList.push({ enemyKey: e.enemyKey, hpRemain: e.hp })));
  return {
    result: win ? 'SUCCESSFUL' : 'FAILED',
    failedType: win ? 'NONE' : 'GAMEOVER',
    totalWave: resultWaveList.length, totalTurn: turn, continueNum: 0, clearTime: 0,
    killNum: killTotal, deadNum,
    waveList: resultWaveList,
    // 结算合同（offline/src/settlement.js validateResult）：每行回显输入属性 + pos/cardId 匹配
    playerList: players.map(p => ({
      cardId: p.cardId, pos: p.pos, hp: p.maxHp, hpRemain: p.hp, mpRemain: p.mp || 0,
      attack: p.attack, defence: p.defence, blast: p.blast || 0, charge: p.charge || 0, mpup: p.mpup || 0,
      rateGainMpAtk: p.rateGainMpAtkRaw || 1000, rateGainMpDef: p.rateGainMpDefRaw || 1000,
    })),
    enemyList,
    rateHp: players.length ? Math.round(players[0].hp / (players[0].maxHp || 1) * 100) : 0,
    diskAcceleNum, diskBlastNum, diskChargeNum,
    connectNum, skillNum: 0, magiaNum, doppelNum, chargeMax: 0,
  };
}

// 找一个保护 target 的存活保护者（QbCamp::scanProtectUnit 简化版：忽略保护分=克制×效果的排序）
function findProtector(units, target) {
  return (units || []).find(u => u && u !== target && u.protectTarget === target && !isDead(u)) || null;
}

// 保护结算：目标被保护时改打保护者（QbLogicTarget::getProtectResolvedTarget）
function resolveProtect(target, units) {
  return findProtector(units, target) || target;
}

// Magia / Doppel 结算：消耗 MP，造成伤害（复用 calcDamage + artEffect；Doppel 计入 doppelUp）
// magiaEffect/doppelEffect 为效果千分比（如 3000 = 300%），mpCost 为千分比 MP（Magia 1000=100%，Doppel 2000=200%）
// targetType 来自 Magia/Doppel 的 ATTACK art 的 target 字段：'ONE' 单体、'ALL' 全体、'RANDOMn' 随机 n 个（每目标全额伤害，一次随机）
function resolveMagia({ attacker, enemies, magiaEffect, mpCost, rand, arena, isDoppel, doppelUp, targetType }) {
  if ((attacker.mp || 0) < (mpCost || 0)) return { ok: false, damage: 0, mp: attacker.mp || 0 };
  attacker.mp = (attacker.mp || 0) - (mpCost || 0);
  const alive = (enemies || []).filter(e => !isDead(e));
  if (!alive.length) return { ok: true, damage: 0, mp: attacker.mp, win: true };
  const tt = targetType || 'ONE';
  let targets;
  if (tt === 'ALL') targets = alive;
  else if (/^RANDOM([1-9])$/.test(tt)) {
    const n = Math.min(parseInt(tt.slice(6), 10), alive.length);
    targets = shuffleDiscs(alive).slice(0, n);
  } else targets = alive.slice(0, 1);
  let totalDamage = 0, anyKilled = false, kills = 0;
  for (const t of targets) {
    const resolved = resolveProtect(t, enemies);
    const damage = calcDamage({
      attack: attacker.attack, defence: resolved.defence || 0,
      align: attacker.align, targetAlign: resolved.align,
      disc: 'NORMAL', artEffect: (magiaEffect || 0) / 1000, rand,
      arena: arena || 0, magia: true, // 竞技场 Magia ×0.5
      isDoppel: !!isDoppel, doppelUp: doppelUp || 0, // Doppel伤害UP 仅 Doppel 攻击计入
      targetDamageUp: isDamageUpState(resolved),
      targetConditionBad: isConditionBad(resolved),
    });
    const before = resolved.hp;
    applyDamage(resolved, damage);
    totalDamage += damage;
    if (isDead(resolved)) { anyKilled = true; if (before > 0) kills++; }
  }
  return { ok: true, damage: totalDamage, mp: attacker.mp, killed: anyKilled, kills, win: isEliminated(enemies) };
}

// 状态异常 DOT（毒/烧）每回合伤害（QbUnit::updateTurnEvent 的 applyDamage(mode=7)）
// DOT = (int)clamp(effect, 0, 300) / 1000 × maxHp（截断），再 clamp 到 10000
function dotDamage(effect, maxHp) {
  const eff = clamp(effect || 0, 0, 300);
  const raw = Math.trunc(eff / 1000 * (maxHp || 0));
  return clamp(raw, 0, 10000);
}

// HP 回复（QbUnit::healHp）：mode=0 百分比（effect/1000×maxHp，截断取整），mode=1 固定值；钳到 maxHp
// 无法回复 HP（bit13：束缚/呪い/幻惑/HP回復禁止）时回复量 = 0
function healHp(unit, healValue, mode) {
  if (isNoHeal(unit)) return 0;
  let heal = healValue;
  if (!(mode & 1)) heal = Math.trunc((healValue || 0) / 1000 * (unit.maxHp || 0));
  const before = unit.hp;
  unit.hp = Math.min(unit.maxHp || unit.hp, before + heal);
  return unit.hp - before;
}

// 连携（Connect）：把连携技能的效果施加到被连携角色
// HEAL/HP→回血；BUFF/DAMAGE_UP→增益；ATTACK→追击伤害；DEBUFF/ATTACK|DEFENSE|DAMAGE|RESIST→对目标减益；REVOKE→解除被连携者的异常
function resolveConnect({ connectee, connectArt, target, rand }) {
  const art = connectArt;
  let heal = 0, damageUp = 0, damage = 0;
  if (!art) return { heal, damageUp, damage, connectee };
  if (art.code === 'HEAL' && art.sub === 'HP') {
    heal = healHp(connectee, art.effect || 0, 0);
  } else if (art.code === 'BUFF') {
    if (art.sub === 'DAMAGE_UP') {
      connectee.damageUp = (connectee.damageUp || 0) + (art.effect || 0);
      damageUp = art.effect || 0;
    }
  } else if (art.code === 'ATTACK' && target) {
    damage = calcDamage({
      attack: connectee.attack, defence: target.defence || 0,
      align: connectee.align, targetAlign: target.align,
      disc: 'NORMAL', artEffect: (art.effect || 0) / 1000, rand,
    });
    applyDamage(target, damage);
  } else if (art.code === 'DEBUFF' && target) {
    const eff = art.effect || 0;
    if (art.sub === 'ATTACK') target.attackDebuff = (target.attackDebuff || 0) + eff;
    else if (art.sub === 'DEFENSE') target.defenseDebuff = (target.defenseDebuff || 0) + eff;
    else if (art.sub === 'DAMAGE') target.damageDown = (target.damageDown || 0) + eff;
    else if (art.sub === 'RESIST') target.resistDebuff = (target.resistDebuff || 0) + eff;
  } else if (art.code === 'REVOKE') {
    // 解除异常（REVOKE/BAD）：清除被连携者的状态异常
    connectee.statuses = [];
  }
  return { heal, damageUp, damage, connectee };
}

// 状态异常回合末结算（QbUnit::updateTurnEvent）：DOT组（毒/燒/咒，bit8 门控 trigger17）+ 持续回合递减
// DOT = clamp(effect,0,300)/1000×maxHp，上限 10000
// raid/魔女戦单位（QuestType 6/7，bit2）不能被 DOT 击杀：最多打到 1 HP
// unit.statuses = [{ type:'POISON'|'BURN'|'CURSE', effect:千分比, turn:剩余回合 }]
function resolveStatusTurn(unit) {
  let dot = 0;
  const list = unit.statuses || [];
  for (const s of list) {
    if (s.type === 'POISON' || s.type === 'BURN' || s.type === 'CURSE') {
      dot += dotDamage(s.effect, unit.maxHp);
    }
    s.turn = (s.turn || 0) - 1;
  }
  if ((unit.questType === 6 || unit.questType === 7) && dot >= (unit.hp || 0)) dot = Math.max(0, (unit.hp || 0) - 1); // raid 单位不致死
  if (dot > 0) applyDamage(unit, dot);
  unit.statuses = list.filter(s => s.turn > 0);
  return { dot, statuses: unit.statuses };
}

// 解析 artList → 战斗效果（两遍：先探测弱化=异常状态，再汇总增伤；CONDITION_GOOD 仅目标无异常、CONDITION_BAD 仅目标异常时生效）
// 另取 RESURRECT 苏生记忆：code=RESURRECT、target=ONE、effect=复活量千分比（QbArtBehaviorResurrect::resolve → round(maxHp×effect/1000)）
function parseArts(artList) {
  const e = { damageUp: 0, damageDown: 0, doppelUp: 0, vsBadConditionUp: 0, chargeDiscUp: 0, chargeDiscDown: 0, weakWater: 0, weakBlast: 0, weakCharge: 0, limitedUp: {}, resurrect: 0 };
  let targetBad = false;
  for (const a of (artList || [])) {
    if (a.sub === 'WEAK_WATER' || a.sub === 'WEAK_BLAST' || a.sub === 'WEAK_CHARGE_DONE') targetBad = true;
  }
  for (const a of (artList || [])) {
    const code = a.code, sub = a.sub, eff = a.effect || 0;
    if (sub === 'DAMAGE_UP') {
      if (code === 'LIMITED_ENEMY_TYPE') {
        // 限定敌人类型增伤：genericValue（WITCH 等敌人种类）匹配才生效
        const gv = a.genericValue;
        if (gv) e.limitedUp[gv] = (e.limitedUp[gv] || 0) + eff;
      } else if (code === 'CONDITION_GOOD') { if (!targetBad) e.damageUp += eff; }
      else if (code === 'CONDITION_BAD') e.vsBadConditionUp += eff;  // 敌状态异常时伤害UP
      else e.damageUp += eff;
    } else if (sub === 'DAMAGE_DOWN') e.damageDown += eff;
    else if (sub === 'WEAK_WATER') e.weakWater = -eff;
    else if (sub === 'WEAK_BLAST') e.weakBlast = -eff;
    else if (sub === 'WEAK_CHARGE_DONE') e.weakCharge = -eff;
    else if (sub === 'CHARGING') { code === 'DEBUFF' ? e.chargeDiscDown += eff : e.chargeDiscUp += eff; } // Charge盘伤害UP/DOWN
    else if (sub === 'DOPPEL') e.doppelUp += eff;  // Doppel伤害UP（仅 Doppel 攻击时计入 gain sum）
    if (code === 'RESURRECT') e.resurrect = Math.max(e.resurrect, eff);  // 苏生记忆：复活量千分比（取最大）
  }
  return e;
}

// 解析 Magia/Doppel：从 magiaList/doppelList 里找指定 id，artId 解析成 art 对象，取 ATTACK 效果 + 目标类型 + MP 消耗
function parseMagia(magiaList, magiaId, artList) {
  const m = (magiaList || []).find(x => x.magiaId === magiaId);
  if (!m) return null;
  const arts = (m.artList || []).map(id => (artList || []).find(a => a.artId === id)).filter(Boolean);
  const attack = arts.find(a => a.code === 'ATTACK');
  return { effect: attack ? attack.effect : 0, targetType: attack && attack.target ? attack.target : 'ONE', cost: 1000 };
}
function parseDoppel(doppelList, doppelId, artList) {
  const d = (doppelList || []).find(x => x.doppelId === doppelId);
  if (!d) return null;
  const arts = (d.artList || []).map(id => (artList || []).find(a => a.artId === id)).filter(Boolean);
  const attack = arts.find(a => a.code === 'ATTACK');
  return { effect: attack ? attack.effect : 0, targetType: attack && attack.target ? attack.target : 'ONE', cost: 2000 };  // checkEnabledDoppel 需 MP≥200%
}

// 解析连携(Connect)：connectList 的 artId → artList 里的 art 对象
function parseConnect(connectList, connectId, artList) {
  const c = (connectList || []).find(x => x.connectId === connectId);
  if (!c) return null;
  const arts = (c.artList || []).map(id => (artList || []).find(a => a.artId === id)).filter(Boolean);
  return arts.length ? { arts } : null;
}

// 原生战斗输入适配层：battle.js 的 native input → resolveQuest → settlement.js 回执
function resolveNativeBattle(input) {
  const players = (input.playerList || []).map(p => ({
    attack: p.attack, defence: p.defence, hp: p.hp || p.hpStart, maxHp: p.hp || p.hpStart,
    align: p.align, mp: 0, pos: p.pos, disc: p.disc, cardId: p.cardId,
    isLeader: !!p.leader,
    blast: p.blast || 0, charge: p.charge || 0, mpup: p.mpup || 0,
    rateGainMpAtk: (p.rateGainMpAtk || 1000) / 1000,  // 千分比 → 倍率
    rateGainMpDef: (p.rateGainMpDef || 1000) / 1000,
    rateGainMpAtkRaw: p.rateGainMpAtk || 1000, rateGainMpDefRaw: p.rateGainMpDef || 1000,
  }));
  const waves = (input.waveList || []).map((w, wi) => ({
    enemyList: (w.enemyList || []).map((en, ei) => {
      const pool = [];
      for (let i = 1; i <= 3; i++) {
        const t = en['discType' + i];
        if (t) pool.push(clientDiscToNum(t));
      }
      return {
        pos: en.pos, hp: en.hp || en.hpStart, maxHp: en.hp || en.hpStart,
        attack: en.attack, defence: en.defence, align: en.align,
        // 键缺省时按主机入场约定补派 w<波>-e<序>（battle.js：enemyKey=id+'-w'+wi+'-e'+ei 的前缀格式）
        enemyKey: en.enemyKey || ('w' + wi + '-e' + ei),
        enemyKindType: en.enemyKindType, genericValue: en.genericValue,
        discPool: pool, ai: en.ai, action: en.action, mp: 0,
        posBody: en.posBody || 0, part: (en.posBody || 0) > 0,
        rateGainMpAtk: (en.rateGainMpAtk || 1000) / 1000,
        rateGainMpDef: (en.rateGainMpDef || 1000) / 1000,
      };
    }),
  }));
  // Boss 部位链接（QbCampEnemy::linkBoss）：部位 posBody>0 → 链到本体；部位 HP 从本体继承（数据里全部为 0，运行时取本体 maxHp）
  linkBossParts(waves);
  // 敌方 Magia/Doppel：enemy 的 magiaId/doppelId（或 doppelMagiaId）→ magiaList/doppelList 解析
  for (const w of waves) {
    for (const e of w.enemyList) {
      const src = (input.waveList || []).flatMap(x => x.enemyList || []).find(x => x.pos === e.pos);
      const magiaId = src ? src.magiaId : 0;
      const doppelId = src ? (src.doppelId || src.doppelMagiaId) : 0;
      e.magia = magiaId ? parseMagia(input.magiaList, magiaId, input.artList) : null;
      e.doppel = doppelId ? parseDoppel(input.doppelList, doppelId, input.artList) : null;
    }
  }
  // 苏生记忆：玩家的 memoriaList → RESURRECT art 的复活量千分比（QbArtBehaviorResurrect::resolve）
  const resMap = {};
  for (const a of (input.artList || [])) {
    if (a.code === 'RESURRECT') resMap[a.artId] = a.effect || 0;
  }
  for (const p of players) {
    const ids = (input.playerList || []).find(x => x.pos === p.pos)?.memoriaList || [];
    let eff = 0;
    for (const mid of ids) {
      const mem = (input.memoriaList || []).find(m => m.memoriaId === mid);
      if (!mem) continue;
      for (const aid of (mem.artList || [])) {
        if (resMap[aid] > eff) eff = resMap[aid];
      }
    }
    p.resurrect = eff;
  }
  const effects = parseArts(input.artList);
  // 盘池：所有玩家的盘集合（discType1..5，客户端名 → 原生枚举）
  const discPool = [];
  for (const p of (input.playerList || [])) {
    for (let i = 1; i <= 5; i++) {
      const t = p['discType' + i];
      if (t) discPool.push(clientDiscToNum(t));
    }
    if (Array.isArray(p.disc)) discPool.push(...p.disc);
  }
  // Magia / Doppel / Connect：首个玩家的 magiaId/doppelId/connectId → 效果/消耗
  const firstPlayer = (input.playerList || [])[0];
  const magia = firstPlayer && firstPlayer.magiaId ? parseMagia(input.magiaList, firstPlayer.magiaId, input.artList) : null;
  const doppel = firstPlayer && firstPlayer.doppelId ? parseDoppel(input.doppelList, firstPlayer.doppelId, input.artList) : null;
  const connect = firstPlayer && firstPlayer.connectId ? parseConnect(input.connectList, firstPlayer.connectId, input.artList) : null;
  const turnLimit = (input.scenario && input.scenario.limitTurn) || 99;
  return resolveQuest({ players, waves, discPool: discPool.length ? discPool : null, effects, magia, doppel, connect, turnLimit, rand: 0.05, victoryRule: input.victoryRule, onTurn: input.onTurn });
}

module.exports = { calcDamage, calcMpGain, getAttackGainMp, adjustAddedMp, calcChargeComboValue, checkChainCombo, applyChain, resolveProvoke, resolveAttackTarget, findProvokeUnit, targetShape, gridOf, isDead, isStunned, isCharmed, isImmobile, isConditionBad, isDamageUpState, isNoHeal, hitRate, applyDamage, isEliminated, resolveAttack, resolveBattle, resolveTurn, resolveQuest, aiTarget, findProtector, resolveProtect, resolveMagia, dotDamage, healHp, resolveConnect, resolveStatusTurn, parseArts, parseMagia, parseDoppel, parseConnect, resolveNativeBattle, linkBossParts, discName, discToType, clientDiscToNum, shuffleDiscs, drawDiscs, alignmentRate, K, DISC, STATUS, ALIGN, ALIGNMENT_MATRIX, chargeRate };
