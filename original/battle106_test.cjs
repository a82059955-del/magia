// Node 22+; optional second argument is a directory with both original ZIPs.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const src=fs.readFileSync(process.argv[2]+'/collection.js','utf8')
const box={DataView,Uint8Array,Blob,Response,DecompressionStream,TextDecoder,atob}
vm.runInNewContext(src.slice(src.indexOf('const catalog='),src.indexOf('let batch='))+';this.items=catalog;this.order=keys',box)
assert.deepEqual([...box.order],['5','4','11','12','13','6','9'])
async function test(){
 for(const [k,name,size] of [['6','cn_base_03.zip',1422289288],['9','cn_base_06.zip',1135265479]]){
  assert.deepEqual([...box.items[k]].slice(1,3),[name,size])
  await assert.rejects(box.inspectBattlePack(k,async()=>''),/不完整/)
  await assert.rejects(box.inspectBattlePack(k,async()=>Buffer.alloc(22).toString('base64')),/目录异常/)
  if(!process.argv[3])continue
  const path=process.argv[3]+'/'+name
  assert.equal(fs.statSync(path).size,size)
  const fd=fs.openSync(path,'r')
  let total=0,steps=0
  const read=async(key,op,r)=>{
   assert.equal(key,k);assert.equal(op,'read')
   assert(r.offset>=0&&r.size<=1048576&&r.offset+r.size<=size)
   const a=Buffer.alloc(r.size)
   assert.equal(fs.readSync(fd,a,0,r.size,r.offset),r.size)
   total+=r.size
   return a.toString('base64')
  }
  try{
   const msg=await box.inspectBattlePack(k,read,()=>steps++)
   assert.match(msg,k==='6'?/137 个动作，26419 个关键帧/:/126 组/)
   assert.equal(steps,k==='6'?10:0)
   assert(total<5*1024*1024)
   console.log('PASS',name,total,msg)
  }finally{fs.closeSync(fd)}
 }
 console.log('PASS pack manifest and invalid range responses')
}
test().catch(e=>{console.error(e);process.exitCode=1})
