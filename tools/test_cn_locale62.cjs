// node tools/test_cn_locale62.cjs <staged www/magica>
// Exercise the real offline catalog, XHR display projection and static rosters.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(process.argv[2]+'/'+p,'utf8')
const src=read('engine.js')
const end=src.indexOf('async function run(){',src.indexOf('const decode=function readCompactCatalog'))
assert(end>0)
const {r,decode}=eval(src.slice(0,end)+'return {r:require,decode}})()')
const c=decode(new Uint8Array(fs.readFileSync(process.argv[2]+'/master.bin')).buffer)
const P=r('./profiles'),S=r('./session'),now=Date.UTC(2026,11,31,17)
const data=new Map(),store=P.createStore({get:k=>data.get(k)??null,
  set(k,v){data.set(k,v);return true},list:()=>JSON.stringify([...data.keys()])})
store.save('progress',P.createInitial(c,'full',now),0)
store.select('progress')
const session=S.create({store,catalogs:{progress:c},now:()=>now})
const jquery=read('js/libs/jquery-3.7.1.min.js')
const ctx=vm.createContext({console,__MAGIACN_REQUIRE_TIMEOUT_WATCH__:true})
ctx.window=ctx
function cut(s,a,b){
  const i=s.indexOf(a),j=s.indexOf(b,i)
  assert(i>=0&&j>i,a)
  return s.slice(i,j)
}
vm.runInContext(cut(jquery,'(function(){\n    var cn = ','/* cn-title-fit-'),ctx)
const show=vm.runInContext('(function(root){'+cut(src,'    function pageObject40(','    function answer(info,method,body)')+'return displayBody485})(window)',ctx)
const jp=/[ぁ-ゖァ-ヶ]/
function testPage(name,keys,check){
  const path='/magica/api/page/'+name+'?value='+keys+'&timeStamp=1733255000000'
  const res=session.dispatch('GET',path)
  assert.equal(res.status,200,name)
  const before=JSON.stringify(res.body)
  const view=show({kind:'api',path},res.body,true)
  check(view,res.body)
  assert(JSON.stringify(res.body)===before,'page projection mutated '+name)
}
const entry=read('entry.js')
const home=JSON.parse(cut(entry,' const rows=[{"id":"1001","name":','\n const mgCostume62=')
  .slice(' const rows='.length))
