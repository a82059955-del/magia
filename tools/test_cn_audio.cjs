// node tools/test_cn_audio.cjs /path/to/staged/www/magica
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=f=>fs.readFileSync(process.argv[2]+'/'+f,'utf8')
const entry=read('entry.js'),boot=fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8')
const noop=()=>{},commands=[],logs=[]
function make(native){
 const h={mgTrace17:{postMessage:e=>logs.push(e)}}
 if(native)h.gameCommand={postMessage:s=>commands.push(s)}
 const ctx={location:{origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:'#/MyPage'},
  webkit:{messageHandlers:h},document:{open(){},cookie:'',getElementById:noop,addEventListener:noop},
  navigator:{},addEventListener:noop,setTimeout:noop,MutationObserver:class{observe(){}},
  mg99:{command:noop},mgReading:{command:noop},mg97:{command:noop}}
 ctx.window=ctx;vm.createContext(ctx)
 for(const script of [boot,read('music/player.js'),read('talk/voice.js'),entry.slice(0,entry.indexOf('const advLoad='))])
   vm.runInContext(script,ctx)
 ctx.__MAGIA_OFFLINE_DOCUMENT__=true;ctx.document.open()
 return ctx
}
const ctx=make(true)
for(const c of ['100,bgm01_anime03','103','102','101','110,se_click','111','104,0.4','114,0.2','124,0.6','130,sur_01','131']){
 const before=commands.length
 ctx.gameCommand('game:'+c)
 assert.deepEqual(commands.slice(before),['game:'+c])
}
const voice='vo_char_1001_00_01'
ctx.homeVoice=k=>ctx.mgVoice.play(k,'talk')
ctx.gameCommand('game:120,'+voice)
assert.equal(commands.filter(c=>c==='game:120,'+voice).length,1)
ctx.gameCommand('game:121')
assert.equal(commands.at(-1),'game:121')
const path='fullvoice/section_102201/vo_full_102201-7-'
ctx.mgVoice.play([path+'1',path+'2'])
assert.deepEqual(commands.slice(-2),['game:120,'+path+'1','game:120,'+path+'2'])
assert.equal(logs.at(-1).section,true)
assert(!JSON.stringify(logs).includes('vo_full'))
for(const c of ['game:400,false','game:120,../file','game:104,5','game:261,x'])assert.equal(ctx.__mgSound19(c),false)
assert.equal(make(false).__mgSound19('game:100,foo'),false)
assert.equal(logs.at(-1).available,false)
for(const tag of ['class="pics"','class="prev"','class="next"','插图包','正在读取 · '])assert(!entry.includes(tag),tag)
console.log('CN audio commands, chapter paths, tap, volume, missing handler and story UI passed')
