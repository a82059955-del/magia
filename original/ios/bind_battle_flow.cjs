// 把战斗引擎宿主注入 setupGame 的词法作用域：combat.js 的 resolveNativeBattle
// 与 quest_runner.js 的 createQuestRunner（浏览器全局），供 quest101.js 的
// 出击流程调用 createQuestRuntime.open(row, mgQuestRunner())。
// 与 bind_quest_runtime.cjs 同用 once() 锚点；先绑 runtime（acceptBattleRuntime），
// 再绑本文件；客户端在 start.js 里接受 runtime 并存到 window.mgQuestRuntime。
const fs = require('node:fs');
const path = require('node:path');
function once(code, key, value) {
  const parts = code.split(key);
  if (parts.length !== 2) throw Error("unexpected engine layout: " + key);
  return parts.join(value);
}
module.exports = function bind(code) {
  let combat = fs.readFileSync(path.join(__dirname, '..', '..', 'experiments', 'magia-native', 'combat', 'combat.js'), 'utf8');
  const cut = combat.indexOf('module.exports');
  if (cut < 0) throw Error("combat.js layout changed");
  combat = combat.slice(0, cut);
  const inject = "(function(){\n" + combat +
    "\nwindow.resolveNativeBattle=resolveNativeBattle;\nwindow.mgCombat={resolveNativeBattle};\n})();\n";
  const runner = fs.readFileSync(path.join(__dirname, 'quest_runner.js'), 'utf8').split('if (typeof module')[0];
  code = once(code, "async function setupGame(P,S,catalog,acceptBattleRuntime){",
    "async function setupGame(P,S,catalog,acceptBattleRuntime){\n" + inject + runner + "\n");
  return code;
};
