// SPDX-License-Identifier: GPL-3.0-only
// node tools/test_cn_story_model719.cjs
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm')
const {execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..')
const native=path.join(root,'original/cn-offline')
const home=path.join(root,'qa/Payload/Magia.app/www/magica/home')
const context=vm.createContext({globalThis:undefined,console:undefined,WebAssembly:undefined},
                               {microtaskMode:'afterEvaluate'})
for(const file of [path.join(native,'MagiaStoryModel719.js'),path.join(root,'Vendor/core.js')])
  vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:file})
const core=context.Live2DCubismCore, create=context.mgStoryModel719
assert.equal(core.Version.csmGetVersion(),0x05010000)
for(const key of ['window','document','setTimeout','requestAnimationFrame','WebAssembly'])
  assert.equal(vm.runInContext('typeof '+key,context),'undefined')
const near=(v,target)=>assert(Math.abs(v-target)<0.0001,v+' !== '+target)
const param=(m,name)=>m.parameters.values[m.parameters.ids.indexOf(name)]
const read=(id,file)=>fs.readFileSync(path.join(home,id,file))
const first=read('101405','model.moc3')
assert.throws(()=>create(core,first.subarray(0,12),{FileReferences:{}},()=>null),/header/)
function checkPacket(actor){
  const packet=context.mgStoryMeshes719(actor)
  const original=packet()
  assert(ArrayBuffer.isView(original)&&original.BYTES_PER_ELEMENT===1)
  const saved=Buffer.from(original)
  const model=actor.model,d=model.drawables,c=model.canvasinfo
  function inspect(){
    const bytes=packet()
    assert.strictEqual(bytes,original)
    const raw=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    let p=0,order=-Infinity
    const word=()=>raw.readUInt32LE((p+=4)-4)
    const float=()=>raw.readFloatLE((p+=4)-4)
    const seen=new Set()
    assert.equal(word(),d.count)
    for(const key of ['CanvasWidth','CanvasHeight','CanvasOriginX','CanvasOriginY','PixelsPerUnit'])
      assert.equal(float(),c[key])
    for(let k=0;k<d.count;k++){
      assert.equal(p%4,0)
      const i=word()
      seen.add(i)
      assert(d.renderOrders[i]>=order)
      order=d.renderOrders[i]
      assert.equal(word(),d.textureIndices[i])
      assert.equal(word(),d.constantFlags[i])
      assert.equal(float(),(d.dynamicFlags[i]&1)?d.opacities[i]:0)
      assert.equal(word(),d.maskCounts[i])
      assert.equal(word(),d.vertexCounts[i])
      assert.equal(word(),d.indexCounts[i])
      assert.equal(word(),0)
      for(const id of d.masks[i])assert.equal(word(),id)
      for(let j=0;j<d.vertexPositions[i].length;j+=2){
        assert.equal(float(),d.vertexPositions[i][j])
        assert.equal(float(),d.vertexPositions[i][j+1])
        assert.equal(float(),d.vertexUvs[i][j])
        assert.equal(float(),d.vertexUvs[i][j+1])
      }
      for(const index of d.indices[i]){assert.equal(raw.readUInt16LE(p),index);p+=2}
      if(d.indexCounts[i]&1){assert.equal(raw.readUInt16LE(p),0);p+=2}
    }
    assert.equal(p,bytes.byteLength)
    assert.equal(seen.size,d.count)
  }
  inspect()
  actor.step(0.05,{params:{ParamAngleX:19,ParamAngleY:10}})
  inspect()
  assert(!saved.equals(Buffer.from(original)))
  return packet
}
const actors=[]
for(const id of ['100100','100102','100201','101405','101450','200100']){
  const settings=JSON.parse(read(id,'model.model3.json'))
  const counts=new Map()
  const actor=create(core,read(id,'model.moc3'),settings,file=>{
    counts.set(file,1+(counts.get(file)||0))
    return read(id,file).toString('utf8')
  })
  const m=actor.model,d=m.drawables
  assert(d.count>50&&m.canvasinfo.PixelsPerUnit>0)
  const snapshot=d.vertexPositions.map(v=>v.slice())
  const face=settings.FileReferences.Expressions[0].File.replace('.exp3.json','.exp.json')
  actor.step(0,{motion:100,motionSerial:1,face,eyeClose:1,cheek:1,tear:1,soulGem:1,mouth:0.6,
                params:{ParamAngleY:9999,Missing:1}})
  near(param(m,'ParamEyeLOpen'),0)
  near(param(m,'ParamEyeROpen'),0)
  near(param(m,'ParamMouthOpenY'),0.6)
  for(const key of ['ParamCheek','ParamSoulgem','ParamTear'])
    if(m.parameters.ids.includes(key))near(param(m,key),1)
  near(param(m,'ParamAngleY'),m.parameters.maximumValues[m.parameters.ids.indexOf('ParamAngleY')])
  assert(d.vertexPositions.some((a,i)=>a.some((v,j)=>v!==snapshot[i][j])))
  actor.step(0,{cheek:-1,params:{PARAM_ANGLE_X:-6,PARAM_IGNORED:555}})
  near(param(m,'ParamCheek'),-1)
  near(param(m,'ParamAngleX'),-6)
  for(let i=0;i<130;i++){
    assert.equal(actor.step(1/30,{motion:i<75?200:0,face,eyeClose:0,mouth:i%2}),m)
    near(param(m,'ParamMouthOpenY'),i%2)
    assert(m.parameters.values.every(Number.isFinite))
  }
  assert(d.dynamicFlags.some(x=>(x&1)!==0))
  assert(d.vertexPositions.every(row=>row.every(Number.isFinite)))
  assert.equal(counts.get(settings.FileReferences.Expressions[0].File),1)
  assert(Array.from(counts.values()).every(n=>n===1))
  actors.push([actor,checkPacket(actor)])
}
for(const [actor,packet] of actors){
  assert(actor.step(1/60,{}).drawables.count>0)
  actor.release()
  actor.release()
  assert.equal(actor.step(1/60,{}),null)
  assert.equal(actor.model,null)
  assert.equal(packet(),null)
}
// Resources43 contains the corrected 403200 idle track and settings but
// no MOC. Exercise its authored parameter curve on a fixture with the same ID.
const archive=path.join(native,'Resources43/data-001.zip')
const file=f=>JSON.parse(execFileSync('unzip',['-p',archive,'resource/image_native/live2d_v4/403200/'+f]))
const settings=file('model.model3.json')
const injected=[]
const sample=create(core,first,JSON.stringify(settings),f=>{
  injected.push(f)
  return f==='mtn/motion_000.motion3.json'?file(f):null
})
near(param(sample.model,'ParamAngleX'),-1)
near(param(sample.step(1.6,{}),'ParamAngleX'),1)
near(param(sample.step(1.6,{}),'ParamAngleX'),-1)
assert.equal(injected.filter(k=>k.includes('motion_000')).length,1)
sample.release()

