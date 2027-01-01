// Run with node tools/test_cn_web_errors52.cjs. No game, save or device needed.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const boot=fs.readFileSync(path.join(__dirname,'../original/cn-offline/MagiaWebBoot.js'),'utf8');
const marker='  listen();\n  // The engine replaces';
assert.ok(boot.includes(marker));
// Seed one pending successful result in the VM only. Use the actual
// callback, window error listener, timeout handling and view completion.
const code=boot.replace(marker,`
  window.seed=function(id){
    battle={userQuestBattleResultId:id};
    receipt46={id,quest:3102411,epoch:epoch37,status:'SUCCESSFUL'};
    transition47={saved:receipt46};
  };
`+marker);
const events={},messages=[],timers=new Set(),secret='PRIVATE-DO-NOT-LOG';
let now=1000;
const listen=(name,fn)=>{events[name]=fn};
const location={origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:'#/QuestBackground?'+secret};
const window={location,addEventListener:listen,iosGame:{},webkit:{messageHandlers:{
  mgTrace17:{postMessage:msg=>messages.push(msg)}
}}};
vm.runInNewContext(code,{
  window,location,document:{addEventListener:listen,getElementById:()=>null},Date:{now:()=>now},
  setTimeout(fn,ms){assert.equal(ms,5000);timers.add(fn);return fn},
  clearTimeout(fn){assert.ok(timers.delete(fn))}
});
const tags=prefix=>messages.filter(m=>m.asset?.startsWith(prefix)).map(m=>[m.asset,m.count]);
function install(previous){
  window.requirejs=Object.assign(function(){},{onError:previous});
  events.load({target:{tagName:'SCRIPT',src:'/libs/require.js'}});
  return window.requirejs.onError;
}
const ctx={},err={requireType:'timeout',requireModules:['js/quest/QuestResult'],message:secret};
const hook=install(function(e,x){
  assert.equal(this,ctx);assert.equal(e,err);assert.equal(x,secret);return 42;
});
assert.equal(hook.call(ctx,err,secret),42);
assert.equal(window.__mg15().length,33);
assert.equal(window.__mg15()[13],16);
const original=new Error(secret);
const throws=install(()=>{throw original});
assert.throws(()=>throws({requireType:secret,requireModules:['https://'+secret]}),e=>e===original);
assert.throws(()=>throws({get requireType(){throw new Error('bad metadata')}}),e=>e===original);
events.error({error:{requireType:'scripterror',requireModules:['router']},message:secret});
assert.deepEqual(tags('271_amd52_'),[
  ['271_amd52_hook_timeout',16],['271_amd52_hook_unknown',0],['271_amd52_window_scripterror',4]
]);
assert.deepEqual(tags('271_err52_'),[]);

window.seed(secret);
const opaque={message:'Script error.',error:null};
events.error(opaque);
assert.equal(window.__mgCallback48({mgReceipt491:0,quest:3102411}),false);
now+=5;
events.error(opaque);
assert.equal(timers.size,0);
let reports=0;
assert.equal(window.__mgWaitResult492([opaque.message,'',0,0,null],()=>reports++),true);
assert.equal(timers.size,1);
location.hash='#/QuestResult?'+secret;
now+=4;
events.error({message:secret,error:new TypeError(secret)});
assert.deepEqual(tags('271_err52_'),[
  ['271_err52_bg_handoff_8',-1],['271_err52_bg_ack_8',5],['271_err52_result_wait_1',9]
]);
window.__mgShown47({userQuestBattleResultList:[{id:secret,questBattleId:3102411}]});
assert.equal(timers.size,0);
events.error(opaque);
assert.equal(tags('271_err52_').length,3);
assert.equal(messages.filter(m=>m.kind==='exception21').length,5);
location.hash='#/EventAccomplishTop?'+secret;
events.error({filename:'/magica/js/event/accomplish/EventAccomplishTop.js?'+secret,error:new ReferenceError(secret)});
const eventError=messages.filter(m=>m.kind==='exception21').at(-1);
assert.equal(eventError.file,17);
assert.equal(eventError.screen,2);
location.hash='#/EventAccomplishDeck/'+secret;
events.error(opaque);
const templateError=messages.filter(m=>m.kind==='exception21').at(-1);
assert.equal(templateError.file,0);
assert.equal(templateError.screen,4);
location.hash='#/'+secret;
events.error({filename:'MyPage.js'});
const unknown=messages.filter(m=>m.kind==='exception21').at(-1);
assert.equal(unknown.file,9);
assert.equal(unknown.screen,0);
assert.equal(reports,0);
for(let i=0;i<30;i++)assert.throws(()=>throws(err),e=>e===original);
assert.equal(tags('271_amd52_').length,16);
for(const msg of messages.filter(m=>m.kind==='story')){
  assert.match(msg.asset,/^[0-9][A-Za-z0-9_-]{0,39}$/);
  assert.ok(Number.isInteger(msg.count));
}
assert.ok(!JSON.stringify(messages).includes(secret));
console.log('V52 web errors: AMD forwarding, private metadata, receipt timing and completion passed');
