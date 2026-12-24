"use strict";
const assert = require("node:assert/strict");
const {compilePrologue, createPrologueRunner} = require("./ios/prologue_runner.js");
const step = (command, commandSub, parameter) => ({command, commandSub, parameter});
const hand = {};
for (let j = 0; j < 5; j++) {
  hand["char" + j] = 0;
  hand["type" + j] = "CHARGE";
}
const config = {
  battleType: "PROLOGUE", playerList: [{pos: 1, magiaId: 4}],
  artList: [{artId: 2}], magiaList: [{magiaId: 4, artList: [2]}],
  waveList: [{enemyList: [{pos: 2, posBody: 5}, {pos: 5}]}, {enemyList: [{pos: 3}]}],
  naviWaveList: [{
    openDisk: [hand, hand],
    naviPreview: [step("system", "end")],
    naviMain: [step("system", "enabledTap"), step("wait", "time", "5"),
      step("wait", "tap"), step("wait", "tap"), step("system", "end")]
  }, {naviMain: [step("wait", "drag", "1"), step("system", "end")]}]
};
const data = compilePrologue(config);
assert.equal(data[0].targets[2], 5);
assert.deepEqual(data.map(w => w.hands.map(h => h.length)), [[5,5], []]);
for (const [edit, pattern] of [
  [c => c.waveList.pop(), /wave count/],
  [c => c.playerList.push({pos:1}), /duplicate/],
  [c => c.playerList[0].pos = 10, /playerList.pos/],
  [c => c.waveList[0].enemyList.pop(), /posBody/],
  [c => c.magiaList[0].artList.push(7), /unknown art/],
  [c => c.playerList[0].magiaId = 3, /magiaId/],
  [c => c.naviWaveList[0].openDisk[0].char4 = 1, /openDisk/]
]) {
  const c = structuredClone(config);
  edit(c);
  assert.throws(() => compilePrologue(c, "case1"), e => e.message.startsWith("case1.") && pattern.test(e.message));
}
const copy = JSON.stringify(config);
const runner = createPrologueRunner(config);
const send = (type, extra = {}) => runner.send({type, token: runner.snapshot().token, ...extra});
const first = runner.start();
assert.equal(first.tap, true);
assert.equal(first.step.phase, "naviMain");
assert.equal(send("time", {units: 2}).remaining, 3);
const stale = runner.snapshot().token;
const paused = send("pause");
assert.deepEqual(send("time", {units: 3}), paused);
const resumed = send("resume");
assert.deepEqual(send("time", {units: 3, token: stale}), resumed);
const tap = send("time", {units: 3});
const next = send("tap");
assert.deepEqual(send("tap", {token: tap.token}), next);
const drag = send("tap");
assert.equal(drag.step.wave, 2);
assert.deepEqual(send("drag", {parameter: 2}), drag);
assert.equal(send("drag", {parameter: 1}).status, "finished");
assert.equal(runner.history().length, 8);
const restarted = runner.start();
assert.deepEqual(send("time", {token:first.token, units:5}), restarted);
const exited = send("exit");
assert.equal(exited.status, "exited");
assert.deepEqual(send("time", {units: 5}), exited);
assert.equal(JSON.stringify(config), copy);
for (const invalid of [step("wait", "time", "-1"), step("unknown", "end"), step("system", "other")]) {
  const c = structuredClone(config);
  c.naviWaveList[0].naviMain.unshift(invalid);
  const bad = createPrologueRunner(c);
  const blocked = bad.start();
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.cursor, 1);
  assert.deepEqual(bad.send({type:"tap",token:blocked.token}), blocked);
}

// Optional private input is an array of three configurations. No dialogue is logged.
if (process.argv[2]) {
  const scenes = JSON.parse(require("node:fs").readFileSync(process.argv[2], "utf8"));
  const counts = [], pairs = new Set();
  for (const [i, c] of scenes.entries()) {
    const waves = compilePrologue(c, "scene" + (i+1));
    if (!i) assert.deepEqual(waves[0].hands.map(h => h.length), [5,5]);
    if (i === 2) assert.deepEqual([...new Set(Object.values(waves[1].targets))], [5]);
    const r = createPrologueRunner(c);
    let s = r.start();
    for (let k = 0; k < 204 && s.status === "waiting"; k++)
      s = r.send({type:s.step.commandSub, id:s.tapIds[0], token:s.token, units:s.remaining, parameter:s.step.parameter});
    assert.equal(s.status, "finished");
    const history = r.history();
    for (const [j] of waves.entries()) counts.push(history.filter(x => x.wave === j+1).length);
    for (const row of history) pairs.add(row.command + "/" + row.commandSub);
    if (!i) for (const effect of new Set(history.map(x => x.effect)))
      console.log(effect, history.filter(x => x.effect === effect).length);
  }
  assert.deepEqual(counts, [50,65,38,50]);
  assert.equal(pairs.size, 31);
  console.log(counts, pairs.size);
}

{
  const c = structuredClone(config);
  c.naviWaveList[0].naviMain = [
    step("system","enabledTap","3,14"), step("system","noCancelButton","1"),
    step("gimmick","retire","0"), step("wait","tap")
  ];
  c.naviWaveList[1].naviMain = [
    step("wait","touch"), step("gimmick","revive","0"),
    step("system","noCancelButton","0"), step("system","autoDisabled","1"),
    step("wait","turn")
  ];
  c.waveList[0].enemyList[1].hpStart = 0;
  c.waveList[0].enemyList[1].hp = 120;
  const wave = compilePrologue(c)[0];
  assert.deepEqual(wave.health[wave.targets[2]], {start:0,max:120});
  const r = createPrologueRunner(c);
  const a = r.start();
  assert.deepEqual(a.retired,[0]);
  assert.ok(a.cancelLocked);
  for (const id of [1,4,undefined]) assert.deepEqual(r.send({token:a.token,type:"tap",id}),a);
  const b = r.send({token:a.token,type:"tap",id:14});
  assert.equal(b.step.wave,2);
  assert.deepEqual(b.retired,[0]);
  const d = r.send({token:b.token,type:"touch"});
  assert.deepEqual(d.retired,[]);
  assert.ok(d.autoDisabled && !d.cancelLocked);
  assert.equal(r.start().autoDisabled,false);
  c.naviWaveList[0].naviMain[2].parameter = "9";
  assert.equal(createPrologueRunner(c).start().status,"blocked");
}
console.log("prologue tests OK");
