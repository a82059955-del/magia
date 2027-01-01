// Run against staged www/magica, including the WK bootstrap used by the app.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(process.argv[2]+'/'+p,'utf8')
const js=read('entry.js')
assert.doesNotMatch(js,/showStory\(|mgReading|magiaStory|mgPersonal97|mgSpeech30|sectionVoice28|restoreVoice24/)
assert(!read('index.html').includes('intro.js'))
assert(!read('js/collection/CharaCollection.js').includes('mg97.character('))
assert(js.includes("key:'31',op:'story',id"))
const sent=[],loc={origin:'http://127.0.0.1:8982',pathname:'/magica/index.html',hash:'#/StoryCollection'}
const ctx={location:loc,document:{addEventListener(){},getElementById:()=>null},
 navigator:{},addEventListener(){},MutationObserver:class{observe(){}},setTimeout(){},
 webkit:{messageHandlers:{gameCommand:{postMessage:s=>sent.push(s)}}}}
ctx.window=ctx
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(__dirname+'/../original/cn-offline/MagiaWebBoot.js','utf8'),ctx)
const start=js.indexOf('function gameCommand(c){')
const end=js.indexOf('\n}',start)
assert(start>0&&end>start)
const character=js.indexOf('const mgCharacter38=')
assert(character>=0&&character<js.indexOf('const mgDisplay20='))
vm.runInContext(js.slice(character,end+2),ctx)
const cmds=['game:261,{"storyId":"103401-1_iTr7I","canSave":true}',
 'game:262,{"storyId":"101101-1"}','game:263,{"storyId":"101101-2","branchId":2}',
 'game:264','game:27,saveDataCallback']
for(const c of cmds)assert.equal(ctx.gameCommand(c),true)
for(const c of ['game:261,{}','game:262,{"storyId":"../bad"}','game:263,[]','game:264,x','game:27,bad'])
 assert.equal(ctx.__mgDisplay20(c),false)
assert.deepEqual(sent,cmds)
console.log('Native story relay, resume, save query and legacy UI checks passed')

// The outer quest page emits a second Underscore template for each row.
// Use both passes so a hidden request for item/main/.png cannot regress.
const _=require(require('node:path').resolve(process.argv[2],'js/libs/underscore-min.js'))
const select=_.template(read('template/quest/QuestBattleSelect.html'))({model:{}})
const render=_.template(select.split('id="QuestListParts">')[1].split('</script>')[0])
function questRow(type,cleared,itemCode,rewardType){
 const questBattle={questBattleType:type,sectionIndex:1},model={cleared,questBattle,
  chestColor:'bronze_close',missionRewardCode:{itemCode,rewardType}}
 for(let i=1;i<=3;i++){
  questBattle['missionMaster'+i]={description:''}
  if(cleared&&type!=='NONE')model['missionStatus'+i]='CLEARED'
 }
 return render({model,userName:''})
}
for(const clear of [false,true]){
 const row=questRow('NONE',clear,'','')
 assert(!row.includes('class="treasure"')&&!row.includes('item/main/.png'))
 assert(row.includes('class="touchObj"')&&row.includes(clear?'questState comp':'questState new'))
}
assert(questRow('NORMAL',false,'','').includes('/common/treasure/bronze_close.png'))
assert(questRow('NORMAL',true,'PRESENTED_MONEY','ITEM').includes('/item/main/presented_money.png'))
assert(questRow('NORMAL',true,'ITEM_GIFT_1','GIFT').includes('/gift/item_gift_1.png'))
assert(questRow('NORMAL',true,'1001','LIVE2D').includes('/item/main/live2d.png'))
console.log('Story-only quest icons, tap area and normal mission rewards passed')
