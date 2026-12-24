/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// 教学战逐行核对 runner（通用：多编队 / 多波 / 教学手牌 / 自动续战）。
// 用法：node run-battle.cjs [battle.json] [每手盘型覆盖，分号隔手，逗号隔盘]
// 默认：按 naviWaveList 的手牌，每手取前 3 张（教学引导的顺序）。
const fs = require('node:fs');
const path = require('node:path');
const C = require('./combat.js');

const CN = { MPUP: 'ACCELE', RANGE_H: 'BLAST_H', RANGE_V: 'BLAST_V', CHARGE: 'CHARGE', NORMAL: 'NORMAL' };
const jsonPath = process.argv[2] || path.join(__dirname, 'fixtures', 'prologueBattle1.json');
const obj = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));

const rand = 0.05;
const players = (obj.playerList || []).map(p => ({
  attack: p.attack, defence: p.defence, hp: p.hp || p.hpStart, maxHp: p.hp || p.hpStart,
  align: p.align, mp: 0, pos: p.pos, isLeader: !!p.leader, name: p.name,
  rateGainMpAtk: 1.0, rateGainMpDef: 1.0,
}));
const discPoolAll = [];
for (const p of (obj.playerList || [])) {
  for (let i = 1; i <= 5; i++) { const t = p['discType' + i]; if (t) discPoolAll.push(C.clientDiscToNum(t)); }
}
const waves = (obj.waveList || []).map(w => {
  const enemyList = (w.enemyList || []).map(en => ({
    pos: en.pos, hp: en.hp || en.hpStart, maxHp: en.hp || en.hpStart, attack: en.attack, defence: en.defence,
    align: en.align, mp: 0, ai: en.ai, action: en.action, bossType: en.bossType, posBody: en.posBody,
    isBody: (en.posBody || 0) === 0 && (en.bossType || 0) !== 0,
    part: (en.posBody || 0) > 0,
    enemyKey: 'e' + en.pos, discPool: [1, 1, 1], rateGainMpAtk: 1.0, rateGainMpDef: 1.0, name: en.name,
  }));
  // Boss 部位链接：HP 从本体继承
  for (const part of enemyList.filter(e => e.part)) {
    const body = enemyList.find(e => !e.part && e.pos === part.posBody);
    if (body) { part.body = body; part.maxHp = body.maxHp; part.hp = body.maxHp; }
  }
  return { enemyList };
});

// 教学手牌（每波每手）
function scriptHands() {
  if (process.argv[3]) {
    return process.argv[3].split(';').map(h => h.split(',').map(n => CN[n] || n));
  }
  const out = [];
  for (const nw of (obj.naviWaveList || [])) {
    for (const d of (nw.openDisk || [])) {
      const a = [];
      for (let i = 0; i <= 4; i++) { const t = d['type' + i]; if (t) a.push(CN[t] || t); }
      if (a.length) out.push(a.slice(0, 3));
    }
  }
  return out;
}
const hands = scriptHands();

function fmtDmg(attack, defence, align, targetAlign, disc, chargeCount, order) {
  const hi = C.calcDamage({ attack, defence, align, targetAlign, disc, chargeCount, orderIndex: order, rand: 0 });
  const lo = C.calcDamage({ attack, defence, align, targetAlign, disc, chargeCount, orderIndex: order, rand: 0.099999 });
  const ex = C.calcDamage({ attack, defence, align, targetAlign, disc, chargeCount, orderIndex: order, rand });
  return `${ex}[${lo}..${hi}]`;
}

function aliveTargets(list) {
  // 部位随本体消灭（combat.js 的 syncParts/isEliminated 处理）
  return (list || []).filter(e => !C.isDead(e));
}

console.log('== ' + path.basename(jsonPath) + ' ==');
console.log('编队: ' + players.map(p => `${p.name}(${p.align},攻${p.attack}防${p.defence},HP${p.maxHp})`).join(' '));
console.log('波次: ' + waves.length + ' 手牌: ' + hands.map(h => h.join(',')).join(' | ') || '(无)');
console.log();

