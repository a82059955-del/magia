// SPDX-License-Identifier: GPL-3.0-only
// Release engineering only. Input is the verified, extracted 1.8.9 offline source.
// Run in a clean directory with Node 22+. The iOS build only consumes the delta.
'use strict'
const fs=require('node:fs'), path=require('node:path'), A=require('node:assert/strict')
const hash=data=>require('node:crypto').createHash('sha256').update(data).digest('hex')
const [source,master,out]=process.argv.slice(2)
const offline=path.resolve(source,'offline')
const tool=name=>require(path.join(offline,'tools',name))
const bytes=fs.readFileSync(master)
A.equal(hash(bytes),'1cafa7de22fd373dead2bdf9d694d792d6d6951efaa44a2e9fc6e10404047281')
const decode=tool('read-compact-catalog')
const old=decode(bytes)
function build(c){
  const apply=name=>{c=tool(name).attach(c)}
  apply('part2-hard-initial')
  // A newly created full profile no longer needs the repeat-only placeholders.
  // No live save, starter identity, inventory or prior victory is read or rewritten.
  const full=c.fullUnlockAccount, first=new Set(c.part2HardInitial.questIds)
  A.deepEqual(new Set(full.provenance.presetRepeatOnlyQuests),first)
  let count=0
  const rows=full.state.userQuestBattleList.map(row=>{
    if(!first.has(row.questBattleId))return row
    A.ok(row.cleared && row.rewardDone && row.clearCount===0)
    const q=c.tables.questBattle[row.questBattleId]
    const copy={...row,cleared:false,rewardDone:false}
    for(let i=1;i<=3;i++)copy['missionStatus'+i]=(q['mission'+i]||'NONE')==='NONE'?'NONE':'NON_CLEAR'
    count++
    return copy
  })
  A.equal(count,27)
  c={...c,fullUnlockAccount:{...full,provenance:{...full.provenance,presetRepeatOnlyQuests:[]},
    state:{...full.state,userQuestBattleList:rows}}}
  const {mainEnemyMagiaByOutcome:prior,...battle}=c.battle
  c={...c,battle}
  apply('main-outcome-enemy-magia')
  for(const [id,phases] of Object.entries(prior)){
    const next=c.battle.mainEnemyMagiaByOutcome[id]
    for(const [phase,data] of Object.entries(phases))A.deepEqual(next[phase],data)
  }
  const {historicalEventLogin:login,...without}=c
  c=without
  apply('historical-event-login-catalog')
  A.deepEqual(c.historicalEventLogin.campaigns.slice(0,30),login.campaigns)
  A.equal(c.historicalEventLogin.campaigns.length,32)
  for(const name of ['part2-hard-encounters','hina-shop','orange190-shop','historical-five-shops',
   'historical-raids-catalog','last-magia-catalog','last-magia-shop','shop-gaps67','pillar-reward-catalog'])apply(name)
  // Keep the installed 25 encounters intact. Run all upstream collision checks
  // on detached maps, then take only the verified period-specific bonuses.
  const ex=c.extermination, copy=maps=>Object.fromEntries(Object.entries(maps).map(([k,v])=>[k,{...v}]))
  const projected=tool('extermination-2009-catalog').attach({...c,tables:copy(c.tables),
    activityTimeline:{...c.activityTimeline,regularEventList:c.activityTimeline.regularEventList.slice()},
    extermination:{...ex,events:ex.events.slice(),encounters:{...ex.encounters},tables:copy(ex.tables)}})
  A.deepEqual(projected.extermination.encounters,ex.encounters)
  A.deepEqual(projected.extermination.events,ex.events)
  A.equal(Object.keys(projected.extermination.playerMemoriaBonuses[2009]).length,10)
  c={...c,extermination:{...ex,playerMemoriaBonuses:projected.extermination.playerMemoriaBonuses}}
  A.equal(c.part2HardRecovered.questIds.length,297)
  A.ok(c.historicalRaids && c.historicalFiveShops && c.retainedShop67)
  return c
}

