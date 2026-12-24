/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// 把 JP API 捕获的第 11 章（CN 第 10 章后篇）27 场战斗并入主机目录。
// 依据：igi712/magireco-api-data 的 quest_battles_by_id（JP 原厂服务器回执，
// 与 CN 同引擎同编号；CN 侧这 27 场从未被离线社区捕获，10320151 开放于
// CN 关服前一周）。本工具只补 native，不改 phasePolicy/repeat/奖励规则。
// 用法：node tools/jp-chapter11-native.js <catalog.json(MCATBIN1)> <chapter10-27.json> <输出.json>
const fs = require('node:fs');
const read = require('./read-compact-catalog');
const { packCompact } = require('./compact-catalog');

const [catPath, jpPath, outPath] = process.argv.slice(2);
if (!catPath || !jpPath || !outPath) { console.error('usage: node tools/jp-chapter11-native.js <catalog> <jp-json> <out>'); process.exit(2); }

const cat = read(catPath);
const jp = JSON.parse(fs.readFileSync(jpPath, 'utf8'));
const KEEP = ['battleType', 'canTripleSpeed', 'consumeDoppelMp', 'continuable', 'isHalfSkill', 'limitMp', 'noDamagedEnemies', 'scenario', 'waveList'];

// 预检 + 补艺：JP 回执引用的 art 若不在目录（JP 后期记忆结晶的艺），
// 用回执自身的 artList 记录补进 battle.arts（同结构）
const arts = cat.battle && cat.battle.arts;
const artSet = new Set(arts ? Object.keys(arts) : []);
const artAdd = {};
const updates = {};
for (const [id, rec] of Object.entries(jp)) {
  const def = cat.battle.quests[id];
  if (!def) throw Error('missing_def_' + id);
  if (def.native) throw Error('already_has_native_' + id);
  const data = rec.data;
  for (const a of (data.artList || [])) {
    const key = String(a.artId);
    if (!artSet.has(key) && !artAdd[key]) artAdd[key] = a;
  }
  const native = {};
  for (const k of KEEP) if (data[k] !== undefined) native[k] = data[k];
  for (const w of native.waveList) {
    for (const e of w.enemyList) {
      // 保留 enemyKey（JP 回执的 UUID 键；battle.js 入场时克隆后重派 id-w<wave>-e<index>）
      delete e.dropItemType; // 主机契约无此键
    }
  }
  updates[id] = native;
}
// 目录对象已冻结：重建 quests 表（浅复制 + 新定义对象）
const quests = {};
for (const [id, def] of Object.entries(cat.battle.quests)) {
  quests[id] = updates[id] ? Object.assign({}, def, { native: updates[id] }) : def;
}
const battle = Object.assign({}, cat.battle, { quests });
if (Object.keys(artAdd).length) battle.arts = Object.assign({}, arts, artAdd);
const merged = Object.assign({}, cat, { battle });
const out = packCompact(merged);
fs.writeFileSync(outPath, out.buffer);
console.log(`${Object.keys(updates).length} natives merged, ${Object.keys(artAdd).length} arts supplemented, bytes=${out.buffer.length}, sha256=${out.proof.canonicalSha256}`);
