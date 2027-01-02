// node tools/test_cn_quest52.cjs <staged www/magica>
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=name=>fs.readFileSync(process.argv[2]+'/'+name,'utf8')
const src=read('entry.js')
const script=src.slice(src.indexOf('const mgCharacter38='),src.indexOf('function mgImage20'))
const files=JSON.parse(read('collection/ranges.json'))
const refs=files['102401'][0].FileReferences
assert.equal(refs.Textures.length,4)
const frame={cheek:0,eyeClose:0,face:'mtn_ex_012.exp.json',id:102401,motion:200,pos:1,posY:0,soulGem:1,tear:0}
const cut=f=>({story:{group_1:[{chara:[f]}]},version:2})
const tick=()=>new Promise(resolve=>setImmediate(resolve))
const route='#/QuestBattleSelect/310241'
const cmd=key=>'game:311,'+JSON.stringify({id:'0',type:1,key,x:280,y:288})
const events={},sent=[],log=[],poses=[],fetches=[],models=[],textureDrops=[],urls=[]
let stagedActor
let removed=0,stages=0,live=0,reply=async()=>cut(frame),from=async()=>actor()
const style=()=>({setProperty(k,v){this[k]=v}})
function actor(){
 live++
 const callbacks={}
 return {textures:[{baseTexture:{}}],internalModel:{width:480,height:1300,
   settings:{json:{FileReferences:refs}},on(k,f){callbacks[k]=f}},
   anchor:{set(){}},position:{set(x,y){this.x=x;this.y=y}},scale:{set(){}},
   motion(group,i){poses.push(refs.Motions[group][i].File)},
   expression(i){poses.push(refs.Expressions[i].File)},
   destroy(){assert(!this.gone);this.gone=true;live--}}
}
const root={isConnected:true,children:['dialog','buttons'],prepend(n){this.children.unshift(n)}}
const ctx={location:{hash:route,origin:'http://localhost'},clearTimeout,setTimeout,
 URL:{revokeObjectURL:url=>urls.push(url)},mgLocalModels:new Set(),
 mgStagePacks:{model:async()=>null},
 advLoad:async path=>{fetches.push(path);return {ok:true,json:reply}},
 fetch:async()=>({ok:false}),document:{getElementById:k=>k==='QuestBattleSelect'?root:null,
  head:{append(){}},createElement(){return {style:style(),clientWidth:1024,clientHeight:576,
  append(){},remove(){const i=root.children.indexOf(this);if(i>=0){removed++;root.children.splice(i,1)}}}}},
 addEventListener(k,f){(events[k]??=new Set()).add(f)},removeEventListener(k,f){events[k]?.delete(f)},
 __mgStory18:(...args)=>log.push(args),__mgDisplay20:c=>{sent.push(c);return true},
 PIXI:{live2d:{Live2DModel:{from:async url=>{models.push(url);return from(url)}}},
  Texture:{removeFromCache:t=>textureDrops.push(t)},BaseTexture:{removeFromCache:t=>textureDrops.push(t)},
  Application:class{
    constructor(){stages++;this.stage={addChild:a=>{stagedActor=this.a=a}}
     this.view={style:style()};this.renderer={resize(){}}}
    destroy(){assert(this.a.gone);stages--}
  }}}
ctx.window=ctx
vm.runInNewContext(script.replace(/const stock26=new Set\(.*\)/,"const stock26=new Set(['100100','100101','100200'])")
 .replace(/const nativePoses=.*/,"const nativePoses={'100100':[[12],[200]],'100101':[[10],[200]],'100200':[[10,11,14,21,30,32,42,51,60],[0,1,100,200,201,300,301,400]]}")+
 '\nwindow.send=mgDisplay20;window.questMotion=mgQuest52.motion;window.scenes=mgCharacter38',ctx)
