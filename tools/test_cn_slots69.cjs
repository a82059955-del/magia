// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_slots69.cjs <staged www/magica>
'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const web=process.argv[2]
const engine=fs.readFileSync(web+'/engine.js','utf8'),prefix=engine.split('async function run(){')[0]
assert(!engine.includes("if(location.search==='?profiles')return manageProfiles"))
assert(prefix.includes(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaSlots.js','utf8')))
assert(prefix.includes('localQuestSupportPeers:local69.peers'))
globalThis.window=globalThis
globalThis.document={cookie:'mgSupport_progress=solo',getElementById(){},createElement(){return {style:{},remove(){}}}}
globalThis.mg97={response(){},saved(){},failed(){}}
globalThis.__MAGIACN_REQUIRE_TIMEOUT_WATCH__=true
const {P,S,G,decode,slots33,launchSlots33,setupGame}=Function('return '+prefix+`
  return {P:require('./profiles'),S:require('./session'),G:require('./ordinary-gacha'),
    decode,slots33,launchSlots33,setupGame}
})()`)()
const cat=decode(new Uint8Array(fs.readFileSync(web+'/master.bin')).buffer)
const db=new Map()
let rev='',cancel=false,pack=null,fail=false
async function send(op,b={}){
  if(op==='rev')return rev
  if(op==='get')return db.get(b.slot)||''
  if(op==='legacy')return {}
  if(op==='commit'){
    if(fail||rev!==b.rev)throw Error('conflict')
    for(const [k,v] of Object.entries(b.values))if(v==='')db.delete(k);else db.set(k,v)
    return rev=String(+rev+1)
  }
  if(op==='export'){
    pack=b
    if(cancel==='unreadable')throw Error('无法校验导出的备份')
    return !cancel
  }
  if(op==='import')return pack
  throw Error(op)
}
const boot=()=>slots33(P,cat,send,async()=>({}))
const read=h=>h.bind()('read','auto')
async function reject(fn){
  const before=new Map(db),v=rev
  await assert.rejects(fn)
  assert.deepEqual(db,before)
  assert.equal(v,rev)
}
async function stamp(h,edit){
  const snapshot=JSON.parse(await read(h)),m=new Map(snapshot.records)
  const store=P.createStore({get:k=>m.get(k)??null,list:()=>JSON.stringify([...m.keys()]),
    set(k,v){m.set(k,v);return true}})
  const {profile,revision}=store.load('progress')
  edit(profile)
  store.save('progress',profile,revision)
  return h.bind()('write','auto',JSON.stringify({...snapshot,records:[...m]}))
}
async function launch(...steps){
  const search=steps[0]==='?profiles'?steps.shift():''
  globalThis.location={hash:'#/MyPage',search,replace:s=>{location.replaced=s}}
  globalThis.history={replaceState(_,title,url){location.replace(url)}}
  globalThis.sessionStorage={getItem:()=>search?'1':'',setItem(){}}
  globalThis.webkit={messageHandlers:{magiaPacks:{postMessage(b){
    if(b.op!=='menu')return send(b.op,b)
    const [title,label,text='']=steps.shift()
    assert.equal(b.title,title)
    assert.doesNotMatch(b.message,/操作未完成/)
    const index=b.choices.indexOf(label)
    assert(index>=0,label)
    return {index,text}
  }}}}
  await launchSlots33(P,cat)
  assert.equal(steps.length,0)
  if(search)assert.equal(location.replaced,'/magica/index.html#/MyPage')
}
async function play(){
  let h=await boot()
  const base=h.list().active,initial=await read(h)
  assert.equal((await h.support()).mode,'solo')
  await reject(h.manage('delete69',{confirm:base}))
  await h.manage('backup')
  await h.manage('new',{template:'progress',name:'第二档'})
  const id=h.list().active,auto='auto_'+id
  assert.equal((await h.support()).mode,'normal')
  assert.deepEqual((await h.support()).peers().map(p=>p.slotId),[base])
  await h.manage('support69',{id,peer:base})
  assert.deepEqual((await h.support()).peers(),[])
  await h.manage('support69',{id,peer:base,mode:'own'})
  await reject(h.manage('support69',{id,peer:id}))
  await reject(h.manage('support69',{id,mode:'unknown'}))
  await launch('?profiles',['本地游玩','进入游戏'])
  const live=db.get(auto)
  db.delete(auto)
  await reject(setupGame(P,S,cat))
  db.set(auto,live)
  const session=await setupGame(P,S,cat)
  const result=session.dispatch('POST','/magica/api/page/SupportSelect','{}')
  assert.equal(result.status,200,result.body.error)
  const helpers=result.body.supportUserList
  for(const suffix of ['self','peer:'+base]){
    const row=helpers.find(r=>r.userId==='save-support:'+suffix)
    assert(row?.userCardList.length,suffix+' missing')
    assert(row.userCardList.every(x=>x.userId===row.userId))
  }
  assert.equal(db.get('auto_'+base),initial)
  await iosGame.setSupport('solo')
  assert(location.replaced.includes('mode='))
  h=await boot()
  assert.equal((await h.support()).mode,'solo')
  assert.equal((await h.support()).peers().length,1)
  console.log('V69 self and peer support through the real session, per-slot mode switch passed')
  const manage=['本地游玩','管理存档']
  await launch(manage,['管理存档','存档编辑器'],['存档编辑器','快速修改'],['存档编辑器','玩家名称'],['玩家名称','保存','新昵称'],['本地游玩','进入游戏'])
  h=await boot()
  assert.equal((await h.profile()).state.user.loginName,'新昵称')
  const edit=arg=>h.manage('edit69',arg)
  for(const entry of [{kind:'name',value:'123456789'},{kind:'riche',value:-1},
    {kind:'item',id:'MONEY',value:5},{kind:'gift',id:99999999,value:5},
    {kind:'spirit',id:3001,field:'attack',value:2147483648},{kind:'bogus',value:1}])await reject(edit(entry))
  const original=(await h.profile()).state
  const member=original.userCardList.find(r=>r.enabled&&original.userCharaList.some(ch=>ch.userCardId===r.id))
  const change={kind:'card',id:member.id}
  await reject(edit({...change,field:'magiaLevel',value:6}))
  await reject(edit({...change,field:'level',value:101}))
  await edit({...change,field:'attack',value:member.attack+2})
  assert.equal((await h.profile()).state.userTotalForces.totalForces,original.userTotalForces.totalForces+2)
  await edit({...change,field:'level',value:5})
  const trained=(await h.profile()).state.userCardList.find(x=>x.id===member.id)
  assert.equal(trained.level,5)
  assert.equal(trained.experience,0)
  await edit({kind:'piece',id:original.userPieceList[0].id,field:'level',value:3})
  assert.equal((await h.profile()).state.userPieceList[0].level,3)
  await edit({kind:'status',id:'ACP',value:30})
  assert.equal((await h.profile()).state.userStatusList.find(r=>r.statusId==='ACP').point,30)
  for(const entry of [{kind:'comment',value:'新介绍'},{kind:'riche',value:777},{kind:'item',id:'CURE_AP',value:99},
    {kind:'gift',id:111,value:555},{kind:'spirit',id:3001,field:'attack',value:23}])assert(await edit(entry))
  const s=(await h.profile()).state
  assert.equal(s.gameUser.comment,'新介绍')
  assert.equal(s.gameUser.riche,777)
  assert.equal(s.userItemList.find(r=>r.itemId==='CURE_AP').quantity,99)
  assert.equal(s.userGiftList.find(r=>r.giftId===111).quantity,555)
  assert.deepEqual(s.userCharaList.find(r=>r.charaId===3001).offlineSpiritStats,{attack:23})
  const piece={kind:'piece',id:s.userPieceList[0].id,field:'hp'}
  await edit({...piece,value:500})
  assert.deepEqual((await h.profile()).state.userPieceList[0].offlinePieceStats,{hp:500})
  await edit({...piece,value:null})
  assert.deepEqual((await h.profile()).state,s)
  await h.manage('restoreEdit69')
  assert.deepEqual((await h.profile()).state.userPieceList[0].offlinePieceStats,{hp:500})
  await h.manage('restoreEdit69')
  await stamp(h,p=>{
    p.ordinaryGacha={receipts:[1,2,3].map(n=>({id:'roll'+n,requestId:n,scheduleId:100,schedule:{id:100},beanKind:'RARE',
      animation:{gachaResultList:[{type:'PIECE',pieceId:987650+n}]}})),lastRequestId:3}
  })
  const old=await read(h)
  cancel=true
  assert.equal(await h.manage('clear69',{keepRecent:1}),false)
  assert.equal(await read(h),old)
  cancel='unreadable'
  await reject(h.manage('clear69',{keepRecent:1}))
  cancel=false
  await reject(h.manage('clear69',{keepRecent:0}))
  assert(await h.manage('clear69',{keepRecent:1}))
  assert.equal(pack.raw,old)
  assert.equal(pack.verify69,true)
  const out=await h.profile(),ledger=out.ordinaryGacha
  assert.equal(ledger.receipts.length,3)
  assert.equal(G.history(out,cat).length,1)
  assert.equal(ledger.receipts[0].historyDetailsCleared,true)
  assert(ledger.seenPieceIds.includes(987651))
  assert.equal(ledger.receipts[2].animation.gachaResultList[0].pieceId,987653)
  assert.deepEqual(out.state,s)
  await h.manage('export')
  await h.manage('import')
  assert.deepEqual((await h.profile()).ordinaryGacha,ledger)
  await h.manage('delete69',{confirm:h.list().active})
  await h.manage('select',{id})
  await h.manage('restoreEdit69')
  assert.equal(await read(h),old)
  console.log('V69 editor, cleanup, export cancellation, history encoding and rollback passed')
  await h.manage('backup')
  await h.manage('reset')
  await h.manage('restore')
  await h.manage('select',{id:base})
  assert.deepEqual((await h.support()).peers().map(p=>p.slotId),[id])
  await h.manage('select',{id})
  const before=await read(h)
  await launch(['本地游玩','进入游戏'])
  await setupGame(P,S,cat)
  await iosGame.backup()
  assert.equal(db.get('backup_'+id),before)
  const marker=JSON.stringify({...JSON.parse(before),result48:{id:'pending'}})
  db.set('backup_'+id,marker)
  await reject(iosGame.restore())
  db.set('backup_'+id,initial)
  await iosGame.restore()
  assert(location.replaced.includes('restored='))
  assert.equal(db.get(auto),initial)
  assert.equal(db.get('backup_'+id),before)
  h=await boot()
  await h.manage('restoreBackup')
  assert.equal(db.get(auto),before)
  console.log('V69 old launcher, missing auto, export readback failure and in-game backup exchange passed')
  await h.bind()('write','auto',JSON.stringify({...JSON.parse(before),result48:{id:'pending'}}))
  await reject(h.manage('delete69',{confirm:id}))
  await reject(edit({kind:'riche',value:1}))
  await h.bind()('write','auto',before)
  await stamp(h,p=>p.battleSession={id:'in-progress'})
  await reject(h.manage('support69',{id,mode:'normal'}))
  await reject(h.manage('clear69',{keepRecent:1}))
  await h.bind()('write','auto',before)
  const stale=await boot(),staleWriter=h.bind()
  await reject(h.manage('delete69',{confirm:base}))
  fail=true
  await reject(h.manage('delete69',{confirm:id}))
  fail=false
  await h.manage('delete69',{confirm:id})
  assert.equal(h.list().active,base)
  assert.deepEqual((await h.support()).peers(),[])
  assert.equal(db.get('auto_'+base),initial)
  assert.equal(db.get('backup_'+base),initial)
  for(const prefix of ['auto','backup','reset','edit'])assert(!db.has(prefix+'_'+id))
  await reject(staleWriter('write','auto',before))
  await reject(stale.manage('rename',{name:'stale'}))
  await reject(h.recover69(base,'recover','backup'))
  db.set('auto_'+base,'damaged')
  await launch(['存档读取异常','从手动备份恢复'],['本地游玩','进入游戏'])
  h=await boot()
  assert.notEqual(h.list().active,base)
  assert.equal(db.get('auto_'+base),'damaged')
  assert.equal(await read(h),initial)
  console.log('V69 pending settlement, deletion, stale writer and independent recovery checks passed')
}
play().catch(e=>{console.error(e);process.exitCode=1})
