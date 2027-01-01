// node tools/audit_cn_effects53.cjs <staged www/magica> [device.log] [--details]
// Or use --android185 instead of <staged www/magica>, with catalog.json on stdin.
// The catalogue, the bridge's projected input and the device observations
// answer different questions. None of these alone measures damage on device.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const details = process.argv.includes('--details')
const tables = process.argv.includes('--engine')
const args = process.argv.slice(2).filter(a => a !== '--details' && a !== '--engine')
assert(args.length === 1 || args.length === 2, 'Expected staged www/magica, optional log and --details')
const [root, log] = args

function cut(source, start, end) {
  const i = source.indexOf(start), j = source.indexOf(end, i)
  assert(i >= 0 && j > i, 'Missing source anchors for ' + start)
  return source.slice(i, j)
}
const apk = root==='--android185' ? require('./catalog66.cjs') : null
const engine = apk ? null : fs.readFileSync(path.join(root, 'engine.js'), 'utf8')
const boot = fs.readFileSync(path.join(__dirname, '../original/cn-offline/MagiaWebBoot.js'), 'utf8')
const decode = apk ? apk.decode : vm.runInNewContext(cut(engine, 'const decode=function readCompactCatalog', 'function require(key)') + ';decode', {TextDecoder})
const bytes = fs.readFileSync(apk ? 0 : path.join(root, 'master.bin'))
const catalog = apk ? decode(bytes) : decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
const battle = catalog.battle, spirit = catalog.mentalEnhancement.nativeSkills
// The global art map omits local enemy, NPC and reinforcement definitions.
// Preserve shared references while checking each distinct definition once.
const arts = {...battle.arts}, visited = new Set()
const variants = new Map(), references = [], discRows66 = []
const vintage = {100000104:[10560,6600],100000105:[10880,6800],100000107:[11520,7200],
  101200107:[2376,1515],610214701:[100,200]}
function collect(node, area) {
  if (!node || typeof node!=='object' || visited.has(node)) return
  visited.add(node)
  if(node.discType1||node.commandType1)discRows66.push(node)
  if (node.artId && node.code) {
    const prior = arts[node.artId]
    if (prior && prior.effect!==node.effect && ['firstNanohaNative','rumorsNext','rebel1065Encounters'].includes(area)) {
      assert.deepEqual([prior.effect,node.effect],vintage[node.artId])
      assert.deepEqual({...prior,effect:node.effect},{...node})
      variants.set(node.artId,node)
    } else {
      if (prior && prior!==node) assert.deepEqual(prior,node,'conflicting art '+area+' '+node.artId)
      arts[node.artId]=node
    }
  }
  if (Array.isArray(node.artList)&&node.artList.some(Number.isInteger)) references.push([area,node])
  for (const value of Object.values(node)) collect(value,area)
}
collect(battle,'battle')
collect(catalog.mentalEnhancement,'mentalEnhancement')
const core = new Set(Object.keys(arts).map(Number))
for (const [area,value] of Object.entries(catalog)) collect(value,area)
for (const [area,skill] of references)
  for (const id of skill.artList) assert(arts[id],area+' missing art '+id)
visited.clear()
const original = [...Object.values(arts),...variants.values()]
const artifacts = apk ? apk.artifacts : vm.runInNewContext(cut(engine, 'function artifacts(skill, arts)', 'function applyExterminationMaster') + ';artifacts')
let events
const {suspect32, questEffects32} = vm.runInNewContext(
  cut(boot, 'const suspect32', 'async function prepareBattle32') + ';({suspect32,questEffects32})',
  {window:{__mgStory18(_, key, id) { events.push([key, id]) }}})