// Pure curve controls use a real model to check the final, clamped values.
const idle={File:'mtn/motion_000.motion3.json'}
const nonloop={File:'mtn/motion_200.motion3.json'}
const face={File:'exp/mtn_ex_040.exp3.json'}
const data={
  [idle.File]:{Meta:{Loop:true,Duration:1},Curves:[
    {Target:'Parameter',Id:'ParamAngleX',Segments:[0,0,0,1,10]},
    {Target:'Parameter',Id:'ParamAngleY',Segments:[0,0,1,0,0,0,0,1,8]},
    {Target:'Parameter',Id:'ParamAngleZ',Segments:[0,2,2,0.5,5,3,1,8]},
    {Target:'Model',Id:'EyeBlink',Segments:[0,0.75]},
    {Target:'Parameter',Id:'ParamTear',Segments:[0,0,1,0]}
  ]},
  [nonloop.File]:{Meta:{Loop:false,Duration:1},Curves:[
    {Target:'Parameter',Id:'ParamAngleX',Segments:[0,-3]}]},
  [face.File]:{Parameters:[
    {Id:'ParamAngleX',Value:3,Blend:'Add'},
    {Id:'ParamAngleY',Value:2,Blend:'Multiply'},
    {Id:'ParamAngleZ',Value:-4,Blend:'Overwrite'}]}
}
const spec={FileReferences:{Motions:{Idle:[idle],Tap:[nonloop]},Expressions:[face]}}
const a=create(core,first,spec,file=>data[file])
let m=a.step(0.125,{motion:0})
near(param(m,'ParamAngleX'),1.25)
near(param(m,'ParamAngleY'),1)
near(param(m,'ParamAngleZ'),2)
near(param(m,'ParamEyeLOpen'),0.75)
a.step(0.5,{motion:0})
near(param(m,'ParamAngleZ'),8)
a.step(0.125,{motion:0,motionSerial:2,face:'mtn_ex_0040.exp.json'})
near(param(m,'ParamAngleX'),4.25)
near(param(m,'ParamAngleY'),2)
near(param(m,'ParamAngleZ'),-4)
a.step(0.125,{motion:200,face:''})
near(param(m,'ParamAngleX'),-3)
a.step(1,{motion:200})
near(param(m,'ParamAngleX'),1.25)
a.release()

