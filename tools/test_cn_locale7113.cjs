// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_locale7113.cjs <staged www/magica>
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict')
const read = file => fs.readFileSync(process.argv[2] + '/' + file, 'utf8')
const gallery = read('template/collection/CharaCollectionDetail.html')
const cues = read('js/test/SoundTest.js')
for (const id of [13, 14, 15, 19]) {
  const label = gallery.match(new RegExp('data-voice="' + id + '">([^<]+)<'))[1]
  assert(cues.includes('["' + id + '", "' + label + '"]'), label)
}
assert.equal(gallery.split('offNum = model.currentCard.episodeLevel - model.currentCard.magiaLevel;').length, 3)
assert(gallery.includes('剧情等级') && gallery.includes('主页服装'))
assert(read('template/chara/CharaDetail.html').includes('>主页服装<'))
assert(read('template/chara/CharaResult.html').includes('>记忆结晶栏位<'))
for (const file of ['js/_common/nativeCommand.js', 'js/_common/nativeCommand2.js', 'js/util/SortUtil.js',
    'js/quest/QuestUtil.js', 'js/chara/CharaCompose.js', 'js/chara/CharaComposeMagia.js',
    'js/event/training/EventTrainingTop.js']) {
  const code = read(file)
  new vm.Script(code, {filename: file})
  assert.doesNotMatch(code, /事件Lv|篇章Lv|Magia Lv|魔法等级|事件Pt/, file)
}
const source = read('js/libs/jquery-3.7.1.min.js')
const start = source.indexOf('(function(){\n    var cn = '), end = source.indexOf('/* cn-title-fit-', start)
assert(start >= 0 && end > start)
const ctx = vm.createContext({console, __MAGIACN_REQUIRE_TIMEOUT_WATCH__: true})
ctx.window = ctx
vm.runInContext(source.slice(start, end), ctx)

