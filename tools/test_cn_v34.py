"""Run with the original CN GachaTopView2.js. No device or user slots needed."""
from pathlib import Path
import subprocess, sys
from cn_web_v21 import MEDIA, between
from cn_web_v22 import MOVIE
from cn_web_v26 import selectable34

source=selectable34(Path(sys.argv[1]).read_text(encoding='utf8'))
subprocess.run(['node','--check'],input=source,text=True,check=True)
render=source.split('this.selectablePieceIdList=this.selectableCardId=null;',1)[1].split('if("STARTDASH"===a.gachaType)',1)[0]
init=source.split('sdCharaInit:function(){',1)[1].split('if(0<this.dispCharaDataList.length)',1)[0]
media=between(MEDIA,' const sent=window.__mgDisplay20?.(c)===true',' return true\n}',MOVIE).replace('let done=false,timer','let done=false,timer,probe')
subprocess.run(['node'],input=media+'''
const assert=require('node:assert/strict')
const location={href:'test'},calls=[],window={addEventListener(){},__mgDisplay20(c){calls.push(c);return true}}
function setTimeout(){}
mgMedia21('game:353,resource/movie/other/story.usm')
mgMedia21('game:361,movie_1502.usm')
assert.deepEqual(calls,['game:351,resource/movie/other/story.usm','game:361,movie_1502.usm'])
const $=()=>({html(){}}),b={doc:{querySelector(){}},selectableChara:{}}
function render(a){this.selectableCardId=null;'''+render+'''}
function init(){'''+init+'''}
for(const id of [15021,'15021',0,12345,99999]){
 const data={id:98,gachaType:'SELECTABLE_TUTORIAL',selectableCharaList:[
  {id:1502,defaultCardId:15021,name:'test',defaultCard:{attack:10}},
  {id:1234,defaultCardId:12345}]}
 b.selectableChara[98]={gachaId:'98',cardId:id}
 const view={model:{toJSON:()=>data},dispCharaIndex:9}
 render.call(view,data)
 init.call(view)
 assert.equal(view.dispCharaIndex,0)
 if(Number(id)===15021){
   assert.equal(b.selectableChara[98].cardId,15021)
   assert.equal(b.selectableCharaData[98].attack,10)
 }else{
   assert.equal(view.selectableCardId,null)
   assert.equal(b.selectableChara[98],undefined)
   assert.equal(b.selectableCharaData[98],undefined)
 }
}
console.log('CN selectable render, stats and movie commands passed')
''',text=True,check=True)
