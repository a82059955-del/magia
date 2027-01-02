// node tools/test_cn_boot.js
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8');
const events={},sent=[],calls=[];
const listen=(name,fn)=>{events[name]=fn};
const document={addEventListener:listen,getElementById:()=>null,
  open(){for(const name in events) delete events[name];return this}};
const gameCommand=c=>{calls.push(c);return 17};
const handlers={gameCommand:{postMessage:gameCommand},mgWebVisibility15:{postMessage:v=>sent.push(v)}};
const ctx={document,addEventListener:listen,navigator:{platform:'iPhone'},gameCommand,
  webkit:{messageHandlers:handlers},location:{origin:'https://example.org',pathname:'/magica/index.html'},
  MutationObserver:class{observe(){}},setTimeout(){}};
ctx.window=ctx;
vm.runInNewContext(source,ctx);
assert.equal(ctx.__mg15,undefined);
ctx.location.origin='http://127.0.0.1:8982';
vm.runInNewContext(source,ctx);
ctx.__MAGIA_OFFLINE_DOCUMENT__=true;
assert.equal(document.open(),document);
assert.equal(ctx.clientInformation,ctx.navigator);
assert.equal(ctx.gameCommand('game:21'),17);
ctx.gameCommand('game:400,true');
handlers.gameCommand.postMessage('game:400,false');
ctx.gameCommand('game:400,true,untrusted');
assert.deepEqual(sent,['show','hide']);
assert.equal(calls.length,4);
let previous=0;
ctx.requirejs=Object.assign(function(){},{onError:()=>{previous++},s:{contexts:{_:{
  config:{paths:{router:'router'}},defined:{jquery:{}},registry:{router:{error:true}}}}}});
for (const name of ['replacement.js','jquery-3.7.1.min.js','require.js','baseConfig.js','base.js'])
  events.load({target:{tagName:'SCRIPT',src:'/magica/js/'+name+'?key=secret'}});
ctx.requirejs.onError({requireType:'timeout',requireModules:['router']});
assert.equal(previous,1);
events.error({filename:'MyPage.js',lineno:10,colno:8,error:{name:'TypeError',stack:'fn@http://127.0.0.1:8982/magica/entry.js?secret:1122:9'}});
events.unhandledrejection({reason:'private'});
let state=Array.from(ctx.__mg15());
assert.equal(state.length,33);
assert.equal(state[1],31);
assert.deepEqual(state.slice(4,19),[1,8,8,1,1,9,10,8,1,4,1,18,1,1,-1]);
assert(state.every(Number.isInteger));
assert.deepEqual(state.slice(21,27),[1,0,0,6,1122,9]);
events.error({target:{tagName:'SCRIPT',src:'base.js'}});
assert.equal(ctx.__mg15()[2],16);
const exceptions491=[];
handlers.mgTrace17={postMessage:e=>exceptions491.push(e)};
for(const e of [{error:{name:'unknown'}},{message:'Script error.'},{},{message:'SyntaxError: private'},
                {message:'private'},{error:{name:'TypeError'}}])events.error(e);
assert.deepEqual(exceptions491.map(e=>e.type),[7,8,9,10,11,1]);
assert(!JSON.stringify(exceptions491).includes('private'));
delete handlers.mgTrace17;
console.log('Document replacement, command relay, script/AMD errors, rejection and numeric telemetry passed');

ctx.URL=URL
ctx.location.href='http://127.0.0.1:8982/magica/index.html'
const traces=[]
handlers.mgTrace17={postMessage:d=>traces.push(d)}
ctx.__mgTrace17('api','get','/magica/api/page/MyPage?value=user,gameUser&secret=private',200,{user:{}})
ctx.__mgTrace17('popup','POST','/magica/api/reward/receive',404,{errorCode:'offline_route_not_implemented'})
ctx.__mgTrace17('api','GET','/magica/api/friend/user/private',404,{})
assert.equal(traces[0].requested,3)
assert.equal(traces[0].missing,2)
assert.equal(traces[1].reason,'offline_route_not_implemented')
assert.equal(traces[1].path,'/magica/api/reward/receive')
assert(!JSON.stringify(traces).includes('private'))

