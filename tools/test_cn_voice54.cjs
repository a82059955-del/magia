// Invoked by test_cn_voice54.py with verified on-device audio paths on stdin.
'use strict'
const fs = require('node:fs'), assert = require('node:assert/strict')
const sound = JSON.parse(fs.readFileSync(0,'utf8'))
const voices = new Set(sound.voices), music = new Set(sound.bgms)
const dir = process.argv[2], src = fs.readFileSync(dir+'/engine.js','utf8')
function part(left,right){
  const start = src.indexOf(left), end = src.indexOf(right,start+left.length)
  assert(start>=0 && end>start, left)
  return src.slice(start,end)
}
const decode = Function(part('const decode=function readCompactCatalog','function require(key)')+';return decode')()
const bytes = fs.readFileSync(dir+'/master.bin')
const catalog = decode(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
const battle = catalog.battle
const select = Function('integer',part('  function selectWinVoices(', '  // 2017-11 first edition')+
  ';return selectWinVoices')(Number.isSafeInteger)
function has(actor,cue,bank='00'){
  return voices.has('vo_char_'+actor+'_'+bank+'_'+String(cue).padStart(2,'0'))
}
function requireVoice(actor,cue,bank='00'){
  assert(has(actor,cue,bank),[actor,bank,cue].join('_'))
}
function victory(player){
  const {charId,cardId,rank} = player
  assert.equal(battle.players[cardId].cardDefinition.charaNo,charId)
  const count = Math.max(1,rank-2)
  for(let i=0;i<count;i++){
    const p = {...player}
    select({playerList:[p]},catalog,()=>(i+0.5)/count)
    if(charId===3900){
      // Native silent entry has no recorded victory bank.
      assert.equal(p.endMessage,'…………')
      assert.equal(p.endMessageId,43)
      continue
    }
    const cue = i+43
    assert.equal(p.endMessageId,cue,String(cardId))
    requireVoice(charId,cue)
    const rows = catalog.tables.chara[charId].charaMessageList
      .filter(x=>x.messageId===cue && x.charaNo===charId)
    assert.equal(rows.length,1)
    assert.equal(p.endMessage,rows[0].message)
  }
}
const characters = new Set()
for(const {cardDefinition:card,prototype} of Object.values(battle.players)){
  const charId=card.charaNo
  characters.add(charId)
  victory({...prototype,charId,cardId:card.cardId,rank:Number(card.rank.slice(-1))})
}
for(const id of characters){
  for(const cue of [53,54,55,56,57,58,59,60,61,62,70,71,72]) requireVoice(id,cue)
  if(id!==3900) for(const cue of [40,42,43,44,45,47,48,49,50,51,52,68,69,73,74,75]) requireVoice(id,cue)
}
let archived = 0, other = 0, without67 = 0
for(const [cardId,entry] of Object.entries(battle.ownedDoppels.byCardId)){
  const {doppel,charaNo} = battle.players[cardId].cardDefinition
  assert.equal(entry.skill.voice,40)
  assert.equal(entry.skill.doppelId,doppel.id)
  requireVoice(charaNo,40)
  if(doppel.archive){
    archived++
    requireVoice(charaNo,67)
  } else {
    // Non-archive second Magias can lack a separate Doppel start cue.
    // Never manufacture cue 67 from 40 or substitute another character.
    other++
    if(!has(charaNo,67)) without67++
  }
}
const seen = new Set(), bgms = new Set(), skillCues = new Set(), enemyBanks = new Set()
let helpers = 0, enemyUses = 0, bgmUses = 0
function walk(d){
  if(!d || typeof d!=='object' || seen.has(d))return
  seen.add(d)
  if(d.cardId && d.charId && 'endMessageId' in d){
    victory(d)
    helpers++
  }
  if('voiceId' in d){
    assert.match(d.voiceId,/^\d\d$/)
    enemyUses++
    enemyBanks.add(d.charId+'_'+d.voiceId)
    for(const cue of [53,54,55,56,57,58,59,60,61,62,70,71,72,73,74,75])
      requireVoice(d.charId,cue,d.voiceId)
  }
  if(Array.isArray(d.artList) && 'voice' in d){
    if(d.doppelId) assert.equal(d.voice,40)
    else assert([0,70,71,72].includes(d.voice))
    skillCues.add(d.voice)
  }
  for(const key of ['bgm','bgmBoss']){
    if(typeof d[key]==='string'){
      assert(music.has(d[key]),d[key])
      bgms.add(d[key])
      bgmUses++
    }
  }
  for(const v of Object.values(d))if(v && typeof v==='object') walk(v)
}
walk(battle)
assert.deepEqual([...skillCues].sort((a,b)=>a-b),[0,40,70,71,72])
assert.equal(enemyBanks.size,9)
assert(helpers>0 && archived>0 && other>0 && bgms.size>0)
console.log('voice54:',{cards:Object.keys(battle.players).length,characters:characters.size,helpers,
  archived,other,without67,enemyUses,enemyBanks:enemyBanks.size,bgmUses,bgms:bgms.size})