let handIndex = 0;
for (let wi = 0; wi < waves.length; wi++) {
  const enemies = waves[wi].enemyList;
  console.log(`====== 波 ${wi + 1} ======`);
  console.log('敌方: ' + enemies.map(e => `pos${e.pos}(${e.align},HP${e.hp},攻${e.attack}${e.isBody ? ',本体' : e.posBody ? ',部位' : ''})`).join(' '));
  let turn = 0;
  let cc = 0;
  // 教学手牌（本波的第一手）
  const guided = hands[handIndex++];
  const discsToPlay = guided ? guided : null;
  if (discsToPlay) {
    turn++;
    const chain = C.applyChain({ discTypes: discsToPlay.map(C.discToType), cComboPlusLevel: 0, chargeCount: cc });
    cc = chain.chargeCount;
    console.log(`── 教学手 ${discsToPlay.join(',')}（链=${chain.chainType || '无'}）──`);
    if (chain.acceleChain) console.log(`  Accele 链：全体 +${chain.mpGainAll} MP`);
    discsToPlay.forEach((disc, i) => {
      const attacker = players.find(p => !C.isDead(p));
      if (!attacker || !aliveTargets(enemies).length) return;
      const r = C.resolveAttack({ attacker, enemies, disc, effects: {}, rand, orderIndex: i, chargeCount: cc });
      const mpBefore = attacker.mp;
      const gain = C.calcMpGain({ discType: C.discToType(disc), order: i, isLeader: !!attacker.isLeader, mp: attacker.mp, rateGainMpAtk: 1.0, over100Buff: 0 });
      attacker.mp += gain;
      const tgt = r.target;
      const dmg = fmtDmg(attacker.attack, tgt ? tgt.defence : 0, attacker.align, tgt ? tgt.align : 'VOID', disc, cc, i);
      console.log(`  D${i + 1} ${disc.padEnd(8)} → pos${tgt ? tgt.pos : '-'}(${tgt ? tgt.align : '-'}) 伤害${dmg} 击破=${r.killed}  MP${mpBefore}→${attacker.mp}(+${gain})`);
      if (disc === 'CHARGE') cc += 1;
    });
    // 敌方反击
    for (const e of enemies.filter(x => !C.isDead(x) && !C.isImmobile(x) && x.attack > 0)) {
      const defender = players.find(p => !C.isDead(p));
      if (!defender) break;
      const dmg = fmtDmg(e.attack, defender.defence, e.align, defender.align, 'NORMAL', 0, 0);
      const d = C.calcDamage({ attack: e.attack, defence: defender.defence, align: e.align, targetAlign: defender.align, disc: 'NORMAL', rand });
      C.applyDamage(defender, d);
      defender.mp += Math.floor(40 * (defender.rateGainMpDef || 1));
      console.log(`  pos${e.pos}(${e.align}) → ${defender.name} 伤害${dmg} HP${defender.hp} MP→${defender.mp}`);
      if (players.every(p => C.isDead(p))) break;
    }
  }
  // 自动续战（盘池随机抽 3，直到本波全灭或队伍全灭）
  while (aliveTargets(enemies).length && players.some(p => !C.isDead(p)) && turn < 20) {
    turn++;
    const r = C.resolveTurn({ players, enemies, discPool: discPoolAll, effects: {}, rand, aiOpts: { rand100: 0 } });
    const rest = aliveTargets(enemies).map(e => 'pos' + e.pos + '(' + e.hp + ')').join(' ');
    console.log(`  自动回合${turn}: 伤害${r.totalDamage} 击破${r.killNum} 队伍HP${players.filter(p => !C.isDead(p)).map(p => p.hp).join('/')} 存活[${rest}]`);
  }
  const rest = aliveTargets(enemies);
  console.log(`波${wi + 1} 结果: ${rest.length === 0 ? 'CLEAR' : (players.every(p => C.isDead(p)) ? 'GAMEOVER' : '回合用尽')} 剩${rest.length} 回合${turn}`);
  console.log();
  if (rest.length || players.every(p => C.isDead(p))) break;
}

const allClear = waves.every(w => aliveTargets(w.enemyList).length === 0);
console.log('== 总结果 ==');
console.log('队伍: ' + players.map(p => `${p.name} HP${p.hp} MP${p.mp}`).join(' '));
console.log('胜负: ' + (allClear ? 'CLEAR' : (players.every(p => C.isDead(p)) ? 'GAMEOVER' : '未决')));