// Recheck the owner-based direction rule for both card definitions
// and the native player and enemy rows, including mixed-attribute waves.
const diagonalOwners = new Set()
for (const row of discRows66) {
  const charId = row.charId ?? row.charaNo
  const source = row.discType1 ? 'discType' : 'commandType'
  const discs = Array.from({length:5},(_,i)=>row[source+(i+1)])
  const diagonal = discs.some(x=>x==='RANGE_S'||x==='RANGE_B')
  if (diagonal) diagonalOwners.add(charId)
  // Connect conversion may use the recipient's family only if every
  // row for the same id has the same family, including no-Blast decks.
  if (charId) assert.equal(diagonal, [1033,1042,1133].includes(charId), 'unexpected disc family for '+charId)
  if ([1033,1042,1133].includes(charId))
    assert(!discs.some(x=>x==='RANGE_H'||x==='RANGE_V'),'ambiguous direction for '+charId)
  if (!diagonal) continue
  const unit = {charId}
  discs.forEach((disc,i)=>unit['discType'+(i+1)]=disc)
  const out = questEffects32({playerList:[unit],waveList:[{enemyList:[unit]}]},0,true,{})
  for (const target of [out.playerList[0],out.waveList[0].enemyList[0]])
    discs.forEach((d,i)=>assert.equal(target['discType'+(i+1)],d==='RANGE_S'?'RANGE_H':d==='RANGE_B'?'RANGE_V':d))
}
assert.deepEqual([...diagonalOwners].sort(),[1033,1042,1133])
const candidates = Object.values(arts).filter(a => Object.hasOwn(suspect32, a.code) && suspect32[a.code].test(a.sub))
const sources = new Map(candidates.map(a => [a.artId, new Map()]))
function index(kind, ids, owner) {
  for (const id of ids) {
    const refs = sources.get(id)
    if (!refs) continue
    if (!refs.has(kind)) refs.set(kind, new Set())
    if (owner != null) refs.get(kind).add(owner)
  }
}
for (const {cardDefinition:c} of Object.values(battle.players)) {
  // Use the same numbered fields and art identity checks as the battle builder.
  index('connect', artifacts(c.cardSkill, arts), c.cardSkill.id)
  index('magia', artifacts(c.cardMagia, arts), c.cardMagia.id)
}
for (const row of Object.values(battle.ownedDoppels.byCardId)) index('doppel', row.skill.artList, row.doppelId)
for (const [kind, rows] of Object.entries({piece:battle.pieceSkills, intrinsic:battle.intrinsicSkills, emotion:spirit}))
  for (const row of Object.values(rows)) index(kind, row.artList, row.memoriaId)
function indexLists(kind, data) {
  for (const key of ['connectList','magiaList','doppelList','memoriaList','formationJsonObjectList','fieldArtList'])
    for (const row of data?.[key] || []) if (Array.isArray(row.artList))
      index(kind, row.artList, row.connectId ?? row.magiaId ?? row.doppelId ?? row.memoriaId ?? row.formationId)
}
for (const [kind, helpers] of Object.entries({localHelper:battle.localHelpers, npcHelper:battle.npcHelpers})) {
  for (const helper of Object.values(helpers)) {
    indexLists(kind, helper)
    for (const slot of Object.values(helper.questSlots || {})) indexLists(kind, slot)
  }
}
for (const quest of Object.values(battle.quests)) {
  for (const data of [quest, quest.repeat]) {
    indexLists('enemy', data?.enemySkills)
    indexLists('quest', data?.native)
  }
}
for (const [area,skill] of references) if (!['battle','mentalEnhancement'].includes(area))
  index(area,skill.artList,skill.memoriaId ?? skill.magiaId ?? skill.connectId)
const count = (map, key) => { map[key] = (map[key] || 0) + 1 }
const bySource = {}, byType = {}
for (const a of candidates) {
  const refs = sources.get(a.artId)
  for (const name of refs.size ? refs.keys() : ['unreferencedInScan']) count(bySource, name)
  count(byType, a.code + '/' + a.sub)
  if (details) console.log(JSON.stringify({definition:a,
    skillIdsBySource:Object.fromEntries([...refs].map(([name, ids]) => [name, [...ids]]))}))
}
if (!tables) console.log('Master definitions (source counts overlap)', JSON.stringify({
  global:Object.keys(battle.arts).length, total:original.length, ids:Object.keys(arts).length, variants:variants.size, lists:references.length, candidates:candidates.length, bySource, byType
}))

// Replay staged skill definitions against controlled rosters. Capabilities
// here are explicitly simulated, never inferred from the catalogue.
function player(cardId, memoriaList = []) {
  const c = battle.players[cardId].cardDefinition
  return {cardId, charId:c.charaNo, align:c.attributeId, connectId:c.cardSkill.id, memoriaList}
}
function project(playerList, lists, hits = {}, active = true) {
  const ids = new Set(Object.values(lists).flat().flatMap(s => s.artList))
  const input = {playerList, ...lists, artList:Array.from(ids, id => arts[id])}
  const before = JSON.stringify(input)
  events = []
  const out = questEffects32(input, 3102411, active, hits)
  assert.equal(JSON.stringify(input), before, 'bridge mutated original battle input')
  for (const key of Object.keys(lists)) for (const skill of out[key])
    for (const id of skill.artList) assert(out.artList.some(a => a.artId === id), 'unresolved art ' + id)
  return out
}
const seen = (tag, id) => events.some(([key, value]) => key === '271_' + tag && value === id)
const art = (out, id) => out.artList.find(a => a.artId === id)
// Replay the definitions the build actually exposes. A new art in an
// individual quest cannot pass this check by being absent from battle.arts.
const header = ['MagiaHitSkills.hpp','MagiaBattleEffects.hpp'].map(name =>
  fs.readFileSync(path.join(__dirname,'../original/cn-offline',name),'utf8')).join('\n')
