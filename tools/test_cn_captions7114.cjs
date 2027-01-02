// SPDX-License-Identifier: GPL-3.0-only
// Exercise the packaged bridge with real bank/group tables and simulated DOM edges.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
const entry=read('entry.js'),sent=[],audio=[],events={}
let view,edge=360,full=false,serif=false
function element(){return {style:{},dataset:{},isConnected:true,textContent:'',
   replaceChildren(){this.textContent=''},append(span){this.textContent+=span.textContent},
   remove(){this.isConnected=false;if(this===view)view=null}}}
const ctx={performance,location:{hash:'#/MyPage'},setTimeout(){},clearTimeout(){},
  webkit:{messageHandlers:{magiaPacks:{postMessage:()=>0}}},
  addEventListener(type,fn){events[type]=fn},
  document:{body:{append(el){assert(!view);view=el}},createElement:element,
    documentElement:{clientWidth:1024,clientHeight:576},
    getElementById:id=>id==='cardDetail'?{classList:{contains:()=>full}}:null,
    querySelectorAll(selector){
      if(selector.includes('serifFont'))return serif?[{getClientRects:()=>[1],textContent:'原有台词'}]:[]
      return [{getBoundingClientRect:()=>({width:0,height:0,left:240})},
              {getBoundingClientRect:()=>({width:500,height:400,left:edge})}]
    }},
  mgVoice:{play:(key,scope)=>audio.push([key,scope]),stop(){}},mgTalk:{pref:{sub:true}}}
ctx.window=ctx;vm.createContext(ctx)
for(const src of [read('talk/cues.js'),read('talk/lines.js'),entry.slice(entry.indexOf('const mgCharacter38='),entry.indexOf('const mgDisplay20='))])
  vm.runInContext(src,ctx)
