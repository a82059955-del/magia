// node tools/audit_cn_effects53.cjs <staged www/magica> [device.log] [--details]
// The catalogue, the bridge's projected input and the device observations
// answer different questions. None of these alone measures damage on device.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const details = process.argv.includes('--details')
const args = process.argv.slice(2).filter(a => a !== '--details')
assert(args.length === 1 || args.length === 2, 'Expected staged www/magica, optional log and --details')
const [root, log] = args

function cut(source, start, end) {
  const i = source.indexOf(start), j = source.indexOf(end, i)
  assert(i >= 0 && j > i, 'Missing source anchors for ' + start)
  return source.slice(i, j)
}
const engine = fs.readFileSync(path.join(root, 'engine.js'), 'utf8')
const boot = fs.readFileSync(path.join(__dirname, '../original/cn-offline/MagiaWebBoot.js'), 'utf8')
const decode = vm.runInNewContext(cut(engine, 'const decode=function readCompactCatalog', 'function require(key)') + ';decode', {TextDecoder})
const bytes = fs.readFileSync(path.join(root, 'master.bin'))
const catalog = decode(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
const battle = catalog.battle, arts = battle.arts, spirit = catalog.mentalEnhancement.nativeSkills
const artifacts = vm.runInNewContext(cut(engine, 'function artifacts(skill, arts)', 'function applyExterminationMaster') + ';artifacts')
let events
const {suspect32, questEffects32} = vm.runInNewContext(
  cut(boot, 'const suspect32', 'async function prepareBattle32') + ';({suspect32,questEffects32})',
  {window:{__mgStory18(_, key, id) { events.push([key, id]) }}})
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
const count = (map, key) => { map[key] = (map[key] || 0) + 1 }
const bySource = {}, byType = {}
for (const a of candidates) {
  const refs = sources.get(a.artId)
  for (const name of refs.size ? refs.keys() : ['unreferencedInScan']) count(bySource, name)
  count(byType, a.code + '/' + a.sub)
  if (details) console.log(JSON.stringify({definition:a,
    skillIdsBySource:Object.fromEntries([...refs].map(([name, ids]) => [name, [...ids]]))}))
}
console.log('Master definitions (source counts overlap)', JSON.stringify({
  total:Object.keys(arts).length, candidates:candidates.length, bySource, byType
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
  const combined = equipment.length ? 310221403 : 310201103
  const row = art(out, combined)
  assert(seen('merged40', combined))
  assert.deepEqual([row.effect,row.growPoint,row.turn], [250,50,1])
  assert.deepEqual(Array.from(out.memoriaList.find(s => s.memoriaId === intrinsic.memoriaId).artList), [combined,610206103])
  if (equipment.length) assert.equal(art(out, 310201103).effect, 150)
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
    if (trace && /^(quest|isolated|noReceiver53|superior53|inert37|merged40|missing|unresolved|inactive|slots496|emotionReserve497|emotionSlot497|overflow496|conflict44)$/.test(trace[1]))
      count(actions[trace[1]] ??= {}, trace[2])
    const event = /\bevent=(art35|active_bind|active_resolve|superior53|superior_path53|superior_query36|dispatch34|barrier_absorb|mp_damaged) ok=(\d)\b/.exec(line)
    if (event) {
      const id = /\b(?:id|skill|armed)=(\d+)/.exec(line)?.[1] || /\b(begin|active|inactive|trigger|ordinary|enhanced|adapted|native)$/.exec(line)?.[1] || 'events'
      count(native[event[1] + (event[2] === '1' ? '' : '_failed')] ??= {}, id)
    }
  }
  console.log('Device events for last build only', JSON.stringify({build, actions, native}))
}