// The native stat and continuation tables must track Android's real IDs,
// including encounter-only definitions. Check values as well as membership.
const stats66 = fs.readFileSync(path.join(__dirname,'../original/cn-offline/MagiaStats66.hpp'),'utf8')
const elements66 = new Map(Array.from(cut(stats66,'elements[]={','};').matchAll(/\{(\d+),(\d+)\}/g),
  ([,id,type])=>[Number(id),['','FIRE','WATER','TIMBER','LIGHT','DARK'][type]]))
const shields66 = new Map()
for (const line of cut(header,'static int shieldLimit66','static int hitAmount').split('\n')) {
  const amount = line.match(/return (\d+);/)
  for (const [,id] of line.matchAll(/case (\d+):/g)) shields66.set(Number(id),Number(amount[1]))
}
assert.equal(elements66.size,189)
assert.equal(shields66.size,45)
for (const a of candidates) {
  if (a.code==='BUFF') assert.equal('ATTACK_'+elements66.get(a.artId),a.sub,String(a.artId))
  if (a.sub==='BARRIER') {
    assert.equal(shields66.get(a.artId),a.effect,String(a.artId))
    assert(!a.growPoint)
  }
}
const offered = {}
for (const [name,sub] of Object.entries({shield:'BARRIER',mp:'MP_PLUS_DAMAGED',keep:'NO_COST_CHARGE',
  reflect:'REFLECT_DEBUFF',superior:'IMITATE_ATTRIBUTE'})) {
  for (const key of cut(header, name+'Ids[]={', '}').match(/\d+/g)) {
    assert.equal(arts[key]?.sub, sub, key)
    offered[key] = sub
  }
}
for (const [,key,amount,sub] of header.matchAll(/\{(\d+),-?\d+,(\d+),"([A-Z_]+)"\}/g)) {
  assert.equal(arts[key]?.sub, sub, key)
  assert.equal(arts[key].effect, Number(amount), key)
  offered[key] = {sub,effect:Number(amount)}
}
for (let id=1800000100;id<=1800000110;++id) offered[id]='GUARD_BAD532'
const projected=original.filter(a=>!sources.has(a.artId))
const verified = {}
for (const a of candidates) {
  const id = a.artId
  if (a.code === 'DAMAGE' || a.code.startsWith('TURN_')) continue
  const caster = {...player(15025,[123]), hp:20000, align:a.sub.slice(7)}
  const lists = a.target === 'CONNECT' ? {connectList:[{connectId:caster.connectId,artList:[id]}]} :
    {memoriaList:[{memoriaId:123, type:'SKILL', artList:[id]}]}
  const out = project([caster,{...caster,connectId:2,charId:2,memoriaList:[]}],lists,offered)
  const keys = out[Object.keys(lists)[0]][0]?.artList
  assert(keys?.length,'unhandled '+JSON.stringify(a))
  const row = art(out,id)
  if (a.code === 'IGNORE') {
    assert.equal(keys.length,14)
    const guards=Array.from(keys,k=>art(out,k))
    assert.equal(new Set(guards.map(x=>x.sub)).size,14)
    assert.equal(guards.filter(x=>offered[x.artId]==='GUARD_BAD532'&&x.sub==='DEBUFF').length,1)
    projected.push(...guards)
    assert(keys.every(k=>art(out,k).code==='IGNORE'))
  } else {
    assert(keys.includes(id),id)
    projected.push(row)
    const bad=a.code==='CONDITION_BAD'
    assert.equal(row.code,a.code)
    assert.equal(row.sub, a.code==='BUFF'?'ATTACK':a.code==='CONDITION_GOOD'?'MP_PLUS_BLAST':bad?'DEBUFF':'WEAK_WATER',id)
    if(bad||a.code==='DEBUFF')assert.deepEqual({...row},{...a,sub:row.sub,effect:bad?a.effect:0})
  }
  count(verified,a.code==='CONDITION_GOOD'?a.sub:a.code)
}
const specials = new Map()
for (const rows of [battle.pieceSkills,battle.intrinsicSkills,spirit])
  for (const s of Object.values(rows)) if (s.artList.some(id=>id===100022215||id===310322601)) specials.set(s.memoriaId,s)
