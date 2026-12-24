/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// 教学战（prologueBattle1，场地 46400）逐行核对 runner。
// 用法：node run-battle.cjs [prologueBattle1.json] [T1盘型,盘型,盘型] [T2盘型,盘型,盘型]
// 默认：两手按教学脚本的引导选择（第 1 手 CHARGE,MPUP,MPUP；第 2 手 三张 Blast）。
// 随机项给出精确值（rand=0.05）与范围（rand∈[0,0.1)）。
const fs = require('node:fs');
const path = require('node:path');
const C = require('./combat.js');

const jsonPath = process.argv[2] || path.join(__dirname, 'fixtures', 'prologueBattle1.json');
const obj = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
const openDisk = (obj.naviWaveList && obj.naviWaveList[0] && obj.naviWaveList[0].openDisk) || [];
const hands = openDisk.map(d => {
  const a = [];
  for (let i = 0; i <= 4; i++) { const t = d['type' + i]; if (t) a.push(t); }
  return a;
});
const CN = { MPUP: 'ACCELE', RANGE_H: 'BLAST_H', RANGE_V: 'BLAST_V', CHARGE: 'CHARGE', NORMAL: 'NORMAL' };
const T1 = (process.argv[3] || (hands[0] ? hands[0].slice(0, 3).join(',') : 'CHARGE,MPUP,MPUP')).split(',').map(n => CN[n] || n);
const T2 = (process.argv[4] || (hands[1] ? hands[1].slice(2, 5).join(',') : 'RANGE_V,RANGE_H,RANGE_V')).split(',').map(n => CN[n] || n);

const player0 = obj.playerList[0];
const player = {
  attack: player0.attack, defence: player0.defence, hp: player0.hp, maxHp: player0.hpStart,
  align: player0.align, mp: 0, pos: player0.pos, isLeader: true,
  rateGainMpAtk: 1.0, rateGainMpDef: 1.0,
};
const enemies = obj.waveList[0].enemyList.map(en => ({
  pos: en.pos, hp: en.hp, maxHp: en.hpStart, attack: en.attack, defence: en.defence,
  align: en.align, mp: 0, ai: en.ai, action: en.action,
  enemyKey: 'e' + en.pos, discPool: [1, 1, 1], rateGainMpAtk: 1.0, rateGainMpDef: 1.0,
}));

const rand = 0.05;
function fmtDmg(attack, defence, align, targetAlign, disc, chargeCount, order) {
  const hi = C.calcDamage({ attack, defence, align, targetAlign, disc, chargeCount, orderIndex: order, rand: 0 });
  const lo = C.calcDamage({ attack, defence, align, targetAlign, disc, chargeCount, orderIndex: order, rand: 0.099999 });
  const ex = C.calcDamage({ attack, defence, align, targetAlign, disc, chargeCount, orderIndex: order, rand });
  return `${ex}[${lo}..${hi}]`;
}

console.log('== 教学战 prologueBattle1 场地46400 ==');
console.log(`玩家 ${player0.name} L${player0.level} 攻${player0.attack} 防${player0.defence} ${player0.align} HP${player.hp}`);
console.log('敌方: ' + enemies.map(e => `pos${e.pos}(${e.align},HP${e.hp},攻${e.attack},防${e.defence})`).join(' '));
console.log();

let cc = 0;
let turn = 0;
for (const discs of [T1, T2]) {
  turn++;
  const chain = C.applyChain({ discTypes: discs.map(C.discToType), cComboPlusLevel: 0, chargeCount: cc });
  cc = chain.chargeCount;
  console.log(`── 第 ${turn} 手 ${discs.join(',')}（链=${chain.chainType || '无'} 蓄力${cc}）──`);
  if (chain.acceleChain) console.log(`  Accele 链：全体 +${chain.mpGainAll} MP`);
  discs.forEach((disc, i) => {
    const alive = enemies.filter(e => !C.isDead(e));
    if (!alive.length || C.isDead(player)) return;
    const r = C.resolveAttack({ attacker: player, enemies, disc, effects: {}, rand, orderIndex: i, chargeCount: cc });
    const mpBefore = player.mp;
    const gain = C.calcMpGain({ discType: C.discToType(disc), order: i, isLeader: true, mp: player.mp, rateGainMpAtk: 1.0, over100Buff: 0 });
    player.mp += gain;
    const parts = r.target ? `pos${r.target.pos}(${r.target.align})` : '-';
    const dmg = fmtDmg(player.attack, r.target ? r.target.defence : 0, player.align, r.target ? r.target.align : 'VOID', disc, cc, i);
    console.log(`  D${i + 1} ${disc.padEnd(8)} → ${parts} 伤害${dmg} 击破=${r.killed}  MP${mpBefore}→${player.mp}(+${gain})`);
    if (disc === 'CHARGE') cc += 1;
  });
  // 敌方反击
  if (!C.isDead(player)) {
    console.log(`  ── 敌方反击 ──`);
    for (const e of enemies.filter(x => !C.isDead(x) && !C.isImmobile(x))) {
      const t = { attack: player.attack, defence: player.defence, align: player.align, hp: player.hp };
      const d = C.calcDamage({ attack: e.attack, defence: player.defence, align: e.align, targetAlign: player.align, disc: 'NORMAL', rand });
      const dmg = fmtDmg(e.attack, player.defence, e.align, player.align, 'NORMAL', 0, 0);
      C.applyDamage(player, d);
      player.mp += Math.floor(40 * (player.rateGainMpDef || 1));
      console.log(`  pos${e.pos}(${e.align}) → 玩家 伤害${dmg} 玩家HP${player.hp} MP→${player.mp}`);
      if (C.isDead(player)) { console.log('  ★ 玩家战斗不能'); break; }
    }
  }
  console.log();
}
const alive = enemies.filter(e => !C.isDead(e));
console.log('== 结果 ==');
console.log(`玩家 HP${player.hp} MP${player.mp} 存活敌人: ${alive.map(e => 'pos' + e.pos + '(' + e.align + ',HP' + e.hp + ')').join(' ') || '无（全灭）'}`);
console.log(`胜负: ${alive.length === 0 ? 'CLEAR' : (C.isDead(player) ? 'GAMEOVER' : '未决')}`);

// 教学脚本结束后的自动续战（玩家 ai=10：每回合从盘池随机抽 3 张，直到胜负；单次抽样仅供参照）
if (alive.length && !C.isDead(player)) {
  console.log('\n── 脚本结束后自动续战（抽样）──');
  const pool = [4, 3, 3, 5, 5]; // MPUP,RANGE_V,RANGE_V,CHARGE,CHARGE
  let autoTurn = 0;
  while (!C.isDead(player) && enemies.some(e => !C.isDead(e)) && autoTurn < 20) {
    autoTurn++;
    const r = C.resolveTurn({ players: [player], enemies, discPool: pool, effects: {}, rand, aiOpts: { rand100: 0 } });
    const rest = enemies.filter(e => !C.isDead(e)).map(e => 'pos' + e.pos + '(' + e.hp + ')').join(' ');
    console.log(`  自动回合${autoTurn}: 伤害${r.totalDamage} 击破${r.killNum} 玩家HP${player.hp} MP${player.mp} 存活[${rest}]`);
  }
  const rest = enemies.filter(e => !C.isDead(e));
  console.log(`自动续战结果: ${rest.length === 0 ? 'CLEAR' : (C.isDead(player) ? 'GAMEOVER' : '回合用尽')}（共 ${autoTurn} 回合）`);
}