// Reuse the original compact graph's indices. Only changed records need bytes
// in the release. Drop obsolete containers to null at their old indices so no
// second quest/section table survives even temporarily during application boot.
function delta(root){
  const count=bytes.readUInt32BE(8), at=new Uint32Array(count+1)
  let offset=20
  for(let i=0;i<count;i++){
    at[i]=offset
    const kind=bytes[offset++]
    if(kind===3)offset+=8
    if(kind>=4){
      const n=bytes.readUInt32BE(offset)
      offset+=4+n*(kind===4?1:kind===5?4:n>16?12:8)
    }
  }
  A.equal(offset,bytes.length)
  at[count]=offset
  const ids=new Map(),live=new Uint8Array(count)
  function index(v,i){
    if(ids.has(v)){A.equal(ids.get(v),i);return}
    ids.set(v,i)
    if(!v||typeof v!=='object')return
    let p=at[i]+5
    for(const k of Object.keys(v)){
      if(!Array.isArray(v)){index(k,bytes.readUInt32BE(p));p+=4}
      index(v[k],bytes.readUInt32BE(p));p+=4
    }
  }
  index(old,bytes.readUInt32BE(12))
  function keep(i){
    if(live[i])return
    live[i]=1
    let p=at[i],kind=bytes[p]
    if(kind<5)return
    const n=bytes.readUInt32BE(p+1)*(kind===6?2:1)
    for(let j=0;j<n;j++)keep(bytes.readUInt32BE(p+5+4*j))
  }
  const chunks=[], intern=new Map()
  function visit(v){
    if(ids.has(v)){
      const i=ids.get(v)
      if(i<count)keep(i)
      return i
    }
    let b
    if(v===null||typeof v==='boolean')b=Buffer.from([v===null?0:v?2:1])
    else if(typeof v==='number'){
      A.ok(Number.isFinite(v));b=Buffer.alloc(9);b[0]=3;b.writeDoubleBE(v,1)
    }else if(typeof v==='string'){
      const s=Buffer.from(v)
      b=Buffer.alloc(5+s.length);b[0]=4;b.writeUInt32BE(s.length,1);s.copy(b,5)
    }else{
      A.equal(typeof v,'object')
      const list=Array.isArray(v),keys=Object.keys(v),n=keys.length
      A.ok(!keys.includes('__proto__'))
      b=Buffer.alloc(5+n*(list?4:n>16?12:8))
      b[0]=list?5:6;b.writeUInt32BE(n,1)
      let p=5
      const keyIds=[]
      for(const k of keys){
        if(!list){const id=visit(k);keyIds.push(id);p=b.writeUInt32BE(id,p)}
        p=b.writeUInt32BE(visit(v[k]),p)
      }
      if(!list&&n>16)keys.map((_,i)=>i).sort((a,b)=>keyIds[a]-keyIds[b]).forEach(i=>{p=b.writeUInt32BE(i,p)})
    }
    const signature=b.toString('base64')
    if(!intern.has(signature)){intern.set(signature,count+chunks.length);chunks.push(b)}
    const id=intern.get(signature);ids.set(v,id);return id
  }
  const newRoot=visit(root),head=Buffer.from(bytes.subarray(0,20))
  head.writeUInt32BE(count+chunks.length,8);head.writeUInt32BE(newRoot,12)
  const omit=[],parts=[head]
  let start=20
  for(let i=0;i<count;i++)if(!live[i]){
    let j=i+1
    while(j<count&&!live[j])j++
    omit.push([at[i],at[j],j-i])
    parts.push(bytes.subarray(start,at[i]),Buffer.alloc(j-i))
    start=at[j];i=j-1
  }
  const extra=Buffer.concat(chunks)
  parts.push(bytes.subarray(start),extra)
  const next=Buffer.concat(parts)
  next.writeUInt32BE(next.length-20,16)
  const verify=decode(next)
  for(const k of Object.keys(root))if(root[k]!==old[k])A.deepEqual(verify[k],root[k])
  console.log({old:bytes.length,new:next.length,extra:extra.length,unused:omit.length,sha:hash(next)})
  fs.writeFileSync(out,JSON.stringify({before:hash(bytes),after:hash(next),header:next.subarray(0,20).toString('hex'),
    omit,tail:extra.toString('base64')}))
}
delta(build(old))