for (const h of Object.values(battle.localHelpers))
  for (const x of [h,...Object.values(h.questSlots||{})])
    for (const s of x.memoriaList||[]) if (s.artList.some(id=>id===100022215||id===310322601)) specials.set(s.memoriaId,s)
assert.equal(specials.size,10)
for (const [key,s] of specials) {
  const owner = {...player(15025,[key]),hp:20000}
  const out = project([owner],{memoriaList:[s]},offered)
  const id = s.artList.includes(100022215)?100022215:310322601
  assert.equal(art(out,id)?.code,'OTHER',key)
  if (!projected.some(a=>a.artId===id)) projected.push(art(out,id))
  assert.deepEqual(Array.from(out.memoriaList[0].artList),Array.from(s.artList).filter(k=>arts[k].code!=='TURN_ENEMY'))
  count(verified,arts[id].code)
}
// Check pass-through behavior separately from the compatibility cases.
// Exercise both the definition and its reference through the actual projector.
for (const a of original) {
  if(sources.has(a.artId))continue
  const input={artList:[a],memoriaList:[{memoriaId:123,type:'SKILL',artList:[a.artId]}]}
  events=[]
  const before=JSON.stringify(a)
  const out=questEffects32(input,3102411,true,offered)
  assert.equal(JSON.stringify(out.artList[0]),before)
  assert.equal(out.memoriaList[0]?.artList[0],a.artId)
}
if (tables) {
  process.stdout.write(JSON.stringify({original,projected}))
  return
}
const actualModes={
  museum:catalog.museum.encounters,extermination:catalog.extermination.encounters,
  group:{group:catalog.groupBattle},firstNanohaNative:catalog.firstNanohaNative.quests,
  rebel1065Encounters:catalog.rebel1065Encounters.quests,
  arena:catalog.arena.opponents,ranking:catalog.originalArenaRanking.sourceOpponents.opponents
}
// Each encounter has its own definitions and consumers. Include the
// enemy-only rosters, which a synthetic player-owned skill cannot cover.
const modeStats={}
for (const [mode,quests] of Object.entries(actualModes)) {
  const stats=modeStats[mode]={encounters:0,skills:0,negative:0}
  for (const [quest,q] of Object.entries(quests)) {
    const input={...q.native,...(q.dependencies||q.enemySkills)}
    if (!input.artList?.length) continue
    const label=mode+' '+quest
    const before=JSON.stringify(input)
    events=[]
    const out=questEffects32(input,Number(quest),true,offered)
    assert.equal(JSON.stringify(input),before,label+' mutated input')
    const defs=new Map(out.artList.map(a=>[a.artId,a]))
    for (const name of ['memoriaList','magiaList','doppelList','connectList','formationJsonObjectList','fieldArtList']) {
      for (const skill of out[name]||[]) {
        stats.skills++
        for (const id of skill.artList||[]) assert(defs.has(id),label+' missing '+id)
      }
      for (const skill of input[name]||[]) {
        for (const id of skill.artList||[]) {
          const a=input.artList.find(x=>x.artId===id)
          if (a?.code!=='DEBUFF'&&a?.code!=='CONDITION_BAD') continue
          const row=defs.get(id)
          assert(row&&out[name].some(s=>s.artList.includes(id)),label+' dropped '+id)
          const expected=!sources.has(id)?a:a.code==='DEBUFF'?
            {...a,sub:'WEAK_WATER',effect:0}:{...a,sub:'DEBUFF'}
          assert.deepEqual({...row},{...expected},label+' altered '+id)
          stats.negative++
        }
      }
    }
    const lost=events.filter(([tag])=>['271_isolated','271_missing','271_inactive','271_conflict44','271_unresolved'].includes(tag))
    assert.deepEqual(lost,[],label+' '+JSON.stringify(lost))
    stats.encounters++
  }
}
console.log('Event and Mirrors projections',JSON.stringify(modeStats))
const embedded = new Set(), projections = new Set(), isolated = new Set()
let waves = 0
for (const [id,quest] of Object.entries(battle.quests)) {
  for (const q of [quest,quest.repeat]) {
    if (!q?.enemySkills?.artList?.some(a=>sources.has(a.artId))) continue
    const input = {...q.native,...q.enemySkills,playerList:[]}
    events=[]
    const out = questEffects32(input,Number(id),true,offered)
    ++waves
    for (const a of input.artList) {
      if (!sources.has(a.artId)) continue
      if (!battle.arts[a.artId]) embedded.add(a.artId)
      if (seen('isolated',a.artId)) {
        isolated.add(a.artId)
        if (details) console.log('isolated',id,a.artId,a.sub)
      }
      if (!offered[a.artId]) continue
      const row = art(out,a.artId)
      assert.equal(row?.sub,typeof offered[a.artId]==='string'?'MP_PLUS_BLAST':a.code==='CONDITION_BAD'?'DEBUFF':'WEAK_WATER',id+' / '+a.artId)
      projections.add(a.artId)
    }
  }
}
assert.deepEqual([...isolated],[],'enemy effect lost during projection')
assert.deepEqual([...embedded].sort(),candidates.filter(a=>core.has(a.artId)&&!battle.arts[a.artId]).map(a=>a.artId).sort())
console.log('V53.2 projections',JSON.stringify({verified,waves,embedded:embedded.size,enemyEffects:projections.size,isolated:[...isolated]}))