// An unlisted expression and motion still exist in the actor directory.
const unlisted='mtn/motion_100.motion3.json'
data[unlisted]={Meta:{Loop:true,Duration:0.5},Curves:[
  {Target:'Parameter',Id:'ParamAngleX',Segments:[0,10,0,0.5,20]}]}
const reads=[]
const b=create(core,first,{FileReferences:{Motions:spec.FileReferences.Motions}},file=>{
  reads.push(file)
  return data[file]
})
const q={motion:0,motionSerial:1,motionQueue:[100,999,200]}
const angle=(dt,o)=>param(b.step(dt,o),'ParamAngleX')
near(angle(0.25,{...q,face:'mtn_ex_040.exp3.json'}),18)
near(angle(0.25,{...q,face:''}),-3)
near(angle(1.125,q),1.25)
near(angle(0.125,q),2.5) // an unchanged serial never restarts the queue
q.motionSerial++
near(angle(1.875,q),3.75) // skip across two boundaries in one frame
q.motionSerial++
near(angle(0.125,q),12.5)
near(angle(0.125,{...q,motion:200}),-3)
near(angle(1.125,{...q,motion:200}),2.5)
q.motionSerial++
near(angle(0.125,q),12.5)
near(angle(0.125,{motion:0,motionSerial:5}),1.25)
assert.equal(reads.filter(x=>x===unlisted).length,1)
assert.equal(reads.filter(x=>x===face.File).length,1)
assert.equal(reads.filter(x=>x.includes('motion_999')).length,1)
const packet=context.mgStoryMeshes719(b)
b.step(0.125,{motionQueue:[100,200],motionSerial:6})
b.release()
b.release()
assert.equal(b.model,null)
assert.equal(b.step(1,q),null)
assert.equal(packet(),null)

// Force a real Core heap expansion. The first actor and packet must survive
// the move, even after the actor that triggered the allocation is released.
const bytes=read('100100','model.moc3')
const descriptor=JSON.parse(read('100100','model.model3.json'))
const spawn=()=>create(core,bytes,descriptor,file=>read('100100',file).toString('utf8'))
const firstActor=spawn(),firstPacket=context.mgStoryMeshes719(firstActor)
const before=firstActor.model.parameters.values.buffer
const flat=Buffer.from(firstPacket())
const others=[]
let heap=before
while(heap===before&&others.length<48){
  const next=spawn()
  others.push(next)
  heap=next.model.parameters.values.buffer
}
assert(heap.byteLength>before.byteLength)
for(const next of others)next.release()
firstActor.step(0,{params:{ParamAngleX:18}})
assert.equal(firstActor.model.parameters.values.buffer,heap)
assert.equal(firstActor.model.parts.opacities.buffer,heap)
assert.equal(firstActor.model.drawables.vertexPositions[0].buffer,heap)
assert(!flat.equals(Buffer.from(firstPacket())))
firstActor.step(0,{})
assert(flat.equals(Buffer.from(firstPacket())))
firstActor.release()
assert.equal(firstPacket(),null)
console.log('V71.9 story models passed: 6 real MOCs, 403200 motion, expressions, queues, heap growth, mesh updates and release')