const api=ctx.mgPages38
function dispatch(op,data){
  const count=sent.length
  assert(api.dispatch(api.command('game:'+op+','+JSON.stringify(data)),c=>{sent.push(c);return true}))
  return sent.length>count?JSON.parse(sent.at(-1).slice(9)):null
}
function checkNative(c,x,center){
  assert.equal(c.fontSize,16)
  assert.equal(c.txtVisible,'true')
  assert.equal(12+x+c.txtAdjustX,center)
  assert.equal(288+330-c.textFieldSizeY/2-c.txtAdjustY,412)
  assert(!view)
}
const px=name=>Number(new RegExp('(?:^|;)'+name+':([0-9]+)px').exec(view.style.cssText)[1])
function checkWeb(key,center){
  assert.equal(view.textContent.replaceAll('\n',''),api.line(key).replaceAll('\n',''))
  assert(view.textContent.length>0)
  assert(Math.abs(px('left')+px('width')/2-center)<1)
  assert.match(view.style.cssText,/16px\/1\.4 "MagiReco CN Medium"/)
  assert(px('top')<=412)
}
const hospital='vo_char_1014_02_',base='vo_char_1014_00_',kaede='vo_char_1011_52_'
const shared='vo_char_3901_01_'
const motionOnly=new Set()
for(const [bank,gaps] of [[hospital,[24,25,26,34,41]],[kaede,[25,32,37,38]]]){
  for(let n=24;n<=41;n++)assert.equal(!!api.line(bank+n),!gaps.includes(n),bank+n)
  for(const n of gaps)motionOnly.add(bank+n)
}
for(const n of [63,64,65,66])motionOnly.add('vo_char_1201_00_'+n)
for(const n of [63,64,65,66,85,88,91])assert.equal(api.line('vo_char_1201_00_'+n),'')
// Leave native rendering available for an installed script. A motion-only
// group must still receive its own command, without a synthetic web caption.
function checkMissing(voice){
  const cmd=dispatch(481,{voice})
  assert.equal(cmd.voice,voice)
  assert.equal(api.line(voice),'')
  assert(!view)
}
for(const n of [24,25])assert.equal(api.line(shared+n),api.line('vo_char_3901_00_'+n))
checkNative(dispatch(311,{id:'101400',key:base+40,x:380,y:288,fontSize:24}),380,380)
checkNative(dispatch(311,{id:'101402',key:hospital+33,x:380,y:288}),380,380)
let tap=dispatch(481,{voice:hospital+33,x:956,y:12})
assert.equal(tap.x,956);assert.equal(tap.y,12)
checkNative(tap,380,380)
for(const n of [24,25,26,34,41])checkMissing(hospital+n)
dispatch(311,{id:'390101',x:380,key:'idle'})
assert.equal(dispatch(481,{voice:shared+24}).txtVisible,'false')
checkWeb(shared+24,380)
api.hide(shared+25);assert(view)
api.hide(shared+24);assert(!view)
api.command('game:311,'+JSON.stringify({id:'210400',subId:'210402',x:540,txtAdjustX:-160}))
api.directCaption(kaede+26);checkWeb(kaede+26,380)
api.directCaption(kaede+25);assert(!view)
ctx.mgTalk.pref.sub=false
api.directCaption(kaede+26);assert(!view)
ctx.mgTalk.pref.sub=true
function go(route){ctx.location.hash='#/'+route;events.hashchange();assert(!view)}
// Costume recordings must stay on their own bank on both routes.
function christmas(x){
  dispatch(311,{id:'305950',x,key:'idle'})
  for(let i=24;i<=41;i++){
    const voice='vo_char_3059_50_'+i
    motionOnly.add(voice)
    assert(api.line('vo_char_3059_00_'+i))
    checkMissing(voice)
  }
}
christmas(380)
go('CharaCollection')
christmas(250)
const episodes=JSON.parse(fs.readFileSync(__dirname+'/cn_episode_voices7115.json','utf8'))
const episodeKeys=[...Object.keys(episodes),'vo_char_2202_00_05']
assert.equal(episodeKeys.length,84)
for(const key of episodeKeys){
  const id=key.slice(8,12)+'00'
  assert(!ctx.mgLines[key])
  assert(ctx.mgCaptionOnly7114[key])
  assert.equal(api.resolve(key),key)
  const original=episodes[key]?.[0]
  if(original)assert.equal(api.line(key),api.line(original))
  dispatch(311,{id,x:250,key:'idle'})
  const cmd=dispatch(481,{id,voice:key})
  assert.equal(cmd.voice,key)
  assert.equal(cmd.txtVisible,'false')
  checkWeb(key,180)
}
assert.equal(audio.length,0)
console.log('Gallery episode commands retained their original voice IDs:',episodeKeys.length)
dispatch(311,{id:'101402',x:250,key:'idle'})
checkNative(dispatch(481,{voice:hospital+33}),250,180)
checkMissing(hospital+24)
dispatch(311,{id:'390101',x:250,key:'idle'})
assert.equal(dispatch(481,{voice:shared+24}).txtVisible,'false')
checkWeb(shared+24,180)
assert(px('width')+px('left')<edge)
full=true
checkNative(dispatch(311,{id:'101402',key:hospital+33,x:512}),512,512)
checkMissing(hospital+34)
dispatch(311,{id:'390101',x:512,key:shared+24});checkWeb(shared+24,512)
dispatch(311,{id:'101402',x:512,key:'idle'})
const battle='vo_char_1014_00_47'
assert(!ctx.mgLines[battle]&&ctx.mgCaptionOnly7114[battle])
assert.equal(dispatch(481,{voice:battle}),null)
checkWeb(battle,512)
const idle=dispatch(311,{id:'101402',key:battle,voice:battle,x:512,type:0})
assert.equal(idle.key,'idle');assert.equal(idle.type,1);assert(!idle.voice)
assert.deepEqual(audio,[[battle,'archive'],[battle,'archive']])
dispatch(481,{voice:hospital+25,txtVisible:false});assert(!view)
assert.equal(audio.length,2)
go('EventTowerTop');full=false
const quest={motion:k=>k===hospital+33}
const section=()=>api.sectionVoice(api.command('game:481,{"voice":"'+hospital+'33"}'),quest)
serif=true;section();assert(!view)
serif=false;section();checkWeb(hospital+33,180)
assert.equal(audio.length,4)
go('ShopTop')
checkNative(dispatch(311,{id:'101799',x:250,key:'vo_game_0002_01'}),250,180)
go('MyPage')
;(async()=>{
  // Replay the actual groups that lost hand-written captions. Their source
  // poses and recording IDs must be usable even when neither script has text.
  ctx.advLoad=async path=>path.startsWith('/magica/talk/general42/')?
    {ok:true,json:async()=>JSON.parse(read(path.slice('/magica/'.length)))}:{ok:false}
  assert.equal(motionOnly.size,31)
  for(const key of motionOnly){
    const id=key.slice(8,12)+key.slice(13,15),frames=[]
    assert.equal(api.resolve(key),key)
    assert(api.known(key))
    await api.animate(key,id,frame=>frames.push(frame))
    assert(frames.some(frame=>frame.voice===key),key)
    assert.equal(api.line(key),'',key)
  }
  // A late result may update neither the visible text nor the new cue's clock.
  const old='vo_char_9998_02_33',other='vo_char_9998_00_33'
  ctx.mgLines[other]=['另一个音轨','',null]
  let release
  ctx.advLoad=()=>new Promise(resolve=>{release=resolve})
  api.show(old,true);assert(!view)
  api.show(hospital+33,true)
  release({ok:true,json:async()=>({story:{group_1:[{chara:[{voice:old,textHome:'旧句'}]}]}})})
  await new Promise(setImmediate)
  checkWeb(hospital+33,380)
  const missing='vo_char_9997_02_34'
  ctx.advLoad=async()=>({ok:true,json:async()=>({story:{group_2:[{chara:[
    {voice:other,textHome:'不同录音'},{voice:missing,textHome:'同一录音'}]}]}})})
  api.show(missing,true)
  await new Promise(setImmediate)
  assert.equal(view.textContent,'同一录音')
  // A readable, motion-only primary must not mask the installed caption.
  // Test both priority orders and keep the current costume's pose.
  for(const [bank,staged] of [['9996',true],['9995',false]]){
    const id=bank+'50',key='vo_char_'+bank+'_50_24',paths=[]
    ctx.mgGeneral42.push(id)
    if(staged)ctx.mgGeneral50.add(id)
    ctx.mgLines[key]=['','own',20]
    ctx.advLoad=async path=>{
      paths.push(path)
      const first=path.includes('general42')===staged
      const actors=first?[{voice:key,motion:20},{voice:key.replace('_50_','_00_'),textHome:'普通服'}]:
        [{voice:key,textHome:'换装台词',motion:40},{voice:key.slice(0,-2)+'25',textHome:'第二句'}]
      return {ok:true,json:async()=>({story:{group_1:[{chara:actors}]}})}
    }
    api.show(key,true);await new Promise(setImmediate)
    assert.equal(view.textContent,'换装台词')
    assert.equal(ctx.mgLines[key][1],'own');assert.equal(ctx.mgLines[key][2],20)
    api.show(key.slice(0,-2)+'25',true);await new Promise(setImmediate)
    assert.equal(view.textContent,'第二句')
    assert.equal(paths.length,2);assert.notEqual(paths[0],paths[1])
  }
  events.pagehide();assert(!view)
  console.log('Caption routes passed: native/overlay, both outfits, gallery direct & fullscreen, shop, event, late replies')
})().catch(e=>{console.error(e);process.exitCode=1})
