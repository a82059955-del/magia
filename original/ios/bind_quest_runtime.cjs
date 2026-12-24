// Bind only inside setupGame's lexical scope. A caller with a native engine may
// accept the port during setup. Normal Build 44 callers have no port or new UI.
const fs = require('node:fs');
const path = require('node:path');
function once(code, key, value) {
  const parts = code.split(key);
  if (parts.length !== 2) throw Error("unexpected engine layout: " + key);
  return parts.join(value);
}
module.exports = function bind(code) {
  const source = ["battle_input.js","quest_runtime.js"].map(file =>
    fs.readFileSync(path.join(__dirname, file), "utf8").split('\nif (typeof module')[0]
  ).join("\n");
  code = once(code, "async function setupGame(P,S,catalog){",
    "async function setupGame(P,S,catalog,acceptBattleRuntime){\n" + source);
  return once(code, " window.iosGame={\n   support,", `
 if (acceptBattleRuntime) acceptBattleRuntime(createQuestRuntime({
   session, store, flush, blocked:()=>blocked, checkPreparation,
   canCancelPreparation, ordinaryPaid, abandonPaid
 }))
 window.iosGame={
   support,`);
};
