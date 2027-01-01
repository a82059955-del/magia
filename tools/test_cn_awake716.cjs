// node tools/test_cn_awake716.cjs [path/to/staged/www/magica]
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const boot=fs.readFileSync(path.join(__dirname,'../original/cn-offline/MagiaWebBoot.js'),'utf8');
function page(options={}) {
  const messages=[],events={};
  const ctx=vm.createContext({
    location:{origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:''},
    addEventListener(name,fn){events[name]=fn},
    document:{addEventListener(){},getElementById(){return null},open(){}},
    MutationObserver:class {observe(){}},setTimeout(){},
    webkit:{messageHandlers:{mgTrace17:{postMessage:m=>messages.push(m)}}},
    ...options
  });
  ctx.window=ctx;
  const run=code=>vm.runInContext(code,ctx);
  run(boot);
  return {ctx,run,messages,events};
}

const existing=()=>42;
assert.equal(page({suspendAwake:existing}).ctx.suspendAwake,existing);
assert.equal(page({__MAGIA_OFFLINE_DOCUMENT__:true}).ctx.suspendAwake,undefined);
for(const [origin,pathname] of [
  ['http://127.0.0.1:8982','/magica/collection.html'],
  ['http://127.0.0.1:8982','/other.html'],
  ['https://example.invalid','/magica/index.html']
]) assert.equal(page({location:{origin,pathname}}).ctx.suspendAwake,undefined);
page({webkit:undefined}).run('suspendAwake("")');

const {ctx,run,messages,events}=page();
const guard=ctx.suspendAwake;
run(boot);
assert.equal(ctx.suspendAwake,guard);
ctx.payload=new Proxy({}, {get(){throw Error('read resume data')}});
for(let i=0;i<8;++i)run('suspendAwake(payload)');
assert.deepEqual(JSON.parse(JSON.stringify(messages)),[1,2,3,4].map(count=>({
  kind:'story',phase:'skip',asset:'716_prebootAwake',count,panel:false
})));
events.error({message:'Script error.',error:null});
assert.equal(messages.at(-1).kind,'exception21');
assert.equal(messages.at(-1).type,8);
run('window.__MAGIA_OFFLINE_DOCUMENT__=true;document.open()');
assert.equal(ctx.suspendAwake,guard);
run('var suspendAwake=function(arg){return arg}');
assert.equal(run('suspendAwake(payload)'),ctx.payload);
run('var suspendAwake=function(){throw Error("game error")}');
assert.throws(()=>run('suspendAwake()'),/game error/);
assert.equal(messages.length,5);

if(process.argv[2]){
  // Run the shipped callback, event registration and menu method in order.
  const read=file=>fs.readFileSync(path.join(process.argv[2],'js',file+'.js'),'utf8');
  const base=read('_common/base').match(/var nativeJsonObj=[^]+?window\.bootCount=a\.bootCount};/)[0];
  const hook=read('_common/router').match(/\$\("#suspendAwake"\)\.on\("suspendAwake",function\(b,c\)\{[^}]+}\)/)[0];
  const awake=read('view/user/GlobalMenuView').split('awakeSuspend:')[1].split(',suspendRefresh:')[0];
  let listener;
  const urls=[],args=[];
  const game=page({
    a:{},k:{ajaxSimpleGet:url=>urls.push(url)},
    $(selector){
      assert.equal(selector,'#suspendAwake');
      return {
        on(name,fn){assert.equal(name,'suspendAwake');listener=fn},
        trigger(name,arg){assert.equal(name,'suspendAwake');args.push(arg);listener?.({},arg)}
      };
    }
  });
  game.run('suspendAwake("early");suspendAwake("early")');
  game.run('window.__MAGIA_OFFLINE_DOCUMENT__=true;document.open()');
  game.run(base);
  game.run(hook);
  game.run('suspendAwake("before menu")');
  game.run('a.globalMenuView={awakeSuspend:'+awake+'}');
  assert.deepEqual(urls,[]);
  game.run('suspendAwake("after menu")');
  assert.deepEqual(args,['before menu','after menu']);
  assert.equal(urls.length,1);
  assert.match(urls[0],/^\/magica\/api\/page\/ResumeBackground\?timeStamp=\d+$/);
  assert.deepEqual(game.messages.map(m=>m.asset),['716_prebootAwake','716_prebootAwake']);
  console.log('CN base, router and menu handle the next resume once');
}
console.log('Early resume diagnostics are bounded and payload-free');
