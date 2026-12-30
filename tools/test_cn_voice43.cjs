const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const web = process.argv[2]
const read = path => fs.readFileSync(path,'utf8')
const ctx = {location:{hash:'#/MyPage'},document:{},addEventListener(){},performance,
  setTimeout(){},clearTimeout(){},advLoad:async url=>{
    assert(url.startsWith('/magica/resource/scenario/json/general/'))
    return {ok:true,json:async()=>JSON.parse(read(web+'/updates43/'+url.slice(8)))}
  }}
ctx.window=ctx
vm.runInNewContext(read(web+'/www/magica/talk/lines.js'),ctx)
vm.runInNewContext(read('original/cn-offline/MagiaCharacter38.js'),ctx)
const helper=ctx.mgPages38
;(async()=>{
  let count=0
  for(const [cue,base] of Object.entries(ctx.mgVoiceAliases43)){
    assert.equal(helper.command('game:120,'+cue),'game:120,'+base)
    const id=cue.slice(8,12)+cue.slice(13,15)
    const cmd=helper.command('game:481,'+JSON.stringify({voice:cue,id}))
    assert.deepEqual(JSON.parse(cmd.slice(9)),{voice:base,id})
    let received=false
    await helper.animate(base,id,frame=>{assert.equal(String(frame.id),id);received=true},false)
    assert(received)
    count++
  }
  assert.equal(count,41)
  assert.equal(helper.resolve('vo_char_3900_00_01'),'vo_char_3900_00_01')
  assert.equal(helper.resolve('vo_char_3057_01_24'),'vo_char_3057_01_24')
  console.log('Verified 41 exact costume pose and recording pairs')
})()
