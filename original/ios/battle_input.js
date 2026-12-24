"use strict";
// Resolve only the model supplied by the offline session. No draws, costs,
// status ticks, results, or save writes. Keep missing values distinct from zero.
function readBattleInput(source) {
  function requireField(ok, path) {
    if (!ok) throw new Error("Invalid battle input: " + path);
  }
  requireField(source && ["PROLOGUE","QUEST","NO_CONTINUE","TUTORIAL","NO_WIN_ACTION"].includes(source.battleType), "battleType");
  const model = JSON.parse(JSON.stringify(source));
  function array(value, path, required=false) {
    if (value == null && !required) return [];
    requireField(Array.isArray(value) && (!required || value.length > 0), path);
    return value;
  }
  function index(rows, key, path) {
    const byId = new Map();
    for (const row of rows) {
      const id = row?.[key];
      requireField(Number.isSafeInteger(id) && id > 0 && !byId.has(id) &&
        (key !== "pos" || id <= 9), path+"."+key+"="+id);
      byId.set(id, row);
    }
    return byId;
  }
  const arts = index(array(model.artList,"artList"),"artId","artList");
  const skills = {};
  for (const type of ["connect","magia","doppel","memoria"]) {
    const name=type+"List";
    const table=index(array(model[name],name),type+"Id",name);
    skills[type]=new Map();
    for (const [id,definition] of table) {
      const effects=array(definition.artList,name+"["+id+"].artList").map(artId=>{
        requireField(arts.has(artId),name+"["+id+"].artId="+artId);
        return arts.get(artId);
      });
      skills[type].set(id,{definition,effects});
    }
  }
  function readUnit(raw, path) {
    const loadout={};
    for (const [type,table] of Object.entries(skills)) {
      const ref=type==="memoria" ? array(raw.memoriaList,path+".memoriaList") : [raw[type+"Id"]];
      loadout[type]=ref.filter(id=>id!=null && id!==0).map(id=>{
        requireField(table.has(id),path+"."+type+"Id="+id);
        return table.get(id);
      });
    }
    const discs=[];
    for (let i=1;i<=5;i++) {
      const type=raw["discType"+i];
      if (type!=null) discs.push({slot:i,type});
    }
    return {raw, pos:raw.pos, cells:[raw.pos], hp:raw.hpStart ?? raw.hp, mp:raw.mpStart,
      loadout, discs, helper:raw.helper===true};
  }
  const roster=array(model.playerList,"playerList",true);
  index(roster,"pos","playerList");
  // Do not sort by position: openDisk.charN indexes the input array.
  const players=roster.map((p,i)=>readUnit(p,"playerList["+i+"]"));
  const waves=array(model.waveList,"waveList",true).map((wave,i)=>{
    const layout=readWaveLayout(wave,i);
    const units=layout.map(({raw,cells})=>({
      ...readUnit(raw,"waveList["+i+"].enemyList["+raw.pos+"]"),cells
    }));
    const targets=new Map();
    for (const unit of units) for (const pos of unit.cells) targets.set(pos,unit);
    return {raw:wave,units,at:pos=>targets.get(pos)};
  });
  return {model,players,waves,skills,arts,
    enemyCount:waves.reduce((count,w)=>count+w.units.length,0)};
}
// Layout is also usable on the raw catalog, before the offline service adds
// the party and merges skills. Keep it independent from admission and AP.
function readWaveLayout(wave,i=0) {
  const path="waveList["+i+"].enemyList";
  if (!Array.isArray(wave?.enemyList) || !wave.enemyList.length) throw Error(path);
  const cells=new Set(), roots=new Map();
  for (const raw of wave.enemyList) {
    const pos=raw?.pos;
    if (!Number.isInteger(pos) || pos<1 || pos>9 || cells.has(pos)) throw Error(path+".pos="+pos);
    cells.add(pos);
    if (!raw.posBody || raw.posBody===pos) roots.set(pos,{raw,cells:[pos]});
  }
  for (const r of wave.enemyList) {
    if (!r.posBody || r.posBody===r.pos) continue;
    // Match settlement.enemyCount. Secondary cells have zero HP and cannot
    // point to another secondary cell, even if that chain reaches a valid root.
    const body=roots.get(r.posBody);
    if (!body || !(body.raw.hp>0) || r.hp!==0 || r.hpStart!==0)
      throw Error(path+"["+r.pos+"].posBody");
    body.cells.push(r.pos);
  }
  return Array.from(roots.values());
}
readBattleInput.layout=readWaveLayout;
if (typeof module !== "undefined" && module.exports) module.exports = readBattleInput;
