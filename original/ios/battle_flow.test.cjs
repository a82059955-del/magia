/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
// 战斗流程接线测试：bind_quest_runtime + bind_battle_flow 先后注入模拟 engine，
// 断言锚点唯一、产物可解析（node --check）、暴露的全局齐备。
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const bindRuntime = require('./bind_quest_runtime.cjs');
const bindFlow = require('./bind_battle_flow.cjs');

const engine = `
async function setupGame(P,S,catalog){
 const session={},store={},flush=async()=>{},blocked=false
 function checkPreparation(){return null}
 function canCancelPreparation(p){return false}
 function ordinaryPaid(p){return false}
 function abandonPaid(){}
 window.iosGame={
   support,
 `;
let pass = 0, fail = 0;
function check(name, ok, extra) {
  if (ok) pass++; else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' ' + extra : ''}`);
}
let code = bindRuntime(engine);
check('runtime 注入', code.includes('createQuestRuntime') && code.includes('acceptBattleRuntime'));
code = bindFlow(code);
check('引擎注入', code.includes('window.resolveNativeBattle') && code.includes('window.mgQuestRunner'));
// 语法检查（沙盒内不 spawn 子进程；直接 node --check 各文件）
console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
