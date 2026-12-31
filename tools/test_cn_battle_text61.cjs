// node tools/test_cn_battle_text61.cjs <staged www/magica>
// Use the same full-profile quest start, native/get and translator as the app.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const web=process.argv[2],read=f=>fs.readFileSync(f,'utf8'),src=read(web+'/engine.js')
const end=src.indexOf('async function run(){',src.indexOf('const decode=function readCompactCatalog'))
assert(end>0)
const {r,decode}=eval(src.slice(0,end)+'return {r:require,decode}})()')
const catalog=decode(new Uint8Array(fs.readFileSync(web+'/master.bin')).buffer)
const P=r('./profiles'),B=r('./battle'),cc={...catalog,soloQuestSupport:true}
const now=Date.UTC(2026,11,31,17),stamp='2027/01/01 02:00:00',quest=4000711
const profile=P.createInitial(cc,'full',now),state=profile.state,deck=state.userDeckList.find(x=>x.deckType===11)
const id=state.userCardList.find(c=>c.cardId===22025).id
deck.userCardId1=deck.questEpisodeUserCardId=state.gameUser.leaderId=id
state.user.loginName='ほむら＠小焰'
const args={questBattleId:quest,deckType:11,userCardId1:id,questPositionId1:deck.questPositionId1}
const start=B.start({profile},cc,args,stamp,'test61',now,()=>0.5,stamp)
const {body}=B.get({profile:start.profile},cc,{userQuestBattleResultId:'test61'},now)

function part(s,a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i)
  assert(i>=0&&j>i,a)
  return s.slice(i,j)
}
const boot=read(__dirname+'/../original/cn-offline/MagiaWebBoot.js')
const jquery=read(web+'/js/libs/jquery-3.7.1.min.js')
const context=vm.createContext({console:{warn(){}},__MAGIACN_REQUIRE_TIMEOUT_WATCH__:true})
context.window=context
vm.runInContext(part(jquery,'(function(){\n    var cn = ','/* cn-title-fit-'),context)
assert.equal(typeof context.mgBattleText61,'function')
vm.runInContext(part(boot,'const suspect32=','async function prepareBattle32'),context)
const clone=x=>JSON.parse(JSON.stringify(x))
const display=(x,q=quest)=>context.battleText61(x,q)

const original=JSON.stringify(body)
assert.equal(body.playerList[0].name,'悪魔ほむら')
assert.equal(body.playerList[0].endMessage,'せめて普段は仲よくしましょうね')
const projected=context.questEffects32(body,quest,true),prior=JSON.stringify(projected)
const shown=display(projected)
assert.notEqual(shown,projected)
assert.equal(shown.playerList[0].name,'恶魔焰')
assert.equal(shown.playerList[0].endMessage,'至少平时要好好相处哦。')
assert.equal(shown.userName,'ほむら＠小焰')
assert.equal(shown.connectList[0].name,'好好相处吧')
assert.match(shown.connectList[0].description,/必定无视防御/)
assert.equal(shown.magiaList[0].name,'棒针连续穿刺')
assert.match(shown.magiaList[0].description,/对敌方全体属性强化伤害/)
assert.equal(shown.memoriaList.find(m=>m.memoriaId===2202101).description,'MP100以上时MP获得量提升[Ⅱ]')
assert.equal(shown.memoriaList.find(m=>m.memoriaId===22022).name,'蹂躏这个世界的存在(最大解放)')
assert.deepEqual(clone(shown.scenario.missionList).map(m=>m.description),
  ['无人退场下通关','10回合内通关','不使用续关下通关'])
assert.equal(shown.scenario.title,'觉醒强化结界 火属性')
const enemies=data=>data.waveList.flatMap(w=>w.enemyList)
const i=enemies(body).findIndex(e=>/^象徴の魔女の手下[ⅠⅡⅢⅣ]$/.test(e.name))
assert(i>=0)
assert.equal(enemies(shown)[i].name,'象征魔女的手下'+enemies(body)[i].name.slice(-1))

// Compare the whole native response after excluding only approved label fields.
// This includes the untouched player names in webData, IDs and every art value.
function mechanics(src){
  const data=clone(src)
  for(const p of [...data.playerList,...data.waveList.flatMap(w=>w.enemyList)]){
    delete p.name
    delete p.endMessage
  }
  for(const list of ['connectList','magiaList','memoriaList','doppelList','formationJsonObjectList']){
    for(const skill of data[list]){
      delete skill.name
      delete skill.description
    }
  }
  delete data.scenario.title
  for(const mission of data.scenario.missionList)delete mission.description
  return data
}
assert.deepEqual(mechanics(shown),mechanics(projected))
assert.equal(JSON.stringify(projected),prior)
assert.equal(JSON.stringify(body),original)
assert.deepEqual(clone(display(shown)),clone(shown))

