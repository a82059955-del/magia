// Sparse test ZIP with one supplied PNG, exercising the installed-pack read path.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),cp=require('child_process')
const dir=process.argv[2],entry=fs.readFileSync(dir+'/entry.js','utf8')
const png=fs.readFileSync(dir+'/collection/1001.png')
const bytes=cp.execFileSync('python3',['-c',`import zipfile,sys,io
b=io.BytesIO()
with zipfile.ZipFile(b,'w') as z:
 z.writestr('resource/image_native/card/image/card_10011_m.png',sys.stdin.buffer.read(),compress_type=8)
sys.stdout.buffer.write(b.getvalue())`],{input:png})
const size=957669887,gap=size-bytes.length,end=bytes.length-22
bytes.writeUInt32LE(bytes.readUInt32LE(end+16)+gap,end+16)
const central=bytes.indexOf(Buffer.from([80,75,1,2]))
bytes.writeUInt32LE(gap,central+42)
const img={isConnected:true,dataset:{src:'resource/image_native/card/image/card_10011_m.png'}}
let result,checks=0
const box={Blob,Response,atob,TextDecoder,DecompressionStream,console,URL:{createObjectURL(b){result=b;return 'blob:test'}},
 IntersectionObserver:class{constructor(fn){this.fn=fn}observe(target){this.fn([{isIntersecting:true,target}])}unobserve(){}},
 document:{querySelectorAll:()=>[img]},webkit:{messageHandlers:{magiaPacks:{async postMessage(a){
   assert.equal(a.key,'2')
   if(a.op==='status'){checks++;return {file:'cn_base_02.zip',ready:true,size}}
   assert.equal(a.op,'read');assert.ok(a.size<=1048576&&a.offset+a.size<=size)
   const out=Buffer.alloc(a.size)
   bytes.copy(out,Math.max(0,gap-a.offset),Math.max(0,a.offset-gap))
   return out.toString('base64')
 }}}}}
box.window=box;vm.createContext(box)
vm.runInContext(entry.slice(entry.indexOf('const mgStagePacks='),entry.indexOf('const mgPictures=')),box)
const i=entry.indexOf('window.mgArt97={')
vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',i),entry.indexOf('})()',i)+4),box)
async function test(){
 box.mgArt97.missing(img)
 assert.equal(await box.mgArt97.installed(),1)
 assert.equal(checks,1)
 for(let i=0;i<50&&!result;i++)await new Promise(r=>setTimeout(r,10))
 assert.ok(result);assert.deepEqual(Buffer.from(await result.arrayBuffer()),png)
 console.log('PASS simulated installed #2 ZIP, on-demand exact path, PNG bytes')
}
test().catch(e=>{console.error(e);process.exitCode=1})
