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
 const original=[],native=[],requests=[]
 const row={userQuestBattleResultId:'offline-progress-4',questBattleId:10110101,recoveryEpoch:0,preparationOnly:true}
 const w={__mgQuestWK:true,__MAGIA_OFFLINE_DOCUMENT__:true,location:ctx.location,navigator:{},
  gameCommand:c=>original.push(c),webkit:{messageHandlers:{mgTrace17:{postMessage(){}},gameCommand:{postMessage:c=>native.push(c)}}},
  addEventListener(){},setTimeout(){},MutationObserver:ctx.MutationObserver,
  document:{open(){},getElementById(){},addEventListener(){}},
  iosGame:{checkPreparation:()=>row,canCancelPreparation:p=>p.preparationOnly,ordinaryPaid:()=>false,
   async questAPI(path,body,p){assert.equal(p,row);requests.push(path);return {status:200,body:{resultCode:'success'}}}}}
 w.window=w
 vm.runInNewContext(source,w)
 w.document.open()
 const req={questId:row.userQuestBattleResultId,resultUrl:'/magica/index.html#/QuestResult',retireUrl:'/magica/index.html#/MainQuest',questLoop:false}
 const c='game:271,'+JSON.stringify(req)
 w.gameCommand(c.replace('progress','wrong'))
 w.gameCommand(c);w.gameCommand(c)
 assert.deepEqual(original,[c.replace('progress','wrong')])
 assert.deepEqual(native,[c])
 const get='/magica/api/quest/native/get',end='/magica/api/quest/native/result/send'
 await w.__mgBattleAPI(get,'{}')
 const first=w.__mgBattleAPI(end,'{}')
 const retry=w.__mgBattleAPI(end,'{}')
 assert.equal(await first,await retry)
 assert.equal(await first,await w.__mgBattleAPI(end,'{}'))
 await assert.rejects(w.__mgBattleAPI(end,'{"changed":true}'))
 w.gameCommand('game:272')
 w.gameCommand('game:272')
 assert.deepEqual(native,[c,'game:272'])
 await assert.rejects(w.__mgBattleAPI(end,'{}'))
 await assert.rejects(w.__mgBattleAPI(get,'{}'))
 assert.deepEqual(requests,[get,end])
})().catch(e=>{console.error(e);process.exitCode=1})
