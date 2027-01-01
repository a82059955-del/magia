// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_accomplish716.cjs <staged www/magica>
// Synthetic CN reports in a disposable test store. No installed game data.
'use strict'
function report716(id,payload){
  const waves=payload.waveList
  const report={
    userQuestBattleResultId:id,result:'SUCCESSFUL',totalTurn:3,rateHp:100,
    totalWave:waves.length,continueNum:0,clearTime:5,deadNum:0,turnList:[],
    killNum:waves.reduce((n,w)=>n+w.enemyList.filter(x=>!x.posBody||x.posBody===x.pos).length,0),
    waveList:waves.map(()=>({totalDamage:100000,mostDamage:100000})),
    playerList:payload.playerList.map(player=>({...player,hpRemain:player.hp,mpRemain:25}))
  }
  for(const kind of ['Fire','Water','Timber','Light','Dark','Void','Skill'])report['totalDamageBy'+kind]=0
  report.totalDamageByFire=100000*waves.length
  return report
}

// test_cn_accomplish715.py --result uses the exact same fixture in Chromium.
if(typeof window!=='undefined')window.report716=report716
else {
  const assert=require('node:assert/strict')
  const {create,cut,cc,profile,now,r,src}=require('./test_cn_special50.cjs')
  const periods=Function('require',cut(src,'function periods71(','async function activity71(')+'return periods71')(r)(cc)
  const p=structuredClone(profile)
  p.contentClock={version:1,mode:'historical',anchor:periods.find(x=>x.id===1027).first,selectedAt:now}
  const {ctx,snapshot}=create(p)
  function request(name,args){
    const {body,status}=ctx.session.dispatch(args?'POST':'GET','/magica/api/'+name,JSON.stringify(args||{}))
    assert.equal(status,200,name+' '+body.errorCode)
    return body
  }
  const top=()=>request('page/EventAccomplishTop')
  const initial=top(),card=initial.userCardList.find(x=>x.enabled),deckType=31
  const section=initial.userSectionList.find(s=>s.sectionId===502701).section
  assert.equal(section.clearRewardCode,'ITEM_COMPOSE_ITEM_ALL_PP_5')
  const inventory=()=>snapshot().state.userItemList.find(x=>x.itemId==='COMPOSE_ITEM_ALL_PP')?.quantity||0
  const before=inventory()
  const formationSheetId=initial.userDeckList.find(d=>d.deckType===11).formationSheetId
  const deck=request('userDeck/save',{deckType,formationSheetId,userCardIds:[card.id],
    questPositionIds:[5],userPieceIdLists:[[]],episodeUserCardId:card.id}).userDeckList.find(d=>d.deckType===deckType)
  for(let questBattleId=5027011;questBattleId<=5027015;questBattleId++){
    const last=questBattleId===5027015
    assert.equal(top().offlineAccomplishSelection.battleQuestId,questBattleId)
    const started=request('quest/start',{questBattleId,deckType,questPositionId1:5,userCardId1:deck.userCardId1})
    const id=started.userQuestBattleResultList[0].id
    const payload=request('quest/native/get',{userQuestBattleResultId:id})
    assert.equal(payload.webData.userQuestBattleResultList[0].questBattleId,questBattleId)
    if(questBattleId!==5027011)assert.equal(payload.playerList[0].mpStart,25)
    const report=report716(id,payload)
    const send=()=>request('quest/native/result/send',report)
    const receipt=send().userQuestBattleResultList[0]
    assert.equal(receipt.questBattleStatus,'SUCCESSFUL')
    assert.equal(receipt.id,id)
    assert.equal(inventory(),before+(last?5:0))
    if(last){
      assert.equal(send().userQuestBattleResultList[0].id,id)
      assert.equal(inventory(),before+5)
    }
    request('page/QuestResult')
    const next=top()
    assert.equal(next.offlineAccomplishSelection.battleQuestId,last?5027021:questBattleId+1)
    assert.equal(next.userSectionList.find(s=>s.sectionId===502701).cleared,last)
  }
  console.log('1027 first five settlements, MP carry, +5 section reward, duplicate delivery and next section passed')
}
