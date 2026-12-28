// Run with a staged www/magica and a mock WK transport.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const js=fs.readFileSync(process.argv[2]+'/entry.js','utf8')
const sent=[],events={},styles=new Set()
const document={head:{append(s){styles.add(s);s.isConnected=true}},
 createElement(){return {remove(){styles.delete(this)}}},addEventListener(){},getElementById(){},open(){}}
const ctx={document,location:{origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:'#/MyPage'},
 addEventListener:(k,v)=>events[k]=v,webkit:{messageHandlers:{gameCommand:{postMessage:c=>sent.push(c)}}},
 MutationObserver:class{observe(){}},setTimeout(){},navigator:{}}
ctx.window=ctx;vm.createContext(ctx)
vm.runInContext(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8'),ctx)
vm.runInContext(js.slice(js.indexOf('/* MG20_DISPLAY */'),js.indexOf('function gameCommand(c)'))+';window.cmd=mgDisplay20',ctx)
assert.equal(ctx.cmd('game:311,{"id":"999999"}'),false)
assert.equal(ctx.__mgDisplay20('game:100,bgm00_system01'),false)
assert.equal(ctx.cmd('game:5,{}'),false)
ctx.location.hash='#/QuestBattleSelect/1'
const character='game:311,{"id":"0","key":"stage_1"}'
assert(ctx.cmd(character))
if(js.includes('MG22_MEDIA')){
 assert(!sent.includes(character));assert.equal(styles.size,0)
 assert(ctx.cmd('game:311,{"id":"100100"}'))
}else{assert.equal(sent.at(-1),character);assert.equal(styles.size,1)}
assert(ctx.cmd('game:312'));assert.equal(styles.size,0)
ctx.location.hash='#/ShopTop'
assert(ctx.cmd('game:311,{"id":"101799"}'));assert(ctx.cmd('game:312'))
ctx.location.hash='#/EventQuest'
assert(ctx.cmd('game:610,[]'));assert(ctx.cmd('game:611'))
ctx.location.hash='#/CharaEnhancementTree'
for(const c of ['1000,{"pointList":[]}','5,{}','6,{}','7,{}','1002,{"scale":50}','1004'])assert(ctx.cmd('game:'+c))
ctx.location.hash='#/MyPage';events.hashchange()
assert.equal(sent.at(-1),'game:1001');assert.equal(styles.size,0)
const frame={dataset:{nativebgkey:'att_dark',src:'resource/image_native/card/frame/att_dark.png'},style:{}}
ctx.mgImage20(frame,{})
assert.equal(frame.style.backgroundImage,'url("/magica/resource/image_native/card/frame/att_dark.png")')
const img={getAttribute:()=>img.src,classList:{contains:()=>true},dataset:{mgReward:'GIFT_301_3'},src:'/magica/resource/image_web/item/set/set_gift_301.png'}
ctx.mgReward20(img);assert.equal(img.src,'/magica/resource/image_native/gift/item_gift_301.png')
img.src='/magica/resource/image_web/item/set/gachaticket10_pack.png'
img.dataset.mgReward='ITEM_GACHA10_TICKET_1,ITEM_CURE_AP_5'
ctx.mgReward20(img);assert.equal(img.src,'/magica/resource/image_web/item/main/gacha10_ticket.png')
console.log('Native scene dispatch, cleanup, frame and shop reward tests passed')
