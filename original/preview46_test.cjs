// Build 46 preview: use the three bundled scenes before synthetic ledger checks.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
class Element {
  children = [];
  selectedIndex = 0;
  setAttribute(k, v) { this[k] = v; }
  append(child) { this.children.push(child); }
  replaceChildren(...children) { this.children = children; this.textContent = ""; }
  click() { if (!this.disabled) this.onclick(); }
}
const html = fs.readFileSync(path.join(path.resolve(process.argv[2]),"prologue_test.html"),"utf8");
const nodes = Object.fromEntries([...html.matchAll(/ id=(\w+)/g)].map(m => [m[1],new Element()]));
const context = vm.createContext({
  document: {getElementById: id => nodes[id], createElement: () => new Element()},
  Option: Element
});
vm.runInContext(fs.readFileSync(path.join(path.resolve(process.argv[2]),"ios/prologue_runner.js"),"utf8"),context);
vm.runInContext(html.split("<script>")[1].split("</script>")[0], context, {timeout:1000});
const {grid,cards,undo,prompt,pause,next,retry,exit,scene} = nodes;
{
  for (let i=0; i<3; i++) {
    scene.selectedIndex = i;
    scene.onchange();
    for (let k=0; k<204 && !next.disabled; k++) next.click();
    assert.equal(prompt.textContent,"script exhausted");
  }
}
if (process.argv[2]) {
  scene.selectedIndex = 0;
  scene.onchange();
  next.click();
  const stale = nodes.controls.children[0];
  assert.equal(stale.textContent,"点击 3");
  retry.click();
  const before = nodes.info.textContent;
  stale.click();
  assert.equal(nodes.info.textContent,before);
  for (const id of [3,2,1]) {
    next.click();
    const button = nodes.controls.children[0];
    assert.equal(button.textContent,"点击 "+id);
    button.click();
  }
  assert.match(nodes.info.textContent,/wait\/turn/);
  grid.children[1].click();
  for (const i of [4,0,2]) cards.children[i].click();
  next.click();
  assert.match(nodes.queue.textContent,/盘5 RANGE_V.*盘1 CHARGE.*盘3 MPUP/);
  assert.match(cards.children[0].textContent,/MPUP/);
  assert.match(cards.children[3].textContent,/RANGE_H/);
  exit.click();
  assert.equal(nodes.queue.textContent,"");
}
console.log("isolated page controls OK (mock DOM)");
vm.runInContext(`load([{battleType:"PROLOGUE",playerList:[{pos:1,maxMp:100}],
 waveList:[{enemyList:[{pos:5,hp:100},{pos:2,posBody:5}]}],
 naviWaveList:[{openDisk:[hand],naviMain:["turn","disk"].map(commandSub=>({command:"wait",commandSub}))}],
 observedTurns:[{wave:1,handIndex:0,actions:[0,1,2].map(slot=>({
 slot,player:0,type:hand["type"+slot],cell:2,hits:[{cell:2,damage:10}],mpBefore:slot*10,mpDelta:10}))}]}])`,context);
grid.children[1].click();
for(const i of [0,1,2]) cards.children[i].click();
next.click();
assert.match(nodes.stats.textContent,/MP 30.*行动3.*80→70/);
for(const i of [1,4]) assert.match(grid.children[i].textContent,/目标 5 · 70/);
retry.click();
assert.match(grid.children[1].textContent,/目标 5 · 100/);
assert.match(nodes.stats.textContent,/MP \?/);
console.log("observed turn display OK");
