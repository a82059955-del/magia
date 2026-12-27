// node tools/test_cn_background.js /path/to/packaged/www/magica/entry.js
const assert=require('node:assert/strict'),vm=require('node:vm');
const js=require('node:fs').readFileSync(process.argv[2],'utf8');
const start=js.indexOf('function change({filename,filedir})');
const stop=js.indexOf('window.mgBackground98=',start);
assert(start>0 && stop>start && js.includes('/* MG16_BACKGROUND */'));
const source=js.slice(start,stop);
const tick=()=>new Promise(r=>setImmediate(r));
function make(mode) {
  const ctx={serial:0,active:null,ready:{},URL:{createObjectURL:()=>'blob:test',revokeObjectURL(){}},
    document:{body:{style:{}}},Image:class{
      async decode(){
        if (mode==='broken' || mode==='missing') throw Error('unavailable');
        this.naturalWidth=1024;this.naturalHeight=576;
      }
    },
    mgStagePacks:{ready:async key=>key==='4' && mode==='zip'},
    call:async()=>{if(mode==='missing')throw Error('no bridge');return ['loose','broken'].includes(mode)?'test':''},
    load:async()=>({})};
  ctx.window=ctx;
  vm.runInNewContext(source,ctx);
  return ctx;
}
const req={filedir:'resource/image_native/bg/web/',filename:'web_0400.ExportJson'};
(async()=>{
  for(const [mode,code] of [['loose',2],['zip',3],['bundled',4],['broken',5],['missing',5]]){
    const ctx=make(mode);
    assert.equal(ctx.change(req),true);
    await tick();
    assert.equal(ctx.__mg16bg,code);
    if(code===5)assert.match(ctx.document.body.style.background,/web_0002/);
  }
  const ctx=make('loose');
  let resolve;
  ctx.call=()=>new Promise(r=>{resolve=r});
  ctx.change(req);
  assert.equal(ctx.change({...req,filename:'web_black.jpg'}),false);
  ctx.document.body.style.background='newer';
  resolve('stale');
  await tick();
  assert.equal(ctx.document.body.style.background,'newer');
  console.log('Loose, ZIP, bundle, corrupt, missing, and superseded backgrounds passed');
})().catch(e=>{console.error(e);process.exitCode=1});
