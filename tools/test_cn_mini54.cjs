// Invoked by test_cn_mini54.py --inputs ... --web ... with the audited filenames on stdin.
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const root = process.argv[2]
const forms = new Set(JSON.parse(fs.readFileSync(0,'utf8')))
const engine = fs.readFileSync(path.join(root,'engine.js'),'utf8')
const start = engine.indexOf('const decode=function readCompactCatalog')
const end = engine.indexOf('function require(key)',start)
assert(start >= 0 && end > start)
const decode = vm.runInNewContext(engine.slice(start,end)+';decode',{TextDecoder})
const file = fs.readFileSync(path.join(root,'master.bin'))
const catalog = decode(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength))
const seen = new Set(), base = new Set(), teaching = [], names = {}
const has = (id,tag='') => ['r','l'].some(side=>forms.has('mini_'+id+'_'+tag+side))
function visit(row,source) {
  if (!row || typeof row!=='object' || seen.has(row)) return
  seen.add(row)
  const id = row.miniCharId || (row.cardName && row.miniCharaNo)
  if (id) {
    assert(has(id),'missing base '+id+' in '+source)
    base.add(id)
  }
  if (row.artList?.length) {
    const key = ['memoriaId','magiaId','connectId','doppelId'].find(k=>row[k]!=null)
    if (key && !row.miniDoppelId) {
      if (typeof row.name==='string' && row.name.trim()) names[key]=(names[key]||0)+1
      else {
        assert.equal(row.doppelId,100100,source)
        teaching.push(source)
      }
    }
  }
  for (const [key,value] of Object.entries(row)) visit(value,source+'.'+key)
}
visit(catalog.battle,'battle')
visit(catalog.mentalEnhancement,'spirit')
assert.deepEqual(teaching.sort(),[1013074,10130754].map(id=>'battle.quests.'+id+'.temporaryDoppel.doppelList.0').sort())
for (const key of ['memoriaId','magiaId','connectId','doppelId']) assert(names[key]>0)
const players = Object.values(catalog.battle.players)
const magia = new Set()
for (const {cardDefinition:card} of players) {
  assert(has(card.magiaCharaNo,'m_'),'missing Magia '+card.cardId)
  magia.add(card.magiaCharaNo)
  assert(card.cardSkill.name.trim() && card.cardMagia.name.trim(), 'unnamed skill '+card.cardId)
  if (card.doppelCardMagia) {
    assert(card.doppelCardMagia.name.trim() && has(card.doppelCharaNo,'d_'),'Doppel '+card.cardId)
  }
}
for (const [id,rule] of Object.entries(catalog.battle.ownedDoppels.byCardId)) {
  assert(has(rule.miniDoppelId,'d_'),'missing owned Doppel '+id)
}
for (const kind of ['localHelpers','npcHelpers']) {
  for (const {player} of Object.values(catalog.battle[kind])) {
    assert(has(player.miniCharId))
    if (player.miniMagiaId) assert(has(player.miniMagiaId,'m_'),kind+' Magia '+player.miniMagiaId)
    if (player.doppelId) assert(has(player.miniDoppelId,'d_'),kind+' Doppel '+player.miniDoppelId)
  }
}
console.log('Battle catalog',base.size,'base IDs, named skills',names,'Android teaching exceptions',teaching.length)
console.log(players.length,'player cards,',magia.size,'Magia forms,',
  Object.keys(catalog.battle.ownedDoppels.byCardId).length,'owned Doppel rules,',
  Object.keys(catalog.battle.localHelpers).length,'local and',
  Object.keys(catalog.battle.npcHelpers).length,'NPC helpers')
