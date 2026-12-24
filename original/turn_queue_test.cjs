"use strict";
const assert = require("node:assert/strict");
const {createTurnReplay} = require("./ios/prologue_runner.js");
const hand = {};
for (let i=0;i<5;i++) {
  hand["char"+i] = i%2;
  hand["type"+i] = i%2 ? "CHARGE" : "MPUP";
}
const turn = {command:"wait",commandSub:"turn"};
const wave = {enemyList:[{pos:5},{pos:2,posBody:5}]};
const replay = createTurnReplay({
  battleType:"PROLOGUE", playerList:[{pos:6,cardId:100},{pos:3,cardId:200}],
  waveList:[wave,wave], naviWaveList:[
    {openDisk:[hand,hand],naviMain:[
      {command:"wait",commandSub:"disk"},
      {command:"gimmick",commandSub:"retire",parameter:1},
      {command:"system",commandSub:"noCancelButton",parameter:1},
      {...turn,parameter:7},
      {command:"gimmick",commandSub:"revive",parameter:1},turn]},
    {naviMain:[turn]}]
});
let s = replay.start();
const fire = (type,index,parameter) => s=replay.send({type,index,parameter,revision:s.revision});
const old = s.revision;
fire("target",2);
fire("target",7);
fire("pick",1);
fire("pick",4);
fire("pick",4);
fire("pick",6);
assert.deepEqual(replay.send({type:"undo",revision:old}).slots,[1,4]);
fire("pause");
fire("pick",2);
assert.deepEqual(s.slots,[1,4]);
fire("resume");
fire("disk");
fire("pick",1);
fire("undo");
assert.deepEqual(s.slots,[4]);
fire("pick",0);
fire("pick",2);
fire("pick",3);
fire("turn",null,8);
assert.equal(s.last,null);
fire("turn",null,7);
assert.deepEqual(s.last.actions.map(a=>a.slot),[4,0,2]);
assert.deepEqual(s.last.actions[0],{slot:4,player:0,pos:6,cardId:100,type:"MPUP",cell:2,target:5});
assert.throws(()=>s.last.actions[0].slot=1,TypeError);
assert.equal(s.handIndex,1);
fire("pick",1);
assert.equal(s.preview[0].cardId,200);
fire("turn");
assert.equal(s.step.wave,2);
assert.equal(s.cell,null);
assert.equal(s.handIndex,0);
assert.deepEqual(s.last.actions,[]);
fire("pick",0);
assert.deepEqual(s.slots,[]);
fire("exit");
assert.equal(s.last,null);
s=replay.start();
for (const i of [0,2,4]) fire("pick",i);
fire("disk");
fire("turn",null,7);
assert.deepEqual(s.last.actions,[]);
console.log("turn queue OK");

// Synthetic observations, not damage coefficients.
const rows = [0,2,4].map((slot,i)=>({slot,player:0,type:"MPUP",cell:2,
  hits:[{cell:i===1?5:2,damage:40}],mpDelta:25}));
rows[0].mpBefore=60;
const fixture = {battleType:"PROLOGUE",playerList:[{pos:6,hp:0,maxMp:100},{pos:3}],
  waveList:[{enemyList:[{pos:5,hp:100},{pos:2,posBody:5}]}],
  naviWaveList:[{openDisk:[hand],naviMain:[turn,turn]}],
  observedTurns:[{wave:1,handIndex:0,actions:rows}]};
function run(data) {
  const game=createTurnReplay(data);
  let state=game.start();
  assert.equal(state.values.party[0].hp,0);
  assert.equal(state.values.party[0].mp,null);
  state.values.enemies[0][5]=999;
  const act=(type,index)=>state=game.send({revision:state.revision,type,index});
  act("target",2);
  for(const i of [0,2,4]) act("pick",i);
  const revision=state.revision;
  act("turn");
  assert.deepEqual(game.send({revision,type:"turn"}),state);
  assert.equal(game.start().values.enemies[0][5],100);
  return state;
}
const replayed=run(fixture);
assert.equal(replayed.last.effect.status,"applied");
assert.deepEqual(replayed.last.effect.changes.map(c=>c.after),[60,85,20,100,0,100]);
assert.equal(replayed.values.enemies[0][5],0);
assert.equal(replayed.values.party[0].mp,100);
assert.equal(run({...fixture,observedTurns:[]}).last.effect.status,"missing");
for(const bad of [{mpBefore:null},{mpBefore:0},{hits:[{cell:1,damage:10}]},{slot:1},
  {hits:[{cell:2,damage:-1}]},{mpDelta:0.5},{type:"CHARGE"}]) {
  const data=structuredClone(fixture);
  Object.assign(data.observedTurns[0].actions[2],bad);
  const rejected=run(data);
  assert.equal(rejected.last.effect.status,"rejected");
  assert.equal(rejected.values.enemies[0][5],100);
  assert.equal(rejected.values.party[0].mp,null);
}
assert.throws(()=>createTurnReplay({...fixture,observedTurns:fixture.observedTurns.concat(fixture.observedTurns)}),/duplicate/);
console.log("observed HP/MP replay OK");