// Use distinct native and web handlers, as on the CN client.
;(async()=>{
 const original=[],native=[],requests=[],visibility=[]
 const models=[],enemy={miniCharId:710200,memoriaList:[10,11]},payload={
   artList:[{artId:1,code:'BUFF',sub:'ATTACK_WATER'},{artId:2,code:'CONDITION_GOOD',sub:'MP_PLUS_BLAST'},
     {artId:3,code:'DEBUFF',sub:'WEAK_WATER'},{artId:4,code:'CONDITION_GOOD',sub:'IMITATE_ATTRIBUTE'}],
   memoriaList:[{type:'STARTUP',memoriaId:10,artList:[1,2]},{type:'ABILITY',memoriaId:11,artList:[4]}],
   playerList:[{...enemy,miniCharId:150200,miniMagiaId:150200,miniDoppelId:150209},{miniCharId:710200,miniMagiaId:0,miniDoppelId:"../123"}],waveList:[{enemyList:[enemy,enemy]},{enemyList:[enemy,{miniCharId:699999,miniMagiaId:699900,miniDoppelId:699999}]}],fieldArtList:[{artList:[1,3],artId1:1,artId2:3}],magiaList:[{artList:[3,1]}],
   doppelList:[{artList:[4,2]}],connectList:[{artList:[2,999]}]}
 const saved=JSON.stringify(payload)
 const row={userQuestBattleResultId:'offline-progress-4',questBattleId:10110101,recoveryEpoch:0,preparationOnly:true}
 const w={__mgQuestWK:true,__MAGIA_OFFLINE_DOCUMENT__:true,location:{...ctx.location,hash:"#/MyPage"},navigator:{},
  gameCommand:c=>original.push(c),webkit:{messageHandlers:{mgWebVisibility15:{postMessage:v=>visibility.push(v)},magiaPacks:{async postMessage(m){models.push(m.op+":"+m.id+":"+m.forms);return 1}},mgTrace17:{postMessage(){}},gameCommand:{postMessage:c=>native.push(c)}}},
  addEventListener(){},setTimeout(){},clearTimeout(){},MutationObserver:ctx.MutationObserver,
  document:{open(){},getElementById(){},addEventListener(){}},
  iosGame:{checkPreparation:()=>row,canCancelPreparation:p=>p.preparationOnly,ordinaryPaid:()=>false,
   async questAPI(path,body,p){assert.notEqual(p,row);assert.deepEqual({...p},row);requests.push(path);return {status:200,body:path.endsWith('/get')?payload:{resultCode:'success'}}}}}
 w.window=w
 vm.runInNewContext(source,w)
 w.document.open()
 const req={questId:row.userQuestBattleResultId,resultUrl:'/magica/index.html#/QuestResult',retireUrl:'/magica/index.html#/MainQuest',questLoop:false}
 const c='game:271,'+JSON.stringify(req)
 const entered=c.replace('#/MainQuest','#/MyPage')
 w.gameCommand(c.replace('progress','wrong'))
 assert.equal(w.__mgResumeQuest32('wrong'),false)
 row.recoveryKind='ARENA'
 assert.equal(w.__mgResumeQuest32(req.questId),false)
 delete row.recoveryKind
 assert.equal(w.__mgResumeQuest32(req.questId),true)
 w.__mgReady46()
 w.gameCommand(c);w.gameCommand(c)
 assert.deepEqual(original,[c.replace('progress','wrong')])
 w.gameCommand('game:400,true')
 assert.deepEqual(visibility,['hide'])
 assert.deepEqual(native,[entered])
 const get='/magica/api/quest/native/get',end='/magica/api/quest/native/result/send'
 const out=JSON.parse(await w.__mgBattleAPI(get,'{}')).body
 assert.deepEqual(models,['playerMini:150200:3','playerMini:150209:4','playerMini:710200:1','enemyMini:710200:1','enemyMini:699999:5'])
 assert.deepEqual(out.fieldArtList,[{artList:[3],artId1:3}])
 assert.deepEqual(out.memoriaList,[{type:'STARTUP',memoriaId:10,artList:[2]}])
 assert.deepEqual(out.playerList[0].memoriaList,[10])
 assert.deepEqual(out.waveList[0].enemyList[0].memoriaList,[10])
 assert.deepEqual(out.magiaList[0].artList,[3])
 assert.deepEqual(out.connectList[0].artList,[2])
 assert.deepEqual(out.doppelList[0].artList,[2])
 assert.equal(JSON.stringify(payload),saved)
 const report=JSON.stringify({userQuestBattleResultId:req.questId})
 await assert.rejects(w.__mgBattleAPI(end,'{"userQuestBattleResultId":"different"}'))
 await assert.rejects(w.__mgBattleAPI(end,'{}'))
 const first=w.__mgBattleAPI(end,report)
 const retry=w.__mgBattleAPI(end,report)
 assert.equal(await first,await retry)
 assert.equal(await first,await w.__mgBattleAPI(end,report))
 await assert.rejects(w.__mgBattleAPI(end,'{"changed":true}'))
 w.gameCommand('game:272')
 w.gameCommand('game:272')
 assert.deepEqual(native,[entered,'game:272'])
 assert.deepEqual(visibility,['hide','show'])
 await assert.rejects(w.__mgBattleAPI(end,'{}'))
 await assert.rejects(w.__mgBattleAPI(get,'{}'))
 assert.deepEqual(requests,[get,end])
 w.iosGame.questAPI=async()=>({status:409,body:{resultCode:'error'}})
 assert.equal(w.__mgResumeQuest32(req.questId),true)
 w.__mgReady46()
 assert.equal(JSON.parse(await w.__mgBattleAPI(get,'{}')).status,409)
 assert.deepEqual(native,[entered,'game:272',entered,'game:272'])
 assert.deepEqual(visibility,['hide','show','hide','show'])
 // A resumed quest can reuse both the ID and the exact same row object.
 let finish
 w.iosGame.questAPI=()=>new Promise(resolve=>{finish=resolve})
 assert.equal(w.__mgResumeQuest32(req.questId),true)
 w.__mgReady46()
 const late=w.__mgBattleAPI(get,'{}')
 w.gameCommand('game:272')
 assert.equal(w.__mgResumeQuest32(req.questId),true)
 w.__mgReady46()
 finish({status:200,body:payload})
 await assert.rejects(late,/quest closed/)
 assert.equal(native.at(-1),entered)
 w.iosGame.questAPI=async()=>({status:200,body:payload})
 assert.equal(JSON.parse(await w.__mgBattleAPI(get,'{}')).status,200)
 const stale=w.__mgBattleAPI(end,report)
 w.gameCommand('game:272')
 assert.equal(w.__mgResumeQuest32(req.questId),true)
 w.__mgReady46()
 await assert.rejects(stale,/quest closed/)
 const player={pos:1,cardId:10012,hp:25000}
 const input={playerList:[player],webData:{gameUser:{userQuestBattleResultId:req.questId},
    userQuestBattleResultList:[{id:req.questId,questBattle:{questBattleId:row.questBattleId}}]}}
 let sends=0
 w.iosGame.questAPI=async(path,body)=>{
   if(path===get)return {status:200,body:input}
   sends++
   assert.equal(JSON.parse(body).userQuestBattleResultId,req.questId)
   return {status:200,body:{resultCode:'success'}}
 }
 const cn={result:'SUCCESSFUL',userQuestBattleResultId:'',playerList:[player],waveList:[]}
 await assert.rejects(w.__mgBattleAPI(end,JSON.stringify(cn)))
 await w.__mgBattleAPI(get,'{}')
 for(const bad of [{userQuestBattleResultId:'another'},{playerList:[{...player,hp:1}]}])
   await assert.rejects(w.__mgBattleAPI(end,JSON.stringify({...cn,...bad})))
 await Promise.all([1,2].map(()=>w.__mgBattleAPI(end,JSON.stringify(cn))))
 assert.equal(sends,1)
 w.gameCommand('game:272')
})().catch(e=>{console.error(e);process.exitCode=1})

