const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const dir=process.argv[2],entry=fs.readFileSync(dir+'/entry.js','utf8')
const clips=[],notes=[],casts=[],replies=[],fields={}
const wait=n=>new Promise(resolve=>setTimeout(resolve,n))
let refresh=0,destroyed=0,fail=false,move=''
const newView=()=>({classList:{contains(){return false}},style:{},dataset:{},isConnected:true,
  addEventListener(k,f){this[k]=f},removeAttribute(){},remove(){this.isConnected=false},
  querySelector(){return newView()},prepend(v){this.child=v}})
const c={console,setTimeout,clearTimeout,location:{hash:'#/CharaCollection',href:'gallery',replace(v){move=v}},
 document:{cookie:'',getElementById:id=>fields[id]??=newView(),createElement:newView},
 nativeCallback:x=>replies.push(x),iosGame:{notice:s=>notes.push(s),async flush(){if(fail)throw Error('disk')}},
 makeAdvStage:()=>({draw([roles]){casts.push(JSON.stringify(roles))},destroy(){destroyed++}}),
 mgLines:{vo_test:['a@b','mtn_ex_003.exp3.json',8]},
 webkit:{messageHandlers:{magiaMovies:{async postMessage(name){clips.push(name);return name==='movie_1001'?'ended':'missing'}}}}}
c.window=c;vm.createContext(c)
const i=entry.indexOf('window.mg99={')
vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',i),entry.indexOf('})()',i)+4),c)
const api=c.mg99
async function test(){
 assert.equal(api.prefs().voice,1)
 const set=id=>api.setting({parentElement:{id}},{configAllReGet(){refresh++}})
 set('voiceDataOffWrap');assert.equal(api.prefs().voice,0)
 set('voiceDataWrap');assert.equal(api.prefs().voice,1)
 assert.equal(refresh,2)
 fields.changeName=newView();fields.changeName.value='一二三四五六七🎀八'
 assert.ok(api.input('changeName',8,'textCount'));assert.equal(fields.changeName.value,'一二三四五六七🎀')
 fields.commentInput=newView();fields.commentInput.value='测'.repeat(49)+'🎀'
 assert.ok(api.input('commentInput',50,'textCount'));assert.equal(fields.commentInput.value.length,49)
 fields.commentInput.value='a'.repeat(54);fields.commentInput.input({isComposing:true})
 assert.equal(fields.commentInput.value.length,54);fields.commentInput.compositionend();assert.equal(fields.commentInput.value.length,50)
 assert.equal(api.input('commentInput',10),false)
 fail=true;await api.packs();assert.equal(move,'')
 fail=false;await api.packs();assert.equal(move,'/magica/collection.html#packs')
 assert.ok(api.command('game:311,{"id":"100100","subId":"100200"}'))
 assert.equal(JSON.parse(casts.at(-1)).length,2)
 assert.equal(api.command('game:481,{"id":"100100","voice":"vo_test"}'),false)
 assert.deepEqual(JSON.parse(casts.at(-1))[0],[0,'100100',3,8])
 api.command('game:312');assert.equal(destroyed,1)
 c.location.hash='#/MyPage';assert.equal(api.command('game:311,{"id":"100100"}'),false)
 set('movieDataLowWrap')
 assert.ok(api.command('game:361,movie_1001.usm'));await wait(45)
 assert.deepEqual(clips,['movie_1001_low','movie_1001']);assert.equal(replies.length,1)
 set('movieDataWrap');api.command('game:351,resource/movie/other/op_movie3.usm');await wait(315)
 assert.ok(notes.at(-1).includes('Movies/op_movie3.mp4'));assert.equal(replies.length,2)
 set('movieDataOffWrap');api.command('game:353,skip.usm');await wait(55)
 assert.equal(replies.length,3);assert.equal(clips.length,3)
 api.command('game:361,stale.usm');c.location.href='home';await wait(55);assert.equal(replies.length,3)
 console.log('PASS input, settings, save gate, duo, pose, cleanup, movie callbacks, missing and stale')
}
test().catch(e=>{console.error(e);process.exitCode=1})