// Read catalogue records directly. The same gallery entries are presented as
// locked, unlocked and quest rewards. No device or saved profile is required.
const engine = read('engine.js')
const stop = engine.indexOf('async function run(){', engine.indexOf('const decode=function readCompactCatalog'))
assert(stop > 0)
const decode = eval(engine.slice(0, stop) + 'return decode})()')
const catalog = decode(new Uint8Array(fs.readFileSync(process.argv[2] + '/master.bin')).buffer)
const {enemyList, doppelList} = catalog.collectionGalleries
const labels = JSON.parse(read('js/libs/missionChallengeMap.json'))
const missions = Object.keys(labels).filter(k=>k.startsWith('userDoppelChallengeList_') && labels[k].includes('事件Lv'))
assert.equal(missions.length, 20)
const raw = {
  enemyList, doppelList, openEnemyList: enemyList, userEnemyList: enemyList.map(enemy => ({enemy})),
  userDoppelChallengeList: missions.map(k=>({challengeId:+k.split('_')[1], challenge:{displayName:labels[k]}})),
  userTotalChallengeList:[{challengeId:8015, challenge:{displayName:'エピソードLvを最大にする 15回目'}}],
  pieceSkill: {memoriaId:115800, shortDescription:'获得事件经验提升[Ⅱ]'},
  shopItemList: ['透明相册','其他道具'].map(name=>({name,description:'内有用于强化篇章Lv的透明相册10个的套装'})),
  unrelated: {designer:'原案・監修：劇団イヌカレー（泥犬）', displayName:'事件Lv', name:'卜者の魔女'},
  parameterMap: {BOSS_NAME:'女王の黄昏'}, speakerNameJa:'七海　やちよ',
  artist:{illustrator:'蒼樹うめ'}, extra:{enemyList:[{enemyId:162, name:'女王の黄昏'}]}
}
const before = JSON.stringify(raw)
const view = ctx.mgCopyDisplay485(raw)
assert.equal(JSON.stringify(raw), before)
const kana = /[ぁ-ゖァ-ヶ]/
for (let i = 0; i < enemyList.length; i++) {
  const row = view.enemyList[i]
  for (const other of [view.openEnemyList[i], view.userEnemyList[i].enemy]) {
    for (const field of ['name', 'title', 'designer']) assert.equal(other[field], row[field], row.enemyId + ':' + field)
  }
  if (row.enemyId <= 200) assert(!kana.test(row.name), row.name)
  if (row.enemyId >= 160) assert.equal(row.description, enemyList[i].description)
  assert(!/監修/.test(row.designer))
}
const byId = id => view.enemyList.find(r=>r.enemyId === id)
assert.equal(byId(161).title, '其性质为开示')
assert.equal(byId(174).name, '阿莉娜·伊芙')
assert.equal(byId(180).title, byId(115).title)
assert.equal(byId(194).title, '其职责为警戒')
assert.equal(byId(201).name, 'ハナミチの魔女')
assert.equal(byId(201).title, 'その性質は生還')
assert(!view.doppelList.some(d=>/監修/.test(d.designer)))
assert(view.userDoppelChallengeList.every(o=>o.challenge.displayName.includes('剧情等级')))
assert.equal(view.userTotalChallengeList[0].challenge.displayName, '使剧情等级达到最大 15次')
assert.equal(view.shopItemList[0].description, '提升剧情等级所需道具10个套装。')
assert.equal(view.shopItemList[1].description, raw.shopItemList[1].description)
assert.equal(view.pieceSkill.shortDescription, '获得篇章点提升[Ⅱ]')
for (const key of ['unrelated','parameterMap','speakerNameJa','artist','extra']) {
  assert.equal(JSON.stringify(view[key]), JSON.stringify(raw[key]), key)
}
const twice = ctx.mgCopyDisplay485(view)
for (const key of ['enemyList','userDoppelChallengeList','userTotalChallengeList','pieceSkill']) {
  assert.equal(JSON.stringify(twice[key]) === JSON.stringify(view[key]), true, key)
}
for (const field of ['name','title','description']) {
  const rows = view.enemyList.filter(e=>kana.test(e[field]))
  console.log('EnemyCollection pending', field, new Set(rows.map(e=>e[field])).size, rows.map(e=>e.enemyId).join(','))
}
// Only the disclosure popup may translate display labels. Probability tables,
// variants, special names, the 1042 player alias and the draw stay intact.
const popup = read('js/gacha/GachaProbability.js')
new vm.Script(popup)
assert(popup.includes('var d=window.mgProbabilityRow7113(row);d.probability={};'))
assert(popup.includes('1042===d.charaId&&(d.displayName=a.storage.user.get("loginName"))'))
const display = ctx.mgProbabilityRow7113
const card = {type:'CARD', cardId:11024, charaId:1102, displayName:'やちよ・みふゆ', subDisplayName:'始まりver.'}
assert.equal(display(card).displayName, '八千代·美冬')
assert.equal(display(card).subDisplayName, '起始ver.')
assert.equal(display({...card,subDisplayName:'纪念版'}).subDisplayName, '纪念版')
for (const record of [{...card,displayName:'已有中文'}, {...card,displayName:'特別な名前'},
  {...card,cardId:10022}, {...card,charaId:1002}, {...card,type:'ITEM'},
  {...card,cardId:10424,charaId:1042,displayName:'Drei'}, {...card,cardId:10424,charaId:1042,displayName:'アリス'},
  {type:'PIECE',pieceId:1107,displayName:'この世界で生きていく'}]) {
  assert.equal(JSON.stringify(display(record)), JSON.stringify(record))
}
const sampled = new Map()
for (const pool of Object.values(catalog.ordinaryGacha.pools)) {
  for (const row of pool.probability?.gachaDrawList || []) {
    sampled.set([row.type,row.cardId || row.pieceId,row.displayName,row.subDisplayName].join('|'),row)
  }
}
let changed = 0
const pending = new Set()
for (const row of sampled.values()) {
  const original = JSON.stringify(row), copy = display(row)
  assert.notEqual(copy, row)
  assert.equal(JSON.stringify(row), original)
  for (const key of Object.keys(row)) {
    if (key !== 'displayName' && key !== 'subDisplayName') assert.equal(copy[key], row[key])
  }
  if (row.displayName !== copy.displayName) changed++
  if (row.charaId !== 1042 && kana.test(copy.displayName)) pending.add(copy.displayName)
  if (row.cardId === 10022) assert.equal(copy.displayName,'七海八千代')
  if (row.pieceId === 1550) assert.equal(copy.displayName,'相识以上，朋友未满')
  if (row.pieceId === 1107) assert.equal(copy.displayName,'和你在这里')
  if (row.pieceId === 1254) assert.equal(copy.displayName,'在这个世界活下去')
}
assert(sampled.size >= 1100 && changed > 900)
assert.equal(pending.size, 0)
console.log('Probability rows', sampled.size, 'updated', changed, 'still contain kana', pending.size)
console.log('V71.13 CN labels, gallery, probability popup and mission projections OK')