const lineup = [40535, 35035, 22025, 12175, 15025].map(id => player(id))
for (const [cardId, id, effect] of [[22025,310421220,525],[15025,310421410,275]]) {
  const source = player(cardId), card = battle.players[cardId].cardDefinition
  const connect = {connectId:source.connectId, artList:artifacts(card.cardSkill, arts)}
  const projectTeam = team => project(team, {connectList:[connect]})
  const eligible = Object.values(battle.players).map(p => p.cardDefinition)
    .find(c => c.attributeId === source.align && c.charaNo !== source.charId)
  const match = player(eligible.cardId)
  const noTarget = projectTeam(lineup)
  assert(!art(noTarget, id) && seen('noReceiver53', id) && !seen('isolated', id))
  assert.deepEqual(Array.from(noTarget.connectList[0].artList), Array.from(connect.artList).filter(k => k !== id))
  projectTeam([source, {charId:1001}])
  assert(!seen('noReceiver53', id) && seen('isolated', id))
  for (const [team, target] of [[[source, match], 'CONNECT'], [[source, player(40535), match], 'LIMITED']]) {
    const row = art(projectTeam(team), id)
    assert.equal(row.target, target)
    assert.equal(row.sub, 'ATTACK')
    assert.equal(row.effect, effect)
    assert.equal(row.growPoint, 25)
    assert.equal(row.turn, 1)
    assert.equal(row.limitedValue, target === 'LIMITED' ? String(match.charId) : undefined)
  }
}
const doppel = battle.ownedDoppels.byCardId[15025].skill
for (const [id, caster, lists, target, turn] of [
  [610220700, player(15025,[1502110]), {memoriaList:[spirit[1502110]]}, 'SELF', 1],
  [610320700, player(15025), {doppelList:[doppel]}, 'ALL', 1],
  [630220700, player(13025,[1302112]), {memoriaList:[spirit[1302112]]}, 'SELF', 3]
]) {
  const hits = {[id]:'IMITATE_ATTRIBUTE'}
  const row = art(project([caster], lists, hits), id)
  assert(seen('superior53', id))
  assert.deepEqual([row.code,row.sub,row.target,row.turn,row.rate,row.effect,row.growPoint],
    ['CONDITION_GOOD','MP_PLUS_BLAST',target,turn,1000,1,0])
  for (const [available, active] of [[{},true],[hits,false]]) {
    const out = project([caster], lists, available, active)
    assert(!art(out, id) && !seen('superior53', id))
  }
}
// A mandatory command with nothing else to apply must never grant Blast MP.
const marker = art(project([player(15025)], {doppelList:[{...doppel, artList:[610320700]}]}), 610320700)
assert.equal(marker.code, 'OTHER')
assert.equal(marker.effect, 0)
assert(seen('inert37', 610320700))

