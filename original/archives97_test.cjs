// Against the actual master.bin, Android offline engine and iOS save queue.
const fs=require('fs'),assert=require('assert/strict'),dir=process.argv[2]
const read=n=>fs.readFileSync(dir+'/'+n)
const engine=read('engine.js').toString().split('async function run(){')[0]
const api=Function('return '+engine+'return {setupGame,decode,P:require("./profiles"),S:require("./session")}})()')()
const data={},events=[]
let fail=false
global.window={webkit:{messageHandlers:{magiaSaves:{async postMessage({op,slot,value}){
 if(op==='read')return data[slot]||''
 if(fail&&slot==='auto'){fail=false;throw Error('disk full')}
 data[slot]=value;return true
}}}},mg97:{response(){},failed(){events.push(false)},saved(){events.push(true)}}}
global.document={getElementById(){},createElement(){return {style:{},remove(){}}}}
async function test(){
 const b=read('master.bin'),cat=api.decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
 const start=()=>api.setupGame(api.P,api.S,cat)
 let session=await start()
 const get=name=>session.dispatch('GET','/magica/api/page/'+name,{value:[]})
 for(const n of ['MyPage','PresentList','MissionTop','ConfigTop','CollectionTop','CharaCollection','PieceCollection','EnemyCollection','DoppelCollection','StoryCollection']){
   const r=get(n)
   assert.equal(r.status,200,n)
   if(n==='StoryCollection'){
     const lookup=JSON.parse(read('stage/cg97.json'))
     const files=r.body.sectionStillList.flatMap(x=>(x.viewParameters||'').split(';').filter(x=>x.startsWith('IMAGE_PATH=')).flatMap(x=>x.slice(11).split(','))).filter(Boolean)
     assert.ok(files.length&&files.every(x=>lookup[x]!=null))
     console.log('Still references',files.length,'unique',new Set(files).size)
   }
   if(n==='PieceCollection'){
     const rows=r.body.userPieceCollectionList
     console.log('Unlocked',rows.length,'packaged',rows.filter(x=>fs.existsSync(dir+'/resource/image_web/memoria/memoria_'+x.pieceId+'_s.png')).length)
   }
   console.log(n,r.status,r.status===200?Object.keys(r.body).filter(k=>/^(pieceList|charaList|enemyList|doppelList|sectionStillList|presentList)$/.test(k)).map(k=>[k,r.body[k].length]):JSON.stringify(r.body).slice(0,120))
 }
 await window.iosGame.flush()
 if(window.iosGame.saveReading){
   assert.equal(window.iosGame.reading(),null)
   const point={id:'101103-10',g:'group_2',i:0,path:[],answers:[]}
   fail=true
   await assert.rejects(window.iosGame.saveReading(point),/disk full/)
   assert.equal(window.iosGame.reading(),null)
   await window.iosGame.saveReading(point)
   assert.deepEqual(JSON.parse(data.auto).reading,point)
 }
 const post=(op,params)=>session.dispatch('POST','/magica/api/'+op,JSON.stringify(params))
 for(const [path,params] of [['user/changeName',{name:'离线测试🎀'}],['gameUser/editComment',{comment:'签名'.repeat(25)}],['gameUser/setBackground',{itemId:null}],['gameUser/setDisplayTitle',{titleId:null}]]){
   const result=post(path,params)
   assert.equal(result.status,200,path+' '+JSON.stringify(result.body).slice(0,150))
 }
 await window.iosGame.flush()
 session=await start()
 assert.equal(window.iosGame.state().user.loginName,'离线测试🎀')
 assert.equal(window.iosGame.state().gameUser.comment,'签名'.repeat(25))
 console.log('PASS profile reload, background and title reset')
 await window.iosGame.backup()
 if(window.iosGame.saveReading)await window.iosGame.saveReading(null)
 const state=window.iosGame.state()
 const row=state.userCharaList.find(r=>r.userCardId&&r.userCardId!==state.gameUser.leaderId)
 const before=data.auto
 fail=true
 const result=session.dispatch('POST','/magica/api/gameUser/changeLeader',JSON.stringify({userCardId:row.userCardId}))
 assert.equal(result.status,200)
 await assert.rejects(window.iosGame.flush(),/disk full/)
 assert.equal(data.auto,before);assert.equal(events.at(-1),false)
 await window.iosGame.flush();assert.equal(events.at(-1),true)
 await start();assert.equal(window.iosGame.state().gameUser.leaderId,row.userCardId)
 global.location={replace(url){assert.ok(url.includes('restored'))}}
 await window.iosGame.restore();assert.equal(data.auto,data.backup)
 await start();assert.notEqual(window.iosGame.state().gameUser.leaderId,row.userCardId)
 if(window.iosGame.saveReading)assert.equal(window.iosGame.reading().id,'101103-10')
 console.log('PASS failed write, retry, cold reload, restore')
}
test().catch(e=>{console.error(e);process.exitCode=1})
