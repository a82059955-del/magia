// node tools/test_cn_checkpoint532.cjs
// Exercise the same WebKit bootstrap used by quest/get, load and result.
'use strict'
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
const bridge=src.slice(src.indexOf('  const suspect32='),src.indexOf('  function attach()'))
async function play(mode,kind){
  const sent=[],messages=[],sessions=[],api=[]
  const quest=kind?4200911:1011011,id='paid-'+quest
  const row={userQuestBattleResultId:id,questBattleId:quest,recoveryEpoch:1,preparationOnly:false}
  if(kind)Object.assign(row,{recoveryKind:kind,canResumeNative:true,attemptCharged:true})
  const player={name:'環いろは',pos:1,cardId:10015,hp:30129,memoriaList:[42],rateGainMpAtk:1200,rateGainMpDef:900}
  const reply={status:200,body:{
    webData:{gameUser:{userQuestBattleResultId:id,userId:'local'},userQuestBattleResultList:[
      {id,userId:'local',battleType:kind||'NORMAL',questBattleId:quest,questBattleStatus:'LOTTERY',questBattle:{questBattleId:quest}}]},
    battleType:kind||'NORMAL',playerList:[player],waveList:[],
    memoriaList:[{memoriaId:42,type:'SKILL',artList:[650222119,630222502]}],
    artList:[{artId:650222119,code:'CONDITION_GOOD',sub:'BARRIER',effect:10000,turn:5,param:1,rate:1000,target:'SELF'},
      {artId:630222502,code:'CONDITION_GOOD',sub:'REFLECT_DEBUFF',effect:2,rate:1000,turn:3,target:'SELF'}]}}
  const original=JSON.stringify(reply)
  const h={mgTrace17:{postMessage:m=>{if(m.kind==='questSession')sessions.push(m)}},
    magiaPacks:{async postMessage(msg){
      messages.push(msg)
      if(msg.op==='probe')return mode==='old'?0:{650222119:'BARRIER',630222502:'REFLECT_DEBUFF'}
      if(mode==='changed')row.recoveryEpoch++
      return mode==='missing'?0:1
    }}}
  const c={window:null,location:{hash:'#/MyPage',replace(v){this.hash=v}},setTimeout:()=>1,clearTimeout(){},
    __mgQuestWK:true,handlers:()=>h,cnPost:v=>sent.push(v),command(){},addEventListener(){},
    iosGame:{checkPreparation:()=>({...row}),canCancelPreparation:()=>false,ordinaryPaid:()=>!kind,
      special50:()=>!!kind,async restartQuest483(){row.recoveryEpoch++;return {reply}},
      async questAPI(path,body){
        api.push([path,JSON.parse(body)])
        return path.endsWith('/get')?reply:{status:200,body:{resultCode:'success'}}
      }}}
  c.mgBattleText61=(data,level)=>{
    if(level!==quest)throw Error('wrong quest')
    return {...data,playerList:data.playerList.map(p=>({...p,name:'环彩羽'}))}
  }
  c.window=c
  vm.runInNewContext(bridge+';window.launch=nativeQuest32',c)
  if(mode==='manual'){
    assert(c.launch('game:271,'+JSON.stringify({questId:id,jsonMode:0,questLoop:false,
      resultUrl:'/magica/index.html#/QuestResult',retireUrl:'/magica/index.html#/MyPage'})))
    assert(!('jsonMode' in JSON.parse(sent[0].slice(9))))
    return
  }
  assert(c.__mgResumeQuest32(id))
  await c.__mgReady46()
  assert.equal(JSON.stringify(reply),original)
  if(mode==='changed'){
    assert(!sent.length&&!sessions.length)
    assert.equal(messages.at(-1).op,'cancel')
    return
  }
  assert.equal(sent.length,1)
  const load=JSON.parse(sent[0].slice(9))
  assert.equal(load.questId,id)
  assert.equal(load.jsonMode,mode==='saved'?0:undefined)
  assert.equal(sessions[0].checkpoint532,mode==='saved')
  assert.deepEqual(messages.map(m=>m.op),mode==='old'?['probe']:['probe','arm'])
  if(mode!=='old'){
    const armed=JSON.parse(messages[1].response).body
    assert.equal(armed.playerList[0].name,'环彩羽')
    assert.deepEqual(armed.artList.map(a=>[a.sub,a.effect]),[['MP_PLUS_BLAST',10000],['MP_PLUS_BLAST',2]])
  }
  if(mode!=='saved'){
    const answer=await c.__mgBattleAPI('/magica/api/quest/native/get',JSON.stringify({userQuestBattleResultId:id}))
    assert.equal(JSON.parse(answer).body.playerList[0].name,'环彩羽')
  }
  assert.equal(JSON.stringify(reply),original)
  const report={userQuestBattleResultId:'',result:'SUCCESSFUL',waveList:[],playerList:[{pos:1,cardId:10015,hp:30129}]}
  await c.__mgBattleAPI('/magica/api/quest/native/result/send',JSON.stringify(report))
  assert.equal(api.at(-1)[1].userQuestBattleResultId,id)
  assert.equal(api.at(-1)[1].playerList[0].rateGainMpDef,900)
  assert.equal(api.filter(([p])=>p.endsWith('/get')).length,kind?1:0)
}
;(async()=>{
  for(const mode of ['manual','old','missing','saved','changed'])await play(mode)
  for(const kind of ['EXTERMINATION_EVENT','GROUP_BATTLE_EVENT']){
    await play('saved',kind)
    await play('missing',kind)
  }
  console.log('Native resume, stale revision, paid fallback, special modes and result roster passed')
})().catch(e=>{console.error(e);process.exitCode=1})