// Keep the complete enemy waves, their own art definitions and other skills.
// With no trigger, a mixed skill must retain its second effect and a pure
// skill must leave no dangling references on the enemy.
for (const [qid, skillId, enemyId] of [[1041021,7743,6208], [5142983,8390,1042]]) {
  const q = qid === 5142983 ? battle.quests[qid].repeat : battle.quests[qid]
  const input = {...q.native, ...q.enemySkills, playerList:[]}
  const findEnemy = data => data.waveList.flatMap(w => w.enemyList).find(u => u.charId === enemyId)
  const findSkill = data => data.memoriaList.find(m => m.memoriaId === skillId)
  const before = JSON.stringify(input)
  assert(findEnemy(input).memoriaList.includes(skillId))
  for (const available of [true, false]) {
    const hits = available ? {610220700:'IMITATE_ATTRIBUTE',630220700:'IMITATE_ATTRIBUTE'} : {}
    events = []
    const out = questEffects32(input, qid, true, hits)
    const expected = Array.from(findSkill(input).artList).filter(key => available || key !== 610220700)
    assert.deepEqual(Array.from(findSkill(out)?.artList || []), expected)
    assert.equal(findEnemy(out).memoriaList.includes(skillId), !!expected.length)
    assert.equal(seen('superior53', 610220700), available)
    assert.equal(art(out,610220700)?.sub, available ? 'MP_PLUS_BLAST' : undefined)
    if (skillId === 7743) assert.equal(art(out,610216515).sub, 'DAMAGE_DOWN')
    assert.equal(JSON.stringify(input), before)
  }
}

for (const id of [158900,158901,197700,197701]) {
  const skill = battle.pieceSkills[id]
  const owner = {...player(15025, [id]), hp:20000}
  const out = project([owner], {memoriaList:[skill]})
  const row = art(out, skill.artList[0])
  assert.equal(out.memoriaList[0].cost, skill.cost)
  if (id === 158900 || id === 158901) {
    assert.deepEqual([row.target,row.sub,row.effect,row.growPoint,row.turn],
      ['FIRE','ATTACK',id === 158900 ? 125 : 150,25,1])
  } else {
    // The actual extension of buffs/debuffs requires native resolution.
    assert.equal(row.code, 'OTHER')
    assert.deepEqual(Array.from(out.memoriaList[0].artList), [310322601])
  }
}

const intrinsic = spirit[1502113]
for (const equipment of [[], [100110], [100110,139300]]) {
  const ids = [1502113, 1502110, ...equipment]
  const out = project([player(15025, ids)], {memoriaList:ids.map(id => spirit[id] || battle.pieceSkills[id])})
  assert.deepEqual(Array.from(out.memoriaList.find(s => s.memoriaId === intrinsic.memoriaId).artList),Array.from(intrinsic.artList))
  for (const [id,effect] of [[310201103,150],[310221403,100]]) {
    const row = art(out,id)
    assert.deepEqual([row.sub,row.effect,row.turn], ['ATTACK',effect,1])
    assert.equal(row.growPoint,arts[id].growPoint)
  }
  const expected = equipment.length === 2 ? [1502110,...equipment] : ids
  assert.deepEqual(Array.from(out.playerList[0].memoriaList), expected)
}
console.log('Bridge projections passed (Connect, superior capabilities, enemy waves, inert marker, elemental buffs, turn extension, shared attack, two active slots)')

if (log) {
  const lines = fs.readFileSync(log, 'utf8').split(/\r?\n/)
  const buildOf = line => /\bbuild=(boot-diag-\S+)/.exec(line)?.[1]
  const build = lines.map(buildOf).filter(Boolean).at(-1)
  assert(build, 'No diagnostic build in device log')
  const actions = {}, native = {}
  for (const line of lines) {
    if (buildOf(line) !== build) continue
    const trace = /\bevent=web_story\b.*?\basset=271_(\w+) count=(\d+)/.exec(line)
    if (trace && /^(quest|project531|isolated|noReceiver53|superior53|inert37|missing|unresolved|inactive|slots496|emotionReserve497|emotionSlot497|overflow496|conflict44)$/.test(trace[1]))
      count(actions[trace[1]] ??= {}, trace[2])
    const event = /\bevent=(art35|checkpoint532|active_bind|active_resolve|superior53|superior_path53|superior_query36|dispatch34|charge_marker531|reflect531|barrier_absorb|mp_damaged) ok=(\d)\b/.exec(line)
    if (event) {
      const id = /\b(?:id|skill|armed)=(\d+)/.exec(line)?.[1] || /\b(begin|active|inactive|trigger|ordinary|enhanced|adapted|native)$/.exec(line)?.[1] || 'events'
      count(native[event[1] + (event[2] === '1' ? '' : '_failed')] ??= {}, id)
    }
  }
  console.log('Device events for last build only', JSON.stringify({build, actions, native}))
}