function clean(){
 assert.deepEqual(root.children,['dialog','buttons'])
 assert.equal(live,0);assert.equal(stages,0);assert(!events.resize?.size)
}
function fire(k){for(const f of events[k])f()}
async function main(){
 const a=cmd(310241),b=cmd('101101')
 assert(ctx.send(a));await tick()
 assert.deepEqual(fetches,['/magica/resource/scenario/json/oneShot/310241.json'])
 assert.deepEqual(models,['http://localhost/magica/resource/image_native/live2d_v4/102401/model.model3.json'])
 assert.deepEqual(poses,['exp/mtn_ex_012.exp3.json','mtn/motion_200.motion3.json'])
 assert.deepEqual(log[0],['loaded','311_quest52_v4_102401',310241])
 assert.match(root.children[0].style.cssText,/pointer-events:none/)
 assert.equal(stages,1);assert.equal(live,1)
 ctx.send('game:312');ctx.send('game:312');clean()
 assert.equal(removed,1);assert.equal(textureDrops.length,2);assert.deepEqual(sent,[])
 // In 510202 and over a thousand other oneShots posY is -50. The CN
 // view halves local Y before projection. A resize must not apply it twice.
 from=async()=>({...actor(),params7113:{height:-90,modelScale:1.3}})
 reply=async()=>cut({...frame,posX:40,posY:-50})
 const cue='vo_char_1024_00_24',motions=[]
 ctx.scenes.homeMotion=(...args)=>motions.push(args)
 assert.equal(ctx.questMotion(cue),false)
 ctx.send(a);assert.equal(ctx.questMotion(cue),false);await tick()
 assert.equal(ctx.questMotion(cue),true)
 assert.deepEqual(motions,[[cue,stagedActor,'102401',false]])
 ctx.location.hash='#/SupportSelect';assert.equal(ctx.questMotion(cue),false)
 ctx.location.hash=route
 const top=288+160-1300*(512*1.3/480)/2+25*1024/576
 for(let i=0;i<2;i++){
   assert.equal(stagedActor.position.x,320)
   assert(Math.abs(stagedActor.position.y-top)<.0001)
   fire('resize')
 }
 ctx.send('game:312');clean()
 assert.equal(ctx.questMotion(cue),false)
 assert.equal(motions.length,1)
 from=async()=>actor()
 reply=async()=>cut({...frame,id:100100})
 ctx.send(b);await tick();ctx.send('game:312')
 assert.deepEqual(sent.splice(0),[b,'game:312']);clean()
 // A native actor lacks the requested expression. Only a matching v4
 // pose can take over. A missing pose on both sides stays on native CN.
 reply=async()=>cut({...frame,id:100101})
 ctx.send(b);await tick();assert.equal(live,1);ctx.send('game:312')
 assert.deepEqual(sent,[]);clean()
 reply=async()=>cut({...frame,id:100101,face:'mtn_ex_999.exp.json'})
 ctx.send(b);await tick();ctx.send('game:312');clean()
 assert.deepEqual(sent.splice(0),[b,'game:312'])
 // 103407 requests expression 020. Neither CN92 nor the v4 descriptor
 // has it, but the motion exists. Keep the original 311 and diagnostics.
 const loa=ctx.mgLoad44,history=cmd('103407'),actual=files['100200'][0].FileReferences
 let checks=0
 ctx.mgLoad44=async (url,options,accept)=>{
   if(accept(actual))throw Error('020 cannot be replaced by 021')
   checks++
   return null
 }
 reply=async()=>cut({...frame,id:100200,face:'mtn_ex_020.exp.json'})
 ctx.send(history);await tick();ctx.send('game:312');clean()
 assert.equal(checks,1)
 assert.deepEqual(sent.splice(0),[history,'game:312'])
 assert(log.some(x=>x[0]==='failed'&&x[1]==='311_quest52_face_100200'&&x[2]===103407))
 ctx.mgLoad44=loa
 reply=async()=>cut({...frame,id:100100})
 // The old page must never send a stale native scene or destroy its successor.
 let resume
 reply=()=>new Promise(r=>resume=r)
 ctx.send(b);await tick();reply=async()=>cut(frame)
 ctx.send(a);await tick();resume(cut({...frame,id:100100}));await tick()
 assert.equal(stages,1);assert.deepEqual(sent,[])
 ctx.location.hash='#/SupportSelect';fire('hashchange');clean()
 ctx.location.hash=route
 from=()=>new Promise(r=>resume=r)
 ctx.send(a);await tick();ctx.send('game:312');resume(actor());await tick()
 clean();assert.deepEqual(sent,[])
 from=async()=>actor()
 reply=async()=>cut({...frame,motion:999,face:'mtn_ex_999.exp.json'})
 ctx.send(a);await tick();assert.equal(live,1)
 assert(log.some(x=>x[1]==='311_quest52_face_102401'))
 assert(log.some(x=>x[1]==='311_quest52_motion_102401'))
 fire('pagehide');clean()
 reply=async()=>({story:{group_1:[{chara:[frame]},{chara:[frame]}]}})
 ctx.send(a);await tick();ctx.send('game:312')
 assert.deepEqual(sent.splice(0),[a,'game:312']);clean()
 reply=async()=>cut(frame)
 from=async u=>{if(typeof u==='string')throw Error('no loose model');return actor()}
 ctx.mgStagePacks.model=async(id,tmp)=>{tmp.push('blob:archive');return {}}
 ctx.send(a);await tick();assert.equal(live,1);ctx.send('game:312');clean()
 assert.deepEqual(urls,['blob:archive'])
 ctx.mgStagePacks.model=async()=>null
 ctx.send(a);await tick();ctx.send('game:312');clean()
 assert.deepEqual(sent.splice(0),[a,'game:312'])
 assert(!models.some(url=>String(url).includes('102400')))
 const n=fetches.length
 ctx.send(cmd('../310241'));await tick();assert.equal(fetches.length,n)
 // An ordinary tower can request a named actor plus a login cue. It
 // shouldn't look for oneShot/vo_char_...json or use the tap's coordinates.
 const tower=read('js/event/tower/EventTowerTop.js')
 assert(tower.includes('else if(live2dId){l2dPrm.id=live2dId;l2dPrm.type=0;'))
 const played=[]
 ctx.location.hash='#/EventTowerTop'
 ctx.document.getElementById=k=>k==='EventTower'?root:null
 ctx.mgVoice={play:(k,scope)=>played.push([k,scope]),stop(){}}
 from=async()=>actor()
 const solo='game:311,'+JSON.stringify({id:'102401',type:0,key:cue,x:246,y:288})
 ctx.send(solo);await tick()
 assert.equal(live,1)
 assert.equal(fetches.length,n)
 assert.deepEqual(played,[[cue,'archive']])
 ctx.send('game:481,'+JSON.stringify({id:'102401',x:902,y:99,voice:cue}))
 assert.equal(played.length,2)
 assert.equal(stagedActor.position.x,246)
 ctx.send('game:312');clean()
 assert.equal(sent.length,0)
 console.log('V52 oneShot 310241, native pair, missing poses, archive, replacement and late teardown passed')
}
main().catch(e=>{console.error(e);process.exitCode=1})
