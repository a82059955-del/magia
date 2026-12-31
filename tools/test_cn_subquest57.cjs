// node tools/test_cn_subquest57.cjs <staged www/magica>
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict')
const read=view=>fs.readFileSync(process.argv[2]+'/js/view/quest/'+view+'QuestView.js','utf8')
const noop=()=>{}
function exercise(data, selected, mode) {
  const order=[], shown=[], backgrounds=[], scans={sections:0,battles:0}
  let view, ready=0, live=0
  const element={appendChild:noop,querySelector:()=>({innerText:'2001'}),style:{},getElementsByClassName:()=>[element]}
  const common={
    mainQuestMode:mode,getNativeObj:noop,
    doc:{createDocumentFragment:()=>element,getElementById:()=>element,querySelector:()=>element,
      querySelectorAll:q=>order.some(m=>m.chapter.partNo===(q.includes('Season2')?2:1))?[element]:[]},
    content:{append:noop},addClassId:noop,removeClassId:noop,setGlobalView:noop,firstNaviCheck:noop,
    addClass:noop,removeClass:noop,isScrolled:()=>false,ready:{hide(){ready++}}
  }
  function Chapter({model}){order.push(model);this.el={};this.render=()=>this}
  function Scroll(){live++;this.refresh=this.on=noop;this.destroy=()=>live--}
  const helpers={template:()=>noop,filter:(rows,fn)=>rows.filter(fn),each(rows,fn){
    if(rows===data.userSectionList)scans.sections++
    if(rows===data.userQuestBattleList)scans.battles++
    if(Array.isArray(rows))rows.forEach(fn)
    else if(rows)Object.keys(rows).forEach(k=>fn(rows[k],k))
  }}
  const command={showSubQuestBg:()=>shown.push(1),showSubQuestBgPart2:()=>shown.push(2),
    hideSubQuestBg:noop,getBaseData:noop,changeBg:file=>backgrounds.push(file)}
  vm.runInNewContext(read(mode?'Main':'Sub'),{
    localStorage:{getItem:()=>JSON.stringify({selectPart:selected}),setItem(k,v){selected=JSON.parse(v).selectPart}},
    $:()=>({text:noop}), define(_,factory){
      const backbone={View:{extend:v=>v.id==='chapterTitleWrap'?class {render(){return this}}:v}}
      const args=[helpers,backbone,common,{getPageJson:()=>data}]
      const quest={canPlayQuestNum:noop,eventTabSwitch:noop}
      const scene={getIsScene0Info:({section})=>({isScene0:section.scene0})}
      const historia={getIsPuellaHistoriaInfo:({sectionInfo})=>({isPuellaHistoria:sectionInfo.historia})}
      view=mode?factory(...args,command,quest,'',Chapter,'',{},historia,scene,Scroll)
               :factory(...args,'',Chapter,'',command,quest,{},scene,Scroll)
    }
  })
  Object.assign(view,{listenTo:noop,$el:{html:noop},trigger:noop,off:noop,remove:noop})
  view.initialize()
  assert.equal(ready,1)
  assert.equal(view.partNo,selected)
  assert.equal(scans.sections,1)
  assert.equal(scans.battles,order.length?1:0)
  const chapters=order.map(m=>m.chapterId)
  if(mode){
    view.modeToggle({preventDefault:noop})
    assert.equal(live,1)
  }else if(chapters.includes(52)&&chapters.includes(71)) {
    view.partToggle({preventDefault:noop})
    assert.equal(live,1)
  }
  view.removeView()
  assert.equal(live,0)
  return {chapters,shown,backgrounds}
}
const chapter=(chapterId,partNo,chapterNo)=>({chapterId,chapter:{partNo,chapterNo}})
const section=(genericId,sectionId)=>({sectionId,section:{genericId,sectionId,questType:'SUB'}})
const battle=(sectionId,sectionIndex)=>({questBattle:{sectionId,sectionIndex}})
const data={userChapterList:[chapter(52,1,2),chapter(53,1,3)],
  userSectionList:[section(52,205201),section(53,205301),{...section(52,9),scene0:true},section('52',0)],
  userQuestBattleList:[battle(205201,2),battle(205201,1),battle('205201',3)]}
assert.deepEqual(exercise(data,2),{chapters:[53,52],shown:[1],backgrounds:['web_0021.jpg']})
assert.equal(data.userChapterList[0].sectionList.length,1)
assert.deepEqual(Array.from(data.userSectionList[0].section.questBattleList),[data.userQuestBattleList[1],data.userQuestBattleList[0]])
data.userChapterList.push(chapter(71,2,1))
data.userSectionList.push(section(71,207101))
assert.deepEqual(exercise(data,2),{chapters:[53,52,71],shown:[2,1],backgrounds:['web_0021.jpg']})
assert.deepEqual(exercise({userChapterList:[],userSectionList:[],userQuestBattleList:[]},1).shown,[])
const main={userChapterList:[chapter(11,1,1),chapter(12,1,2)],
  userSectionList:[1,2,3].map(id=>({sectionId:id,cleared:true,historia:id===3,
    section:{genericId:id===1?11:12,sectionId:id,questType:'MAIN'}})),
  userQuestBattleList:['NORMAL','HARD','NORMAL'].map((questBattleType,i)=>({questBattle:{sectionId:i+1,questBattleType}}))}
assert.deepEqual(exercise(main,1,'NORMAL').chapters,[11])
assert.deepEqual(exercise(main,1,'HARD').chapters,[12])
console.log('V57 MAIN/SUB selection, modes, chapter order, battle joins and scroll disposal OK')
