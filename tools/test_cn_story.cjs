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