// Check all real card identities against the bundled localized resources.
// This includes the distinct 2201 character and all three lines for 2202.
const names=new Map(JSON.parse(read(web+'/js/libs/charaList.json')).map(x=>[x.id,x.name]))
const lines=new Map(JSON.parse(read(web+'/js/libs/charaMessageList.json')).map(x=>[x.charaNo+'_'+x.messageId,x.message]))
let count=0
for(const {cardDefinition:card,prototype} of Object.values(catalog.battle.players)){
  const charId=card.charaNo
  const playerList=catalog.tables.chara[charId].charaMessageList
    .filter(m=>m.messageId>=43&&m.messageId<=45)
    .map(m=>({...prototype,charId,cardId:card.cardId,name:card.cardName,endMessage:m.message,endMessageId:m.messageId}))
  const copy=display({battleType:'ARENA',playerList},null)
  for(const p of copy.playerList){
    const key=charId+'_'+p.endMessageId
    assert.equal(p.name,names.get(charId),String(card.cardId))
    assert.equal(p.endMessage,lines.get(key),key)
    count++
  }
}
assert.equal(count,Object.keys(catalog.battle.players).length*3)
const sample=catalog.battle.ownedDoppels.byCardId[22015].skill
const replay={battleType:'ARENA',playerList:body.playerList,doppelList:[sample],
  waveList:[{enemyList:body.playerList}],userName:body.userName,opponentUserName:'悪魔ほむら',
  replayId:'test61',replayVersion:'60.0.1',replayData:Buffer.from(original).toString('base64'),
  webData:{userName:'悪魔ほむら',playerList:body.playerList}}
const frozen=JSON.stringify(replay),mirror=display(replay,null)
assert.equal(mirror.doppelList[0].name,'那来做Boss角色吧')
assert.match(mirror.doppelList[0].description,/对敌方全体伤害/)
assert.deepEqual(clone(mirror.doppelList[0].artList),sample.artList)
assert.equal(mirror.waveList[0].enemyList[0].name,'恶魔焰')
for(const k of ['userName','opponentUserName','replayId','replayVersion','replayData','webData'])
  assert.deepEqual(clone(mirror[k]),replay[k])
assert.equal(JSON.stringify(replay),frozen)
assert.equal(JSON.stringify(body),original)

// A sheet slot can reuse the same position number with a different skill.
// Match the original label, icon and effect description, never position alone.
const form=catalog.tables.formationSheet[111].placeSkill5
const liveForm={formationId:5,icon:form.groupId,name:form.name,description:form.shortDescription,artList:[700218601]}
const unknownForm={...liveForm,icon:-1}
const formations=display({formationJsonObjectList:[liveForm,unknownForm]}).formationJsonObjectList
assert.equal(formations[0].name,'英勇梯队')
assert.equal(formations[0].description,'攻击力提升[Ⅰ]&防御力提升[Ⅰ]')
assert.equal(formations[0].artList,liveForm.artList)
assert.equal(formations[1],unknownForm)
assert.equal(display(catalog.battle.quests[2052021].native,2052021).scenario.title,'困惑的涟漪')
assert.equal(display(catalog.battle.quests[3104241].native,3104241).scenario.title,'小丘比的试炼')
const disguised=[{name:'巴マミ',charId:2500,cardId:25004},{name:'環いろは？'},{name:'鏡の魔女'},
  {name:'ヨロイの魔物Ⅱ'},{name:'bst/ミラー',charId:1042},{name:'？？？'}]
const labels=display({waveList:[{enemyList:disguised}]}).waveList[0].enemyList.map(o=>o.name)
assert.deepEqual(clone(labels),['巴麻美','环彩羽？','镜之魔女','铠甲魔物Ⅱ','小丘比/镜像','？？？'])

// Coverage check on this catalog. Kana alone is not proof of translation
// quality, so keep the exact text, identity and value checks above.
let levels=0,units=0
for(const [level,definition] of Object.entries(catalog.battle.quests)){
  const localized=display(definition.native,Number(level))
  assert.doesNotMatch(localized.scenario.title||'',/[ぁ-ゖァ-ヶ]/,level)
  for(const unit of enemies(localized)){
    assert.doesNotMatch(unit.name||'',/[ぁ-ゖァ-ヶ]/,level)
    units++
  }
  levels++
}
console.log('V61 staged quest titles and enemy labels checked',levels,units)

const battle=catalog.battle
const skills={
  memoriaList:[...Object.values(battle.pieceSkills),...Object.values(battle.intrinsicSkills)],
  doppelList:Object.values(battle.ownedDoppels.byCardId).map(x=>x.skill),
  connectList:[],magiaList:[]
}
for(const {cardDefinition:{cardSkill:s,cardMagia:m}} of Object.values(battle.players)){
  if(s)skills.connectList.push({connectId:s.id,name:s.name,icon:s.groupId,description:s.shortDescription})
  if(m)skills.magiaList.push({magiaId:m.id*10+1,level:1,name:m.name,icon:m.groupId,description:m.shortDescription})
}
const skillsBefore=clone(skills),localizedSkills=display(skills)
let checked=0
for(const [key,rows] of Object.entries(localizedSkills)){
  assert.equal(rows.length,skillsBefore[key].length)
  for(const [i,item] of rows.entries()){
    const {name,description,...other}=clone(item)
    const {name:oldName,description:oldDesc,...oldOther}=skillsBefore[key][i]
    if(oldName)assert(name)
    if(oldDesc)assert(description)
    assert.doesNotMatch([name,description].join(' '),/[ぁ-ゖァ-ヶ]/,key+' '+i)
    assert.deepEqual(other,oldOther)
    checked++
  }
}
assert.deepEqual(clone(skills),skillsBefore)
console.log('V61 checked skill labels and preserved parameters',checked)

// Retain opaque user text, mismatched card identities and unknown messages.
const custom={scenario:{title:'私の挑戦'},playerList:[
  {...body.playerList[0],cardId:22015},
  {...body.playerList[0],name:'ほむら＠小焰',endMessageId:99,endMessage:'未收录'}]}
assert.deepEqual(clone(display(custom)),custom)
context.mgBattleText61=undefined
assert(display(body)===body)
console.log('V61 battle labels OK',count,'card/line combinations, quest, skills and replay isolation')