const costumes=new Map(JSON.parse(read('js/libs/live2dList.json')).map(v=>[String(v.charaId)+v.live2dId,v.description]))
for(const roster of [home,JSON.parse(read('collection/list.json'))]){
  const row=roster.find(o=>o.id==='1007')
  assert.equal(row.cn,'里见灯花')
  assert.equal(row.name,'里見 灯花')
  assert.equal(roster.find(o=>o.id==='1102').title,'起始ver.')
  for(const o of roster){
    if(o.name)assert(o.cn)
    for(const [id,caption] of o.models){
      if(costumes.get(id))assert.equal(caption,costumes.get(id),id)
    }
  }
}
const helpers={}
vm.runInNewContext(read('home/roster.js'),{window:helpers})
assert.equal(helpers.roster[1001].labels[100101],'神滨市立大附属学校的校服')
assert.equal(ctx.mgEnemyName62('委員長の魔女'),'委员长魔女')
assert.equal(ctx.mgEnemyName62('？？？'),'？？？')
assert(read('js/quest/scene0/Model.js').includes('window.mgEnemyName62'))
testPage('MyPage','userCharaList,userCardList,userTitleList',(view,raw)=>{
  const line=(d,id)=>d.userCharaList.find(x=>x.charaId===id).chara.charaMessageList.find(x=>x.messageId===12).message
  assert.equal(line(raw,1043),'いつまで魔法少女を続ければいいの…？')
  assert.equal(line(view,1043),'我还要当魔法少女当到什么时候……？')
  for(const id of [1042,1121,1139,3901,3902,4014]){
    assert.match(line(raw,id),jp)
    assert.equal(line(view,id),line(raw,id))
  }
  for(const row of view.userTitleList)assert.doesNotMatch(row.title.description||'',jp)
})
testPage('MainQuest','',(view,raw)=>{
  assert(view.userQuestBattleList.length>9000)
  let found=false
  for(const [i,r] of view.userQuestBattleList.entries()){
    const shown=r.questBattle,base=raw.userQuestBattleList[i].questBattle
    if(!shown)continue
    assert.equal(shown.parameter,base.parameter)
    // V50 translates Scene 0's visible MESSAGE. The encoded parameter
    // and every other entry, including BOSS_NAME, must be preserved.
    for(const key in base.parameterMap)if(key!=='MESSAGE')
      assert.equal(shown.parameterMap[key],base.parameterMap[key])
    for(let slot=1;slot<=3;slot++){
      assert.equal(shown['mission'+slot],base['mission'+slot])
      assert.doesNotMatch(shown['missionMaster'+slot]?.description||'',jp)
    }
    if(shown.mission3==='MEMBER_CHARA_1109'){
      assert.equal(shown.missionMaster3.description,'包含小玲奈（偶像ver.）通关')
      found=true
    }
  }
  assert(found)
  for(const [i,row] of view.userSectionList.entries()){
    const reward=row.section?.clearReward
    if(!reward)continue
    const orig=raw.userSectionList[i].section.clearReward
    assert.doesNotMatch(reward.displayName||'',jp)
    for(const key of ['presentType','genericId','genericCode','quantity','itemId','cardId'])
      assert.equal(reward[key],orig[key])
    assert.equal(reward.item?.itemCode,orig.item?.itemCode)
  }
})
testPage('StoryCollection','',(view,raw)=>{
  assert.equal(view.eventStoryList.find(r=>r.eventId===1093).eventName,'神Fes 神滨偶像节2020')
  for(const k of ['puellaStoryList','eventStoryList','arenaBattleFreeRankClassList']){
    for(const [i,r] of view[k].entries()){
      const base=raw[k][i]
      assert.doesNotMatch(r.eventName||r.storyTitle||'',jp)
      assert.equal(r.storyId,base.storyId)
      for(const [j,story] of (r.storyList||[]).entries()){
        assert.equal(story.storyIds,base.storyList[j].storyIds)
        assert.equal(story.isOpen,base.storyList[j].isOpen)
        assert.doesNotMatch(story.storyTitle||'',jp)
        assert.doesNotMatch(story.pointTitle||'',jp)
      }
    }
  }
})
testPage('SupportSelect','',(view,raw)=>{
  assert(view.supportUserList.length)
  for(const [i,row] of view.supportUserList.entries()){
    assert.doesNotMatch(row.charaName||'',jp)
    for(const k of ['userName','userId','comment','cardId'])assert.equal(row[k],raw.supportUserList[i][k])
  }
})
testPage('PresentList','',view=>{
  assert.equal(view.presentList.find(r=>r.itemId==='SCENEZERO_PLAY_TICKET').displayName,'回溯灯泡')
})
const synthetic={supportUserList:[{cardId:10035,charaName:'暁美 ほむら',userName:'環 いろは'}],
  eventStoryList:[{eventId:1093,eventName:'別の物語'}],
  questBattle:{questBattleId:1,mission1:'ACTION_50',missionMaster1:{description:'60ターン以内クリア'}}}
const frozen=JSON.stringify(synthetic)
assert.equal(JSON.stringify(ctx.mgCopyDisplay485(synthetic)),frozen)
for(const prefix of ['quest/native/get','arena/native/get','storage','save']){
  const reply={charaMessageList:[{charaNo:1043,messageId:12,message:'いつまで魔法少女を続ければいいの…？'}]}
  assert.equal(show({kind:'api',path:'/magica/api/'+prefix},reply,false),reply)
}
console.log('V62 static gallery/home and full-profile page labels, identities and native isolation passed')
