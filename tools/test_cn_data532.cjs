// node tools/test_cn_data532.cjs <staged www/magica>
// Exercise the actual admission/merge code on both recorded enemy banks.
// This does not grant access to gated battles or edit the compact catalog.
'use strict'
const fs=require('node:fs'), assert=require('node:assert/strict')
const dir=process.argv[2], src=fs.readFileSync(dir+'/engine.js','utf8')
function part(left,right,from=0){
  const start=src.indexOf(left,from), end=src.indexOf(right,start+left.length)
  assert(start>=0&&end>start,left)
  return src.slice(start,end)
}
const decode=Function(part('const decode=function readCompactCatalog','function require(key)')+';return decode')()
const bytes=fs.readFileSync(dir+'/master.bin')
const catalog=decode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
const start=src.indexOf('function (settlement, displayAliases, ap, growth, mentalEnhancement, nativeContinue, profiles)')
assert(start>=0)
const helpers=part('  function clone(x) {','  // Battle start/get',start)+
  part('  function canonical(x) {','  function requestKey',start)+
  part('  function artifacts(skill, arts)','  // Some periods',start)+
  part('  function firstRumorEnemySkills(','  function build(',start)
const build=Function('q','definition','catalog','party',helpers+
  'var native=clone(definition.native), generated=clone(party);\n'+
  part('    function mergeSkills(','    if(switchIds.length)',start)+
  part('    var enemySkillIds=[];', '    // Field effects',start)+
  'return {native,generated,skillsForNative};')
const artifacts=Function(helpers+';return artifacts')()
const expected=new Map([
  [100000104,[6600,10560]], [100000105,[6800,10880]], [100000107,[7200,11520]],
  [101200107,[1515,2376]], [610214701,[200,100]]
])
const {arts,players}=catalog.battle
function currentParty(ids){
  const party={playerList:[],artList:[],magiaList:[],memoriaList:[],connectList:[],doppelList:[]}
  for(const id of ids){
    const skill=Object.values(players).map(p=>p.cardDefinition?.cardMagia)
      .find(m=>m&&artifacts(m,arts).includes(id))
    assert(skill,'modern skill for '+id)
    const magiaId=skill.id*10+1, artList=artifacts(skill,arts)
    party.playerList.push({magiaId})
    party.magiaList.push({magiaId,level:1,name:skill.name,icon:skill.groupId,description:skill.shortDescription,artList})
    for(const id of artList)if(!party.artList.includes(arts[id]))party.artList.push(arts[id])
  }
  return party
}
function assertClosed(side){
  for(const key of ['magiaList','memoriaList','connectList','doppelList'])
    for(const skill of side[key]||[])for(const field of ['artList','artList2','artList3'])
      for(const id of skill[field]||[])assert.equal(side.artList.filter(a=>a.artId===id).length,1)
}
const baseline=JSON.stringify([arts,catalog.firstNanohaNative,catalog.rebel1065Encounters])
const checked=[]
for(const bank of [catalog.firstNanohaNative,catalog.rebel1065Encounters]){
  for(const row of Object.values(bank.quests)){
    const enemy=row.enemySkills
    if(!enemy)continue
    const ids=enemy.artList.filter(a=>expected.has(a.artId)&&arts[a.artId].effect!==a.effect).map(a=>a.artId)
    const q=row.master
    // No active collision means no enemy clone or ID change.
    assert.equal(build(q,row,catalog,currentParty([])).skillsForNative,enemy)
    if(!ids.length)continue
    checked.push(q.questBattleId)
    for(const list of (ids.length>1?[ids,...ids.map(id=>[id])]:[ids])){
      const party=currentParty(list), before=structuredClone(party)
      const {generated,native,skillsForNative:copy}=build(q,row,catalog,party)
      assert.notEqual(copy,enemy)
      assert.deepEqual(party,before)
      assert.deepEqual(generated.artList.slice(0,party.artList.length),party.artList)
      assert.deepEqual(generated.magiaList.slice(0,party.magiaList.length),party.magiaList)
      // Compare every spell and every referenced row, including SURVIVE at
      // position 2. Only the private IDs may differ on the archived side.
      enemy.artList.forEach((old,i)=>{
        const local=copy.artList[i], id=old.artId
        assert.deepEqual({...local,artId:id},old)
        if(list.includes(id)){
          assert.deepEqual([local.effect,arts[id].effect],expected.get(id))
          assert.notEqual(local.artId,id)
          assert(!(local.artId in arts))
        }else assert.equal(local.artId,id)
      })
      enemy.magiaList.forEach((old,i)=>{
        const local=copy.magiaList[i]
        assert.deepEqual({...local,artList:old.artList,magiaId:old.magiaId},old)
        assert.deepEqual(local.artList,old.artList.map(id=>copy.artList[enemy.artList.findIndex(a=>a.artId===id)].artId))
        const shared=party.magiaList.some(m=>m.magiaId===old.magiaId)
        assert.equal(local.magiaId!==old.magiaId,shared)
        row.native.waveList.forEach((w,j)=>w.enemyList.forEach((u,k)=>{
          if(u.magiaId===old.magiaId)assert.equal(native.waveList[j].enemyList[k].magiaId,local.magiaId)
        }))
      })
      assertClosed(generated)
      assert.deepEqual(build(q,row,catalog,party),{generated,native,skillsForNative:copy})
    }
  }
}
assert.deepEqual(checked,[5063101,5063153,5063173,5063183,5063192,5063193,5065751,5065752,5065753])
const row=catalog.rebel1065Encounters.quests[5065751],party=currentParty([100000107])
const drifted=structuredClone(party)
drifted.artList.find(a=>a.artId===100000107).effect++
assert.throws(()=>build(row.master,row,catalog,drifted),/conflicting_enemy_art/)
assert.throws(()=>build(row.master,structuredClone(row),catalog,party),/conflicting_enemy_art/)
assert.equal(JSON.stringify([arts,catalog.firstNanohaNative,catalog.rebel1065Encounters]),baseline)
console.log('Archived enemy skills: 5 distinct revisions, 9 encounters, original catalogs unchanged')
