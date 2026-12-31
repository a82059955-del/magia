// node tools/test_cn_gallery50.cjs <staged www/magica>
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const read = name => fs.readFileSync(process.argv[2]+'/'+name, 'utf8')
const sent = []
let view
const button = () => ({dataset:{}, style:{}, classList:{contains:()=>false}})
const ui = {
  location:'CharaCollection', isScrolled:()=>false, shortSize:640,
  addClass(){}, removeClass(){}, tapBlock(){},
  doc:{
    createElement:button, querySelector(){}, querySelectorAll(){return []},
    getElementsByTagName(){return [{offsetWidth:1024,offsetHeight:640}]},
    getElementById(){return {...button(),getElementsByClassName(){return []}}}
  }
}
const command = {
  stopVoice(){}, endL2d(){},
  startL2d(o){sent.push([311,o.id,o.key])},
  storyMotionL2dVoice(o){sent.push([481,o.id,o.voice])}
}
const ctx = {
  document:{}, location:{hash:'#/CharaCollection'}, performance,
  clearTimeout(){}, setTimeout(){}, addEventListener(){},
  advLoad: async url => {
    // Simulate an older installed story which would otherwise mask JS102.
    if(url.includes('/scenario/'))return {ok:true,json:()=>({story:{old:[]}})}
    return {ok:true,json:()=>JSON.parse(read(url.slice('/magica/'.length)))}
  },
  define(_,factory){
    view=factory({}, {View:{extend:v=>v}}, ui, null, command)
  }
}
ctx.window=ctx
vm.createContext(ctx)
vm.runInContext(read('talk/lines.js'),ctx)
vm.runInContext(fs.readFileSync('original/cn-offline/MagiaCharacter38.js','utf8'),ctx)
const source = read('js/view/collection/CollectionDetailView.js')
const marker='var mgGallery50='
const rows=JSON.parse(source.split(marker)[1].split(';')[0])
vm.runInContext(source.replace('function mgQuestRows50(', 'window.buildRows=mgQuestRows50;window.refresh=mgQuestRefresh50;function mgQuestRows50('),ctx)
let id,items=[],archive=new Map()
const quest={appendChild(node){items.push(node)}}
view.el={
  contains:b=>items.includes(b)||archive.get(b.dataset.archiveVoice)===b,
  querySelector(sel){
    if(sel.endsWith('.quest'))return quest
    return archive.get(sel.match(/data-archive-voice="([^"]+)"/)?.[1])
  },
  querySelectorAll:()=>items
}
view.model={toJSON:()=>({charaId:id,chara:{}})}
const choose = suffix=>{view.live2dId=view.voicePrefixNo=suffix;ctx.refresh(view)}
function tap(b,full=false){
  view.voiceFullScreen=full
  view.voiceStart({preventDefault(){},currentTarget:b})
}
const bits=JSON.parse(source.split('var cnArchiveBits=')[1].split(';')[0].replace(/(\d+):/g,'"$1":'))
const slots=JSON.parse(source.split('var cnArchiveSlots=')[1].split(';')[0])
function render(owner){
  items=[];archive.clear();id=Number(owner)
  for(const [i,slot] of slots.entries()){
    if(!(bits[id]&(1<<i)))continue
    const key='vo_char_'+id+'_00_'+slot
    archive.set(key,{dataset:{archiveVoice:key,archiveSlot:slot},parentNode:{style:{}}})
  }
  ctx.buildRows(view,id);choose('00')
}
;(async()=>{
  let count=0,extra=0
  for(const [owner,group] of Object.entries(rows)){
    render(owner)
    assert.equal(items.filter(x=>x.dataset.battleCredit==='').length,1)
    const story=JSON.parse(read('talk/general42/'+id+'00.json')).story
    const actors=Object.values(story).flat().flatMap(r=>r.chara||[])
    for(const n of group){
      const key='vo_char_'+owner+'_00_'+n
      const present=items.filter(x=>x.dataset.battleCue===key)
      if(archive.has(key))present.push(archive.get(key))
      assert.equal(present.length,1,key)
      assert(ctx.mgPages38.known(key),key)
      assert.equal(ctx.mgPages38.resolve(key),key)
      assert.equal(ctx.mgLines[key][0],actors.find(x=>x.voice===key).textHome)
      tap(present[0]);assert.deepEqual(sent.pop(),[481,owner+'00',key])
      tap(present[0],true);assert.deepEqual(sent.pop(),[311,owner+'00',key])
      assert.equal(sent.length,0)
      count++
      if([1118,1121,1125,1133].includes(id))extra++
    }
    choose('01')
    for(const item of items){
      assert.equal(item.style.display,'none')
      if(item.dataset.battleCue)tap(item)
    }
    assert.equal(sent.length,0)
  }
  assert.equal(count,713);assert.equal(extra,58)
  render(1042)
  for(const [slot,actor] of [['03','02'],['04','01'],['07','04'],['09','01'],['10','02'],['11','03']]){
    const key='vo_char_1042_00_'+slot
    tap(archive.get(key),true);assert.deepEqual(sent.pop(),[311,'1042'+actor,key])
    tap(archive.get(key));assert.deepEqual(sent.pop(),[311,'1042'+actor,key])
    assert.equal(view.live2dId,'00')
    const poses=[]
    await ctx.mgPages38.animate(key,'104200',frame=>poses.push(String(frame.id)),false)
    assert.equal(poses[0],'1042'+actor)
    tap(archive.get('vo_char_1042_00_06'))
    assert.deepEqual(sent.pop(),[311,'104200','vo_char_1042_00_06'])
    tap(archive.get('vo_char_1042_00_08'))
    assert.deepEqual(sent.pop(),[481,'104200','vo_char_1042_00_08'])
  }
  // Both members share one cue. Each receives only its own pose, including
  // later motion-only frames, and a page switch cancels the entire sequence.
  let next
  ctx.setTimeout=fn=>{next=fn}
  ctx.clearTimeout=()=>{next=null}
  ctx.location.hash='#/MyPage'
  ctx.advLoad=async url=>({ok:true,json:()=>JSON.parse(read('talk/general42/'+url.split('/').pop()))})
  function actor(outfit){
    const frames=[]
    const files=[0,1,100].map(i=>({File:'motion_'+String(i).padStart(3,'0')+'.motion3.json'}))
    return {outfit,frames,motion(group,i){frames.push(i)},
      internalModel:{settings:{json:{FileReferences:{Motions:{Tap:files}}}}}}
  }
  const left=actor('110200'),right=actor('110202')
  const play=()=>ctx.mgPages38.homeMotion('vo_char_1102_00_24',left,left.outfit,false,right)
  await play()
  assert.deepEqual(left.frames,[0])
  assert.deepEqual(right.frames,[1])
  while(next){const tick=next;next=null;tick()}
  assert.deepEqual(left.frames,[0,2,0])
  assert.deepEqual(right.frames,[1,2])
  await play()
  ctx.location.hash='#/CharaCollection'
  next()
  assert.deepEqual(left.frames,[0,2,0,0])
  assert.deepEqual(right.frames,[1,2,1])
  console.log('713 gallery cues, normal/fullscreen, 58 extra captions, costume filtering, shared speakers and paired motions passed')
})().catch(e=>{console.error(e);process.exitCode=1})
