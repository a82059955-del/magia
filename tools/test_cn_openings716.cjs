// SPDX-License-Identifier: GPL-3.0-only
// Run the staged CN story handlers with deterministic animation, transport
// and native completions. No game saves, no real timers.
'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(path.join(process.argv[2],name),'utf8')
const common=read('js/_common/backboneCommon.js')
const intro=read('js/quest/puellaHistoria/Top.js')
const daily=read('js/event/dailytower/EventDailyTowerTop.js')
const transport=read('engine.js')
function part(s,a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i)
  assert(i>=0&&j>i,a)
  return s.slice(i,j)
}
const installed=part(common,'a.onScreen716=function',';a.storage={}')
const source=part(transport,'try{root.nativeCallback(Object.defineProperty','catch(e){}')+'catch(e){}'
let echo
Function('root',source)({nativeCallback:value=>{echo=value}})
assert(echo.mgPageEcho716)
assert.equal(JSON.stringify(echo),'{}')
for(const code of [common,daily,intro,read('js/user/MyPage.js'),read('js/_common/router.js')])new Function(code)
function channel(){
  const handlers=new Map()
  const obj={
    on(k,f){handlers.set(k,f)},
    one(k,f){handlers.set(k,(...args)=>{handlers.delete(k);f(...args)})},
    off(ns){for(const k of handlers.keys())if(k.endsWith(ns))handlers.delete(k)},
    trigger(name,res){for(const [k,f] of [...handlers])if(k.split('.')[0]===name)f({},res)},
    handlers
  }
  return obj
}
const location={hash:''},storage=new Map(),clock=new Map(),shade=channel(),cmd=channel()
const requests=[],played=[],visible=[],endings=[],stored=[]
const app={linkList:{userQuestAdventureRegist:'register'},ready:{target:{classList:{contains:()=>false}}},
  addClass(){},storage:{userQuestAdventureList:{toJSON:()=>[]}},responseSetStorage:r=>stored.push(r)}
const native={setWebView:x=>visible.push(x),startStory:(...args)=>played.push(args),endL2d(){},changeBg(){}}
const ajax={ajaxPost(url,args,cb){assert.equal(url,'register');requests.push([args.adventureId,cb])}}
const setTimer=(fn,ms)=>{assert.equal(ms,500);clock.set(fn,ms);return fn}
const nativeDone=data=>cmd.trigger('nativeCallback',data)
const local={setItem(k,v){storage.set(k,v)}}
let foreign=0
cmd.on('nativeCallback.other',()=>foreign++)
Function('a','q','l','location','window','setTimeout','clearTimeout',installed)(
 app,{each:(a,f)=>a.forEach(f)},node=>node==='#commandDiv'?cmd:shade,location,{},setTimer,id=>clock.delete(id))
function enter(name){
 location.hash='#/'+name
 app.leaveOpening716()
 app.location=name
}
function goIntro(){
 enter('PuellaHistoriaTop')
 const call=part(intro,'b.playStory({opening716:',')};return{needModelIdObj:')+')'
 Function('b','e','k','location','localStorage','window',call)(app,native,ajax,location,local,{})
}
function goDaily(id,history=[]){
 enter('EventDailyTowerTop')
 const call=part(daily,'if(!u)I();else b.playStory({opening716:', '},conbertRomaNum:')
 Function('b','p','x','n','u','I',call)(app,native,ajax,{userQuestAdventureList:history},id,()=>endings.push(id))
}
function animate(){shade.trigger('webkitAnimationEnd')}
function tick(){for(const f of [...clock.keys()]){clock.delete(f);f()}}
function acknowledge(){requests.at(-1)[1]({resultCode:'success'})}
const watched='watchPuellaHistoriaPrologue',prologue='103401-1_iTr7I'
// Leaving before the animation, during the transition or while the POST
// is pending must not affect the next page, including another Daily Tower.
goIntro();enter('EventTrainingCharaSelect');animate();tick();nativeDone(echo)
assert.equal(requests.length,0)
goIntro();animate();enter('EventTrainingTop');tick()
assert.equal(requests.length,0)
goDaily('519910-0');animate();tick()
assert.equal(requests.at(-1)[0],'519910-0')
goDaily('519110-0');acknowledge()
assert.equal(stored.length,0)
assert.equal(played.length,0)
animate();tick();acknowledge()
assert.deepEqual(played,[['519110-0',{canAuto:false,canOpenLog:false}]])
nativeDone(echo)
assert.equal(endings.length,0)
nativeDone({isSkipped:false});nativeDone({})
assert.deepEqual(endings,['519110-0'])
goDaily('519910-0',[{adventureId:'519910-0'}])
goDaily(null)
assert.deepEqual(endings,['519110-0','519910-0',null])
assert.equal(played.length,1)
goIntro();animate();tick();acknowledge()
assert.deepEqual(played.at(-1),[prologue])
const old=cmd.handlers.get('nativeCallback.opening716')
enter('EventTrainingCharaSelect')
assert(!cmd.handlers.has('nativeCallback.opening716'))
old({},{});nativeDone(echo)
assert(!storage.has(watched))
assert.equal(location.hash,'#/EventTrainingCharaSelect')
goIntro();animate();tick();acknowledge()
old({},{});nativeDone(echo)
assert(!storage.has(watched))
nativeDone({isSkipped:false})
assert.equal(storage.get(watched),'true')
assert.equal(location.hash,'#/MyPage')
assert.equal(visible.at(-1),true)
assert(foreign>0&&cmd.handlers.has('nativeCallback.other'))
// Resolve stale AMD modules and an overdue hotReload on a later visit.
for(const [file,names] of [['routes',['MyPage','PuellaHistoriaTop']],
 ['eventRoutes',['EventDailyTowerTop','EventTrainingTop','EventTrainingCharaSelect']]]){
 const routes=read('js/_common/'+file+'.js')
 for(const name of names){
  const src=part(routes,name+':{url:"'+name,'}},')+'}}'
  let resolve,hot,fetches=0
  const view={fetch:()=>fetches++}
  const start=Function('b','c','require','hotReload','return ({'+src+'})')(app,app,(_,cb)=>resolve=cb,cb=>hot=cb)[name].pageInit
  enter(name);start();enter(name);resolve(view)
  assert.equal(fetches,0)
  start();resolve(view)
  if(hot){enter('EventDailyTowerTop');hot();assert.equal(fetches,0);enter(name);start();resolve(view);hot()}
  assert.equal(fetches,1)
 }
}
console.log('V71.6 isolated openings, early departure, same-route re-entry, page echoes and delayed AMD passed')
