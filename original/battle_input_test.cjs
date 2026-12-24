"use strict";
const assert=require("node:assert/strict");
const read=require("./ios/battle_input.js");
const fixture={
  battleType:"QUEST",
  playerList:[{pos:8,hp:500,hpStart:0,mpStart:0,connectId:10,magiaId:11,doppelId:12,
    memoriaList:[0,13],discType1:"MPUP",discType3:"CHARGE"},
    {pos:2,hp:200,helper:true,connectId:10}],
  waveList:[{enemyList:[{pos:4,posBody:5,hp:0,hpStart:0},
    {pos:5,posBody:5,hp:800,hpStart:650,memoriaList:[13]},
    {pos:6,posBody:5,hp:0,hpStart:0}]},{enemyList:[{pos:5,hp:100}]}],
  connectList:[{connectId:10,artList:[1,2]}],magiaList:[{magiaId:11,artList:[2,1]}],
  doppelList:[{doppelId:12,artList:[1]}],memoriaList:[{memoriaId:13,artList:[2]}],
  artList:[{artId:1},{artId:2}]
};
const before=JSON.stringify(fixture),a=read(fixture);
assert.equal(a.enemyCount,2);
assert.deepEqual(a.players.map(p=>p.pos),[8,2]);
assert.equal(a.players[1].helper,true);
assert.equal(a.players[0].hp,0);
assert.equal(a.players[0].mp,0);
assert.equal(a.players[1].mp,undefined);
assert.deepEqual(a.players[0].discs.map(d=>d.slot),[1,3]);
const slots=a.players[0].loadout;
assert.deepEqual(slots.magia[0].effects.map(e=>e.artId),[2,1]);
assert.equal(slots.doppel[0].effects[0],a.arts.get(1));
assert.equal(slots.memoria.length,1);
assert.equal(slots.memoria[0],a.waves[0].at(4).loadout.memoria[0]);
assert.equal(a.waves[0].at(6),a.waves[0].at(5));
assert.equal(a.waves[0].at(1),undefined);
a.waves[0].at(4).hp=123;
assert.equal(a.waves[0].at(5).hp,123);
assert.equal(a.waves[1].at(5).hp,100);
assert.equal(read(fixture).waves[0].at(5).hp,650);
assert.equal(JSON.stringify(fixture),before);
for (const change of [
  c=>c.playerList[1].pos=8,c=>c.playerList[1].pos=10,
  c=>c.playerList[0].doppelId=99,c=>c.artList.pop(),c=>c.artList.push({artId:1}),
  c=>c.waveList[0].enemyList[0].posBody=9,c=>c.waveList[0].enemyList[0].posBody=6,
  c=>c.waveList[0].enemyList[0].hpStart=1,c=>c.waveList[0].enemyList[1].hp=0
]) {
  const c=structuredClone(fixture);
  change(c);assert.throws(()=>read(c));
}
if (process.argv[2]) {
  const scenes=JSON.parse(require("node:fs").readFileSync(process.argv[2],"utf8")).map(read);
  assert.deepEqual(scenes.map(s=>s.enemyCount),[6,5,6]);
  assert.deepEqual(scenes[2].waves[1].at(5).cells.slice().sort(),[2,4,5,6,8]);
}
console.log("PASS battle input, skill references, body links and isolation");
