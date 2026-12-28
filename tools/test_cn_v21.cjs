// Run on the staged CN web root only. Mock WK callbacks, never touch real slots.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const root=process.argv[2],read=f=>fs.readFileSync(root+'/'+f,'utf8')
const js=read('entry.js'), engine=read('engine.js'), scene=read('js/quest/scene0/Top.js')
assert(!engine.includes('ios-probe-menu')&&!js.includes('离线工具'))
assert(!scene.includes('movieNeedPack')&&scene.includes('op:"opening"'))
const gallery=read('js/view/collection/CollectionDetailView.js')
const rows=JSON.parse(gallery.split('var captions21=')[1].split(';\nfunction addGallery21')[0])
assert.equal(Object.values(rows).flatMap(Object.keys).length,58)
function draw(mode){
 let callback,timeout,listener,restores=0,dispatches=0,popped=0
 const location={href:'#/GachaAnimation'},obj={gachaResultJson:{tips:{},id:1}}
 const div={on(name,f){callback=f},off(){callback=null}}
 const ctx={location,$:()=>div,addEventListener(k,f){listener=f},removeEventListener(){listener=null},
  setTimeout(f,ms){if(ms===500)f();else timeout=f},clearTimeout(){timeout=null},
  gameCommand(c){dispatches++;assert.match(c,/^game:231,/);return mode!=='missing'},
  define(_,factory){factory(null,null,obj,null,{setWebView(v){if(v)restores++},endGachaAnimation(){popped++}}).init()}}
 ctx.window=ctx
 vm.runInNewContext(read('js/gacha/GachaAnimation.js'),ctx)
 const late=callback
 callback({},'unrelated');assert.equal(restores,0)
 if(mode==='ok')callback({},'GachaResult')
 else if(mode==='leave'){location.href='#/MyPage';listener()}
 else timeout()
 late({},'GachaResult')
 assert.equal(dispatches,1);assert.equal(restores,1);assert.equal(popped,mode==='ok'?0:1)
 assert.equal(location.href,mode==='leave'?'#/MyPage':'#/GachaResult')
}
for(const m of ['ok','missing','timeout','leave'])draw(m)
const slots=new Map()
global.window=global;global.document={cookie:''}
window.webkit={messageHandlers:{magiaSaves:{postMessage:async({op,slot,value})=>op==='read'?slots.get(slot)||'':slots.set(slot,value)}}}
window.mg97={saved(){},failed(){},response(){}}
const src=engine.split('async function run(){')[0]
const api=Function('return '+src+'return {setupGame,S:require("./session"),P:require("./profiles"),decode}})()')()
;(async()=>{
 const catalog=api.decode(Uint8Array.from(fs.readFileSync(root+'/master.bin')).buffer)
 assert(catalog.historicalRaids&&catalog.part2HardRecovered&&catalog.historicalFiveShops)
 const session=await api.setupGame(api.P,api.S,catalog)
 const query=()=>session.dispatch('GET','/magica/api/page/GachaTop','{}').body
 const page=query(),ids=page.gachaScheduleList.map(s=>s.id)
 assert.equal(page.resultCode,'success');assert.equal(new Set(ids).size,ids.length)
 assert(ids.length>1);assert.deepEqual(query().gachaScheduleList.map(s=>s.id),ids)
 console.log('V21 catalog, gallery, callback and menu checks passed. Gacha schedules',ids)
})().catch(e=>{console.error(e);process.exitCode=1})

const sent=[],listeners={}
const ctx={location:{origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:'#/GachaTop'},
 document:{open(){},getElementById(){},addEventListener(){},head:{append(x){x.isConnected=true}},createElement:()=>({remove(){}})},
 navigator:{},MutationObserver:class{observe(){}},addEventListener(k,v){listeners[k]=v},setTimeout(){},
 webkit:{messageHandlers:{gameCommand:{postMessage:c=>sent.push(c)}}}}
ctx.window=ctx
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8'),ctx)
vm.runInContext(js.slice(js.indexOf('/* MG20_DISPLAY */'),js.indexOf('function gameCommand(c)'))+';window.cmd=mgDisplay20',ctx)
assert(ctx.cmd('game:470,{"memoriaIdList":[1]}'))
assert(ctx.cmd('game:430,{"id":1}'))
ctx.location.hash='#/MyPage';listeners.hashchange()
assert(sent.includes('game:431')&&sent.includes('game:471'))
assert(ctx.__mgDisplay20('game:351,resource/movie/other/op_movie3.usm'))
assert(!ctx.__mgDisplay20('game:351,resource/movie/../bad.usm'))
assert(!ctx.__mgDisplay20('game:231,not_json'))
assert(ctx.__mgDisplay20('game:231,{"tips":{"type":2}}'))
const arena=read('js/view/arena/ArenaFreeRankView.js')
const fix=arena.slice(arena.indexOf('setTimeout(function(){\n var wrap='),arena.indexOf('},850)')+6)
const seen=[]
vm.runInNewContext(fix,{setTimeout:f=>f(),getComputedStyle:x=>x,a:{doc:{querySelector:()=>({
 querySelectorAll:()=>['1','0'].map(opacity=>({opacity,style:{setProperty:(key,val)=>seen.push([opacity,key,val])}}))
})}}})
assert.deepEqual(seen.map(x=>x[0]),['0','0','0'])
assert.deepEqual(seen[1],['0','opacity','1'])
