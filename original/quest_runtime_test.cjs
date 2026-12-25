// Node only. Redirect storage to memory and inject synthetic native callbacks.
// No production result is inferred from these samples.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const bind = require("./ios/bind_quest_runtime.cjs");
const read = file => fs.readFileSync(path.join(process.argv[2], file));
const original = read("engine.js").toString();
// 发布组装（release/patch.py 的 bind_engine）已注入 runtime：直接测，不再二次绑定
const code = original.includes('async function setupGame(P,S,catalog,acceptBattleRuntime){')
  ? original
  : bind(original);
assert.throws(() => bind(code));
new Function(code);
const api = Function("return " + code.split("async function run(){")[0] +
  'return {setupGame,decode,P:require("./profiles"),S:require("./session"),settle:require("./settlement")}})()')();
const bin = read("master.bin");
const catalog = api.decode(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.byteLength));
// Differential check on every native layout in the unmodified catalog.
// Do not count definitions without a native payload as executable quests.
const readInput=require("./ios/battle_input.js");
const tally={definitions:0,waves:0,bodies:0,cells:0,withoutNative:0};
for (const q of Object.values(catalog.battle.quests)) {
  if (!q.native) {tally.withoutNative++;continue;}
  const waves=q.native.waveList;
  const layouts=waves.map(readInput.layout);
  const count=layouts.reduce((sum,row)=>sum+row.length,0);
  assert.equal(count,api.settle.enemyCount(waves));
  for (const [i,row] of layouts.entries()) {
    assert.deepEqual(row.flatMap(x=>x.cells).sort(),waves[i].enemyList.map(x=>x.pos).sort());
    tally.cells+=waves[i].enemyList.length;
  }
  tally.definitions++; tally.waves+=waves.length; tally.bodies+=count;
}
console.log("PASS native catalog layout",tally);
let disk = "", writes = 0, failWrite = false;
const routes = [];
global.window = {webkit:{messageHandlers:{magiaSaves:{async postMessage({op,slot,value}){
  if(slot==="profiles" && op==="read") return ""; // legacy installation before the first switch
  assert.equal(slot,"auto");
  if (op==="read") return disk;
  assert.equal(op,"write");
  if (failWrite) {failWrite=false; throw Error("disk full");}
  disk=value; writes++; return true;
}}}},mg97:{response(route){routes.push(route)},failed(){},saved(){}}};
global.document = {getElementById(){},createElement(){return {style:{},remove(){}}}};
async function boot(){
  let port;
  const s = await api.setupGame(api.P,api.S,catalog,x=>{port=x});
  const game=window.iosGame;
  const post=(route,body)=>s.dispatch("POST","/magica/api/"+route,JSON.stringify(body));
  const ap=()=>game.state().userStatusList.find(r=>r.statusId==="ACP").point;
  const snapshot=()=>{
    const state=game.state();
    return JSON.stringify([ap(),state.userQuestBattleList,state.userItemList,
      state.userQuestBattleResultList,state.userGiftList,state.userCardList]);
  };
  return {port,post,game,ap,snapshot};
}
function result(n,success){
  return {userQuestBattleResultId:n.webData.userQuestBattleResultList[0].id,
    result:success?"SUCCESSFUL":"FAILED",totalWave:n.waveList.length,
    totalTurn:8,continueNum:0,clearTime:40,killNum:success?api.settle.enemyCount(n.waveList):0,
    deadNum:success?0:n.playerList.length,rateHp:success?100:0,
    waveList:n.waveList.map(()=>({totalDamage:1,mostDamage:1})),
    playerList:n.playerList.map(x=>({...x,hpRemain:success?x.hp:0,mpRemain:0}))};
}
async function run(){
  let ctx=await boot();
  let q=1011011;
  const fresh=disk;
  const reserve=async()=>{
    const r=ctx.post("quest/start",{questBattleId:q,deckType:11});
    assert.equal(r.status,200);
    await ctx.game.flush();
    return ctx.game.checkPreparation();
  };
  const initial=ctx.ap();
  const row=await reserve();
  const before=ctx.snapshot(), count=writes;
  const sample=ctx.port.preview(row);
  assert.deepEqual(sample.waveList.map(w=>w.enemyList.length),[4,4]);
  assert.equal(sample.playerList.length,4);
  sample.playerList.length=0;
  assert.equal(ctx.port.preview(row).playerList.length,4);
  await assert.rejects(ctx.port.open(row,null),/unavailable/);
  await assert.rejects(ctx.port.open(row,{prepare:()=>null}),/unavailable/);
  await assert.rejects(ctx.port.open({...row,questBattleId:3},{prepare:()=>null}),/stale/);
  await ctx.game.flush();
  assert.equal(ctx.snapshot(),before);
  assert.equal(writes,count);
  let input,events,starts=0;
  const host={prepare:async(source,preview)=>{
    assert.equal(preview.enemyCount,api.settle.enemyCount(source.waveList));
    assert.deepEqual(preview.players.map(p=>p.pos),source.playerList.map(p=>p.pos));
    return {start(n,e,live){
      assert.equal(live.enemyCount,api.settle.enemyCount(n.waveList));
      assert.notEqual(live.players[0],preview.players[0]);
      assert.deepEqual(live.model,n);
      assert.equal(live.players[0].loadout.connect[0].definition.connectId,n.playerList[0].connectId);
      if(q===1019641){
        const boss=live.waves[0];
        assert.equal(boss.units.length,1);
        assert.equal(boss.at(4),boss.at(5));
        assert.equal(boss.at(5),boss.at(6));
        assert.equal(boss.at(5).hp,500000);
      }
      input=n;events=e;starts++;
    }};
  }};
  const open=ctx.port.open(row,host);
  await assert.rejects(ctx.port.open(row,host),/active/);
  await open;
  assert.equal(ctx.ap(),initial-row.usedAp);
  assert.equal(starts,1);
  assert.equal(input.webData.userQuestBattleResultList[0].id,row.userQuestBattleResultId);
  const charged=ctx.snapshot();
  assert.equal(input.continuable,false);
  await events.quoteContinue();
  await assert.rejects(events.confirmContinue());
  await assert.rejects(events.finish({...result(input,true),killNum:0}));
  await assert.rejects(events.finish({...result(input,true),userQuestBattleResultId:"other"}));
  await assert.rejects(events.abandon(false));
  assert.equal(ctx.snapshot(),charged);
  console.log("PASS preflight, team, waves, AP debit and rejected callbacks");
  const paidDisk=disk;
  assert.equal(routes.filter(x=>x.endsWith("/quest/native/get")).length,1);
  ctx=await boot();
  await ctx.port.open(ctx.game.checkPreparation(),host);
  assert.equal(ctx.ap(),initial-row.usedAp);
  assert.equal(ctx.game.checkPreparation().recoveryEpoch,1);
  const win=result(input,true);
  failWrite=true;
  await assert.rejects(events.finish(win),/disk full/);
  await assert.rejects(events.finish(win),/save pending/);
  const receipt=await events.retrySave();
  assert.equal(receipt.resultCode,"success");
  assert.equal(ctx.game.checkPreparation(),null);
  const won=ctx.snapshot();
  await assert.rejects(events.finish(win),/expired/);
  ctx=await boot();
  assert.equal(ctx.snapshot(),won);
  const oldWrites=writes;
  assert.equal(ctx.post("quest/native/result/send",win).status,200);
  await ctx.game.flush();
  assert.equal(writes,oldWrites);
  assert.equal(ctx.snapshot(),won);
  console.log("PASS recovery, synthetic victory, failed write, receipt replay and cold reload");
  disk=paidDisk;
  ctx=await boot();
  await ctx.port.open(ctx.game.checkPreparation(),host);
  const loss=await events.finish(result(input,false));
  assert.equal(loss.userQuestBattleResultList[0].questBattleStatus,"FAILED");
  ctx=await boot();
  assert.equal(ctx.game.checkPreparation(),null);
  assert.equal(ctx.ap(),initial-row.usedAp);
  disk=paidDisk;
  ctx=await boot();
  await ctx.port.open(ctx.game.checkPreparation(),host);
  assert.deepEqual(await events.abandon(true),{abandoned:true});
  ctx=await boot();
  assert.equal(ctx.game.checkPreparation(),null);
  assert.equal(ctx.ap(),initial-row.usedAp);
  console.log("PASS synthetic defeat and confirmed abandonment across reload");
  disk=fresh;
  ctx=await boot();
  const stale=await reserve();
  let released=false;
  await assert.rejects(ctx.port.open(stale,{prepare:async()=>{
    ctx.game.cancelPreparation(stale.userQuestBattleResultId);
    return {start(){throw Error("unexpected start")},dispose(){released=true}};
  }}),/stale/);
  assert.ok(released);
  assert.equal(ctx.ap(),initial);
  const beforeOpen=await reserve();
  failWrite=true;
  const previousStarts=starts;
  await assert.rejects(ctx.port.open(beforeOpen,host),/disk full/);
  assert.equal(starts,previousStarts);
  ctx=await boot();
  assert.equal(ctx.ap(),initial);
  assert.deepEqual(ctx.game.checkPreparation(),beforeOpen);
  console.log("PASS cancelled load and admission write failure before scene start");

  disk=fresh;
  q=1019641;
  ctx=await boot();
  const money=()=>ctx.game.state().userItemList.find(x=>x.itemId==="PRESENTED_MONEY").quantity;
  const balance=money();
  const second=await reserve();
  await ctx.port.open(second,host);
  assert.equal(input.continuable,true);
  await assert.rejects(events.confirmContinue());
  await events.quoteContinue();
  assert.equal(money(),balance);
  failWrite=true;
  await assert.rejects(events.confirmContinue(),/disk full/);
  await events.retrySave();
  assert.equal(money(),balance-5);
  await events.confirmContinue();
  assert.equal(money(),balance-5);
  await assert.rejects(events.finish(result(input,false)));
  const resumedMoney=money();
  const failedAttempt=await events.finish({...result(input,false),continueNum:1,
    deadNum:2*input.playerList.length});
  assert.equal(failedAttempt.userQuestBattleResultList[0].continuedNum,1);
  ctx=await boot();
  assert.equal(money(),resumedMoney);
  console.log("PASS continue quote, debit, save retry, duplicate and defeat with continue");

}
run().catch(e=>{console.error(e.stack?.slice(-850));process.exitCode=1});
