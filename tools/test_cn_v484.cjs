// node tools/test_cn_v484.cjs /path/to/extracted/www/magica
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const path=require('node:path').resolve(process.argv[2])
const source=require('node:child_process').execFileSync('python3',['-c',
 'from cn_web_v22 import native_engine482;import sys;print(native_engine482(open(sys.argv[1],encoding="utf8").read()))',
 path+'/engine.js'],{cwd:__dirname,maxBuffer:32000000,encoding:'utf8'})
const end=source.indexOf('async function run(){',source.indexOf('const decode=function readCompactCatalog'))
assert(end>0)
const {r,decode}=eval(source.slice(0,end)+'return {r:require,decode}})()')
const catalog=decode(new Uint8Array(fs.readFileSync(path+'/master.bin')).buffer)
const P=r('./profiles'),S=r('./session'),B=r('./battle'),mental=r('./mental-enhancement')
const now=Date.now(),cc={...catalog,soloQuestSupport:true}
const profile=P.createInitial(cc,'progress',now),full=P.createInitial(cc,'full',now)
// Recreate the actual order: boot the engine, then install the client parser.
const j=fs.readFileSync(path+'/js/libs/jquery-3.7.1.min.js','utf8')
const ctx={window:{__MAGIA_OFFLINE_DOCUMENT__:true},XMLHttpRequest:function(){},console:{warn(){}},setInterval(){},clearInterval(){}}
vm.runInNewContext(j.slice(j.indexOf('(function(){\n    var cn ='),j.indexOf('/* cn-title-fit-'))+';this.parse=JSON.parse',ctx)
global.window=ctx.window
const raw=JSON.parse,clone=o=>raw(JSON.stringify(o))
JSON.parse=ctx.parse
function translate(o){return clone(JSON.parse(JSON.stringify(o)))}
let n=0
for(const ch of full.state.userCharaList.filter(ch=>ch.emotionSkillList?.length)){
 const localized=translate(ch)
 const res=mental.battleState(full.state,cc,localized)
 assert.deepEqual(res.emotionSkillList,ch.emotionSkillList)
 localized.emotionSkillList[0].id++
 assert.throws(()=>mental.battleState(full.state,cc,localized),/spirit_skill_definition_mismatch/)
 n++
}
assert(n>0)
console.log(n,'skill sets validated, altered IDs rejected')
function run(base,id,legacy){
 const data=new Map(),open=()=>P.createStore({get:k=>data.get(k)??null,set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
 const store=open(),deck=base.state.userDeckList.find(d=>d.deckType===11)
 const args={questBattleId:id,deckType:11}
 for(const k in deck)if(/^(userCardId|questPositionId)\d+$/.test(k))args[k]=deck[k]
 const stamp='2026/12/30 10:00:00',key={userQuestBattleResultId:'test'}
 const a=B.start({profile:base},cc,args,stamp,'test',now,()=>0.3,stamp)
 const b=B.get({profile:a.profile},cc,key,now)
 const pending=b.profile.battleSession
 assert.deepEqual(pending.quest,cc.tables.questBattle[id])
 if(legacy)b.profile.battleSession=translate(pending)
 store.save('progress',b.profile,0);store.select('progress')
 const reopened=open(),load=()=>reopened.load('progress').profile
 const session=S.create({store:reopened,catalogs:{progress:cc},now:()=>now})
 function post(route,params){
   const res=session.dispatch('POST','/magica/api/'+route,JSON.stringify(params))
   assert.equal(res.status,200,[id,route,res.body.errorCode].join(' '))
   return res.body
 }
 if(id===2052011&&base===profile){
   for(const itemId of ['CURE_AP_50','CURE_AP']){
     const before=load(),val=(p,k)=>p.state.userStatusList.find(r=>r.statusId===k).point
     const count=p=>p.state.userItemList.find(i=>i.itemId===itemId).quantity
     post('userItem/use',{itemId,num:1})
     const after=load()
     assert.equal(count(after),count(before)-1)
     assert.equal(val(after,'ACP'),val(before,'ACP')+(itemId==='CURE_AP'?val(before,'MAX_ACP'):50))
     assert.deepEqual(after.battleSession,before.battleSession)
   }
 }
 const before=load().state.userStatusList
 post('quest/native/recovery/restart',{...key,recoveryEpoch:0})
 const body=post('quest/native/get',key)
 assert.equal(body.webData.userQuestBattleResultList[0].questBattleId,id)
 assert.deepEqual(load().state.userStatusList,before)
 assert.equal(load().battleSession.id,'test')
 console.log(base.kind,id,legacy?'legacy':'fresh','passed')
}
for(const id of [2052011,3100111,4000711])run(profile,id,true)
for(const id of [7100611,7100621,7100631,2052011])run(full,id,false)
JSON.parse=raw

const view=require('node:child_process').execFileSync('python3',['-c',
 'from cn_web_v22 import costume_view484;import sys;print(costume_view484(open(sys.argv[1],encoding="utf8").read()))',
 path+'/js/quest/CharaQuest.js'],{cwd:__dirname,encoding:'utf8'})
const sections=[710061,710062,710063]
const models=full.state.userLive2dList.filter(x=>x.charaId===1006).map(x=>{
 const data={...x,live2dId:Number(x.live2dId)}
 return {get:k=>data[k],toJSON:()=>data}
})
const page={userCharaList:[{charaId:1006}],
 userSectionList:[{},...sections.map(sectionId=>({sectionId,section:clone(cc.tables.section[sectionId]),canPlay:true}))],
 userQuestBattleList:[{},...sections.map(id=>({questBattle:clone(cc.tables.questBattle[id*10+1])}))]}
const runView=view.slice(view.indexOf('e=z.getPageJson();'),view.indexOf('u=a.doc.createDocumentFragment();',view.indexOf('e=z.getPageJson();')))+
 view.slice(view.indexOf('function M(){var b=e.userCharaList'),view.indexOf('var B,e,D,E,u,m,F,p,w,q,r,g,N='))+';M()'
const env={r:0,z:{getPageJson:()=>page},f:{each:(list,cb)=>list.forEach(cb)},
 a:{storage:{userLive2dList:{findWhere:()=>null,find:fn=>models.find(fn)}}}}
const selected=vm.runInNewContext(runView,env)
assert.deepEqual(Array.from(selected[0].costumeSection,row=>row.questBattleList[0].questBattle.questBattleId),sections.map(x=>x*10+1))
assert.equal(page.userSectionList.length,4)
console.log('Mifuyu costume view handles numeric outfit IDs and unresolved masters')