// Match Android elemental attack points while leaving combat to native Qb.
{
 const project=Function('window',source.slice(source.indexOf('const suspect32'),
   source.indexOf('async function prepareBattle32'))+'return questEffects32')({})
 for(const charId of [1033,1042,1133]){
   const hero={charId,discType1:'MPUP',discType2:'MPUP',discType3:'RANGE_S',discType4:'RANGE_B',discType5:'CHARGE'}
   const cpu={charId,discType1:'MPUP',discType2:'RANGE_S',discType3:'RANGE_B'}
   const ordinary={charId:1001,discType1:'RANGE_H',discType2:'RANGE_V'}
   const input={artList:[],playerList:[hero,ordinary],waveList:[{}, {enemyList:[cpu,hero]}]}
   const result=project(input,1,true,{})
   const cast={...hero,discType3:'RANGE_H',discType4:'RANGE_V'}
   assert.deepEqual(result.playerList,[cast,ordinary])
   assert.deepEqual(result.waveList[1].enemyList,[{...cpu,discType2:'RANGE_H',discType3:'RANGE_V'},cast])
   assert.deepEqual(project(result,1,true,{}),result)
   assert.deepEqual(project({playerList:[hero],waveList:input.waveList},1,true,{}),
     {playerList:[cast],waveList:result.waveList})
   assert.equal(input.playerList[0].discType3,'RANGE_S')
   assert.equal(input.waveList[1].enemyList[0].discType3,'RANGE_B')
 }
 // CN SkillDataPackTable[9] selects the standard buff handler with
 // trigger 2. Keep BUFF_DYING intact for QbUnit::resetParameter.
 const lowHp={artId:330202905,code:'BUFF_DYING',sub:'ATTACK',target:'SELF',
   effect:300,growPoint:20,rate:1000,turn:3}
 const pass={artList:[lowHp,{...lowHp,artId:330203005,sub:'DEFENSE',effect:600}],
   memoriaList:[{memoriaId:1,artList:[330202905,330203005]}],
   playerList:[{memoriaList:[1]}]}
 assert.deepEqual(project(pass,1),pass)
 const cleanse={artList:[{artId:630320800,code:'IGNORE',sub:'CONDITION_BAD'},
   {artId:200301000,code:'REVOKE',sub:'BAD'},{artId:7,code:'IGNORE',sub:'POISON'}],
   memoriaList:[{memoriaId:170000,artList:[630320800,200301000,7]}]}
 assert.deepEqual(project(cleanse,1).memoriaList[0].artList,[200301000,7])
 for(const memoriaId of [201600,201601,1113113,3902113,197700,197701,2203113]){
   const cost=[201600,201601,1113113,3902113].includes(memoriaId),all=memoriaId===2203113
   const arts=cost?[lowHp,{artId:100022215,code:'DAMAGE',sub:'ALLY',effect:801,target:'SELF'}]:
     [{artId:310322601,code:'TURN_ALLY',sub:'BUFF',effect:1,target:'ALL'},
      {artId:all?410322701:410022701,code:'TURN_ENEMY',sub:'DEBUFF',effect:1,target:all?'ALL':'TARGET'}]
   const owner={charId:1001,hp:30000,memoriaList:[memoriaId]}
   const input={playerList:[owner],artList:arts,memoriaList:[{memoriaId,type:'SKILL',artList:arts.map(a=>a.artId)}]}
   const original=JSON.stringify(input),result=project(input,1,true)
   assert.deepEqual(result.memoriaList[0].artList,cost?[lowHp.artId,100022215]:[310322601])
   assert.equal(result.artList[cost?1:0].code,'OTHER')
   assert.equal(JSON.stringify(input),original)
   const sameChar={...owner,memoriaList:[]}
   const distinct=project({...input,playerList:[sameChar,owner]},1,true)
   assert.deepEqual(distinct.playerList[1].memoriaList,[memoriaId])
   assert.equal(distinct.artList[cost?1:0].code,'OTHER')
   const mirrors=project({...input,waveList:[{enemyList:[owner]}]},1,true)
   assert.equal(mirrors.artList[cost?1:0].code,'OTHER')
   assert.deepEqual(mirrors.waveList[0].enemyList[0].memoriaList,[memoriaId])
   for(const data of [input,{...input,playerList:[owner,owner]},{...input,waveList:[{enemyList:[owner,owner]}]}]){
     const fallback=project(data,1,data!==input)
     assert.deepEqual(fallback.playerList[0].memoriaList,cost?[memoriaId]:[])
     assert.deepEqual(fallback.artList,data===input?arts:cost?[lowHp]:[])
   }
 }
 const hits={650222119:'BARRIER',690220504:'MP_PLUS_DAMAGED'}
 const shield={artId:650222119,code:'CONDITION_GOOD',sub:'BARRIER',target:'SELF',rate:1000,turn:5,effect:10000,param:1}
 const mp={artId:690220504,code:'CONDITION_GOOD',sub:'MP_PLUS_DAMAGED',target:'SELF',rate:1000,effect:40,growPoint:100}
 const blast={...mp,artId:123,sub:'MP_PLUS_BLAST'}
 const cost={artId:100022215,code:'DAMAGE',sub:'ALLY',effect:801,target:'SELF'}
 const combo={artList:[shield,mp,blast,cost],playerList:[{charId:1121,hp:19000,memoriaList:[1121113,1144109]}],
   memoriaList:[{memoriaId:1121113,type:'SKILL',artList:[650222119,100022215]},
     {memoriaId:1144109,type:'ABILITY',artList:[690220504,123]}]}
 const bound=project(combo,1,true,hits)
 assert.deepEqual(bound.memoriaList,combo.memoriaList)
 assert.deepEqual(bound.artList.slice(0,3),[{...shield,sub:'MP_PLUS_BLAST'},{...mp,sub:'MP_PLUS_BLAST'},blast])
 assert.equal(bound.artList[3].code,'OTHER')
 assert.equal(combo.artList[0].sub,'BARRIER')
 assert.deepEqual(project(combo,1,true,{}).memoriaList,[{...combo.memoriaList[1],artList:[123]}])
 assert.deepEqual(project(combo,1,false,hits),project(combo,1))
 for(const list of ['connectList','magiaList','doppelList']){
   const input={artList:[shield,mp], [list]:[{artList:[650222119,690220504]}]}
   assert.deepEqual(project(input,1,true,hits)[list],input[list])
 }
 const guard={artId:630320800,code:'IGNORE',sub:'CONDITION_BAD',genericValue:'NONE',rate:1000,target:'ALL',turn:3}
 const protectedTeam={artList:[guard,blast],memoriaList:[{memoriaId:42,artList:[630320800,123]}]}
 const immune=project(protectedTeam,1,true,hits)
 const expanded=immune.memoriaList[0].artList.map(k=>immune.artList.find(a=>a.artId===k))
 assert.equal(expanded.length,14)
 for(const sub of ['INVALID_HEAL_HP','INVALID_HEAL_MP'])assert(expanded.some(a=>a.sub===sub))
 assert.equal(new Set(expanded.slice(0,-1).map(a=>a.sub)).size,13)
 assert(expanded.slice(0,-1).every(a=>a.code==='IGNORE'&&a.turn===3&&a.target==='ALL'&&a.rate===1000))
 assert.deepEqual(expanded.at(-1),blast)
 const plainGuard={...guard,artId:102,sub:'DEBUFF'}
 const bad={artId:9928,code:'CONDITION_BAD',sub:'DAMAGE_UP_BAD_NUM',rate:450,effect:40,target:'ALL',turn:2}
 const immune532=project({artList:[guard,plainGuard,bad],memoriaList:[
   {memoriaId:42,artList:[630320800,102]},{memoriaId:43,artList:[9928]}]},1,true,
   {1800000103:'GUARD_BAD532',9928:{sub:bad.sub,effect:40}})
 assert.equal(immune532.memoriaList[0].artList.length,15)
 assert.equal(immune532.memoriaList[0].artList.at(-2),1800000103)
 assert.deepEqual(immune532.artList.find(a=>a.artId===102),plainGuard)
 assert.deepEqual(immune532.artList.find(a=>a.artId===9928),{...bad,sub:'DEBUFF'})
 assert(!immune532.artList.some(a=>a.artId===guard.artId))
 const unused=project({artList:[bad,blast],memoriaList:[{memoriaId:21,artList:[123]}]},1,true,hits)
 assert.deepEqual(unused.artList,[blast])
 assert.deepEqual(project(protectedTeam,1).memoriaList[0].artList,[123])
 for(const art of [
   {...shield,artId:8074,turn:undefined,effect:20000000},
   {...shield,artId:8123,turn:undefined,effect:20000000},
   {code:'CONDITION_GOOD',sub:'REFLECT_DEBUFF',target:'SELF',artId:9799,param:1,turn:3,rate:1000,effect:3},
   {code:'CONDITION_GOOD',sub:'NO_COST_CHARGE',target:'SELF',artId:690220900,rate:1000}
 ]){
   const input={memoriaList:[{memoriaId:50,artList:[art.artId]}],artList:[art]}
   const offered={[art.artId]:art.sub}
   const out=project(input,1,true,offered)
   assert.equal(out.artList[0].sub,'MP_PLUS_BLAST')
   assert.equal(out.artList[0].effect,art.effect??1)
   for(const change of [{target:'ALL'},{param:4},{rate:500},{effect:2},{turn:1},{growPoint:10}]){
     const invalid=project({...input,artList:[{...art,...change}]},1,true,offered)
     assert(!invalid.memoriaList.length && !invalid.artList.some(a=>a.sub==='MP_PLUS_BLAST'))
   }
 }
 const more={610220900:'NO_COST_CHARGE',610220700:'IMITATE_ATTRIBUTE',610320700:'IMITATE_ATTRIBUTE',630220700:'IMITATE_ATTRIBUTE',630222502:'REFLECT_DEBUFF',
   8038:'WEAK_FIRE',9901:'WEAK_TIMBER',8161:'WEAK_LIGHT',8172:'WEAK_DARK',430322805:'ADD_DAMAGE',9928:'DAMAGE_UP_BAD_NUM'}
 for(const [key,sub] of Object.entries(more)){
   const good=['NO_COST_CHARGE','IMITATE_ATTRIBUTE','REFLECT_DEBUFF'].includes(sub)
   const art={artId:Number(key),code:good?'CONDITION_GOOD':sub==='DAMAGE_UP_BAD_NUM'?'CONDITION_BAD':'DEBUFF',
     sub,target:good?'SELF':'ALL',rate:sub==='DAMAGE_UP_BAD_NUM'?450:1000,turn:2}
   if(sub==='IMITATE_ATTRIBUTE'){
     art.target=art.artId===610320700?'ALL':'SELF'
     art.turn=art.artId===630220700?3:1
   }
   if(sub==='REFLECT_DEBUFF'){art.effect=2;art.turn=3}
   if(sub==='NO_COST_CHARGE')art.turn=1
   if(!good){
     art.effect={8038:30,9901:50,8161:30,8172:80,430322805:3000,9928:40}[key]
     more[key]={sub,effect:art.effect}
   }
   const input={artList:[art],memoriaList:[{memoriaId:10,artList:[art.artId]}]}
   const out=project(input,1,true,more)
   assert.deepEqual(out.memoriaList,input.memoriaList)
   assert.equal(out.artList[0].sub,good?'MP_PLUS_BLAST':sub==='DAMAGE_UP_BAD_NUM'?'DEBUFF':'WEAK_WATER')
   assert.equal(out.artList[0].rate,art.rate)
   assert.equal(out.artList[0].effect,['IMITATE_ATTRIBUTE','NO_COST_CHARGE'].includes(sub)?1:good||sub==='DAMAGE_UP_BAD_NUM'?art.effect:0)
   if(sub==='IMITATE_ATTRIBUTE'||sub==='NO_COST_CHARGE'){
     assert.equal(out.artList[0].growPoint,0)
     assert.equal(art.effect,undefined)
     assert.equal(art.sub,sub)
     assert.equal(out.artList[0].turn,art.turn)
     assert.equal(out.artList[0].target,art.target)
     for(const change of [{turn:2},{target:'CONNECT'},{effect:5},{growPoint:1},{rate:500}]){
       const mismatched=project({...input,artList:[{...art,...change}]},1,true,more)
       assert.equal(mismatched.memoriaList.length,0)
       assert(!mismatched.artList.some(a=>a.sub==='MP_PLUS_BLAST'))
     }
   }
   assert.equal(project(input,1,true,{}).memoriaList.length,0)
 }
 // V37: reconstruct the two reported markers with mixed and standalone skills.
 const power={artId:310201103,code:'BUFF',effect:150,growPoint:25,sub:'ATTACK',target:'SELF',turn:1}
 const water={...power,artId:310221403,sub:'ATTACK_WATER',effect:100}
 const pair38={artList:[power,water,blast],playerList:[{pos:1,memoriaList:[1502113],align:'WATER'}],
   memoriaList:[{type:'SKILL',memoriaId:1502113,artList:[power.artId,water.artId,123]},
     {type:'ABILITY',memoriaId:2,artList:[power.artId]}]}
 const distinct=project(pair38,1011011,true,{})
 assert.deepEqual(distinct.memoriaList[0].artList,[power.artId,water.artId,123])
 assert.deepEqual(distinct.artList[1],{...water,sub:'ATTACK'})
 assert.deepEqual(distinct.artList[0],power)
 const unusedBarrier={artId:8215,code:'CONDITION_GOOD',sub:'BARRIER'}
 assert.deepEqual(project({...pair38,artList:[...pair38.artList,unusedBarrier]},1,true,{}).artList,distinct.artList)
 assert.deepEqual(pair38.artList,[power,water,blast])
 assert.equal(project({...pair38,artList:[power,{...water,turn:5},blast]},1,true,{}).memoriaList[0].artList.length,3)
 assert.deepEqual(project({...pair38,playerList:[{align:'FIRE',memoriaList:[1502113]}]},1,true,{}).memoriaList[0].artList,[power.artId,123])
 const mirrorPair={...pair38,waveList:[{enemyList:[{align:'FIRE',memoriaList:[1502113]}]}]}
 assert.deepEqual(project(mirrorPair,1,true,{}).memoriaList[0].artList,[power.artId,water.artId,123])
 assert.deepEqual(project(mirrorPair,1,false,{}).memoriaList[0].artList,[power.artId,123])
 const dup={playerList:[{pos:1,memoriaList:[111300,112100,111300,999]}, {pos:2,memoriaList:[111300]}],
   artList:[blast],memoriaList:[111300,112100].map(memoriaId=>({type:'SKILL',memoriaId,artList:[123]}))}
 const prepared=project(dup,1011011,true,{})
 assert.deepEqual(prepared.playerList.map(p=>p.memoriaList),[[111300,112100],[111300]])
 assert.equal(dup.playerList[0].memoriaList.length,4)
 const markers=[610220700,610320700].map(artId=>({artId,code:'CONDITION_GOOD',
   sub:'IMITATE_ATTRIBUTE',rate:1000,target:'SELF'}))
 const trial={artList:[...markers,blast,{artId:310421410,code:'BUFF',effect:100,sub:'ATTACK_FIRE',target:'SELF'}],
   memoriaList:[{memoriaId:15,type:'SKILL',artList:[610220700,123,310421410],
     artId1:610220700,artId2:123,artId3:310421410},
     {memoriaId:16,type:'ABILITY',artList:[610320700]}],
   playerList:[{memoriaList:[15,16],align:'WATER'}],
   waveList:[{enemyList:[{memoriaList:[16]}]}]}
 const snapshot=JSON.stringify(trial)
 const safe=project(trial,1011011,true,hits)
 assert.deepEqual(safe.artList,[blast])
 assert.deepEqual(safe.memoriaList,[{memoriaId:15,type:'SKILL',artList:[123],artId1:123}])
 assert.deepEqual(safe.playerList[0].memoriaList,[15])
 assert.deepEqual(safe.waveList[0].enemyList[0].memoriaList,[])
 assert.deepEqual(project(safe,1011011,true,hits),safe)
 assert.equal(JSON.stringify(trial),snapshot)
 for(const list of ['connectList','magiaList','doppelList']){
   const entry=project({artList:markers,[list]:[{artList:[610220700]}]},1,true,hits)
   assert.deepEqual(entry[list][0].artList,[610220700])
   assert.equal(entry.artList[0].code,'OTHER')
 }
 const shared=project({...trial,playerList:[...trial.playerList,{memoriaList:[17],align:'FIRE'}],
   memoriaList:[...trial.memoriaList,{memoriaId:17,artList:[310421410]}]},1,true,hits)
 assert.equal(shared.artList.find(a=>a.artId===310421410).sub,'ATTACK')
 for(const align of ['WATER','FIRE','TIMBER','LIGHT','DARK']){
   const other=align==='FIRE'?'WATER':'FIRE'
   const art={artId:310421408,code:'BUFF',sub:'ATTACK_'+align,target:'CONNECT',effect:225,growPoint:25,turn:1}
   const ally={align,charId:1002,memoriaList:[10],magiaId:50,doppelId:60}
   const playerList=[ally,{align,charId:1003},{align:other,charId:1004,connectId:20,memoriaList:[11]}]
   const input={playerList,artList:[art,{...art,target:'SELF',artId:2},{...art,target:'ALL',artId:3},
     {artId:4,code:'BUFF',sub:'DAMAGE'},{artId:5,code:'CONDITION_GOOD',sub:'BARRIER'}],
     connectList:[{connectId:20,artList:[4,art.artId]}],magiaList:[{magiaId:50,artList:[2,3,5]}],
     doppelList:[{doppelId:60,artList:[2,3]}],
     memoriaList:[{memoriaId:10,artList:[2]},{memoriaId:11,artList:[2,4]}]}
   const before=JSON.stringify(input),o=project(input,1)
   assert.equal(JSON.stringify(input),before)
   assert.deepEqual(project(o,1),o)
   assert.deepEqual(o.artList[0],{...art,sub:'ATTACK',target:'LIMITED',limitedValue:'1002,1003'})
   assert.deepEqual(o.artList[1],{...art,sub:'ATTACK',target:'SELF',artId:2})
   assert.deepEqual(o.artList[2],{...art,sub:'ATTACK',target:align,artId:3})
   assert.deepEqual(o.memoriaList.map(m=>m.artList),[[2],[4]])
   assert.deepEqual(o.magiaList[0].artList,[2,3])
   assert.deepEqual(o.doppelList[0].artList,[2,3])
   assert.deepEqual(project({...input,playerList:[ally,ally]},1).artList[0],{...art,sub:'ATTACK'})
   const caster={...ally,connectId:20}
   const mixed=[caster,{...playerList[2],connectId:21},playerList[1]]
   assert.equal(project({...input,playerList:mixed},1).artList[0].limitedValue,'1003')
   for(const team of [[playerList[2]],[ally,{...ally,align:other}],[]]){
     assert.deepEqual(project({...input,playerList:team},1).connectList[0].artList,[4])
   }
   // Same Connect ID on opposing teams. A receiver on the other side
   // cannot satisfy this side's targeting predicate.
   const mirrors=project({...input,playerList:mixed,waveList:[{enemyList:[caster,{align,charId:1005}]}]},1)
   assert.equal(mirrors.artList[0].limitedValue,'1003,1005')
   const enemy={align,memoriaList:[10]}
   const waveList=[{enemyList:[enemy]},{enemyList:[{...enemy,align:other}]}]
   assert.deepEqual(project({...input,waveList},1).memoriaList.map(m=>m.memoriaId),[11])
 }
}
