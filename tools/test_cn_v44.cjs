const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=file=>fs.readFileSync(__dirname+'/../original/cn-offline/'+file,'utf8')
const web=read('MagiaWebBoot.js'),char=read('MagiaCharacter38.js')
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)}
const unit={pos:9,cardId:403104,hp:5000,rateGainMpAtk:1.1,rateGainMpDef:0.8}
const ctx={window:{},URL,epoch37:2,roster38:{epoch:2,id:'A',players:[unit]}}
vm.runInNewContext(cut(web,'function resultBody38','// Keep an identical')+cut(web,'const suspect32','async function prepareBattle32')+cut(char,'function rich44','function show(key')+char.slice(char.indexOf('async function mgLoad44')),ctx)
const send=p=>JSON.parse(ctx.resultBody38(JSON.stringify({param:JSON.stringify(p)}),{userQuestBattleResultId:'A'}))
const report={result:'SUCCESSFUL',waveList:[],playerList:[{...unit,hpRemain:30,rateGainMpAtk:1.10000002,rateGainMpDef:0}]}
for(const id of [undefined,'A']){
 const out=send({...report,userQuestBattleResultId:id})
 assert.deepEqual(out.playerList,[{...unit,hpRemain:30}])
 assert.equal(out.userQuestBattleResultId,'A')
}
assert.throws(()=>send({...report,userQuestBattleResultId:'B'}))
assert.throws(()=>send({...report,playerList:[{...unit,pos:1}]}))
assert.equal(send({...report,result:'FAILED'}).result,'FAILED')
const buffs=[310201103,310221403].map((artId,i)=>({artId,code:'BUFF',target:'SELF',sub:i?'ATTACK_WATER':'ATTACK',effect:100,turn:1,growPoint:25}))
const skill={memoriaId:1502113,type:'SKILL',artList:buffs.map(a=>a.artId)}
const data={playerList:[{...unit,align:'WATER',memoriaList:[1502113]}],artList:buffs,memoriaList:[skill]}
const result=ctx.questEffects32(data,1011011)
// Since V66 the native accumulator applies elemental growth separately
// from the normal attack cap. Merging these IDs would lose that distinction.
assert.deepEqual(Array.from(result.artList,a=>a.artId),[310201103,310221403])
assert.deepEqual(Array.from(result.memoriaList[0].artList),[310201103,310221403])
assert(result.artList.every(a=>a.effect===100&&a.sub==='ATTACK'&&a.growPoint===25))
assert.equal(result.artList.reduce((sum,a)=>sum+a.effect,0),200)
assert.equal(data.artList[1].sub,'ATTACK_WATER')
const fire=ctx.questEffects32({...data,playerList:[{...data.playerList[0],align:'FIRE'}]},1011011)
assert.deepEqual(Array.from(fire.memoriaList[0].artList),[310201103])
assert.deepEqual(Array.from(fire.artList,a=>a.artId),[310201103])
assert.equal(data.artList[0].effect,100)
const styled=ctx.rich44('甲[textRed:乙丙]丁',['甲乙','丙丁'])
assert.equal(styled[0][1].color,styled[1][0].color)
assert(styled[1][0].color)
assert.equal(styled[1][1].color,'')
let indices=[0,0],freed=0
ctx.window.Live2DCubismCore={Moc:{fromArrayBuffer:()=>({_release(){freed++}})},Model:{fromMoc:()=>({drawables:{textureIndices:indices},release(){freed++}})}}
ctx.fetch=async()=>({ok:true,json:async()=>({FileReferences:{Moc:'model.moc3',Textures:['0','1']}}),arrayBuffer:async()=>new ArrayBuffer(8)})
ctx.PIXI={live2d:{Live2DModel:{from(x){if(typeof x==='string')throw Error('404');return x}},Cubism4ModelSettings:class{constructor(x){Object.assign(this,x)}}}}
;(async()=>{
 const src='https://localhost/220100/model.model3.json'
 assert.equal((await ctx.mgLoad44(src)).FileReferences.Textures.length,1)
 indices=[0,1]
 await assert.rejects(ctx.mgLoad44(src))
 assert.equal(freed,4)
 console.log('V44 receipt binding, rates, elemental targeting, caption runs and texture checks passed')
})().catch(e=>{console.error(e);process.exitCode=1})
