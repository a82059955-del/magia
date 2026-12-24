// Generate a local pack fixture from two supplied backgrounds. No installed
// mobile resources are needed for this range-read and race regression.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),cp=require('child_process')
const dir=process.argv[2],entry=fs.readFileSync(dir+'/entry.js','utf8')
const data=cp.execFileSync('python3',['-c',`import zipfile,sys,io
from pathlib import Path
b=io.BytesIO()
with zipfile.ZipFile(b,'w') as z:
 for i,n in enumerate(['web_0002.jpg','web_black.jpg']):
  z.writestr('madomagi/resource/image_native/bg/web/web_00'+str(11+i)+'.jpg',(Path(sys.argv[1])/'resource/image_native/bg/web'/n).read_bytes(),compress_type=i*8)
sys.stdout.buffer.write(b.getvalue())`,dir],{maxBuffer:4000000})
let installed=false
const styles={},box={Blob,Response,URL,atob,TextDecoder,DecompressionStream,console,
 document:{body:{style:styles}},Image:class{async decode(){this.naturalWidth=1024;this.naturalHeight=576}},
 webkit:{messageHandlers:{magiaPacks:{postMessage:async a=>{
   assert.equal(a.key,'4')
   if(a.op==='status')return {ready:installed,size:data.length}
   assert.ok(a.size<=1048576);assert.ok(a.offset>=0&&a.offset+a.size<=data.length)
   return data.subarray(a.offset,a.offset+a.size).toString('base64')
 }}}}}
box.window=box;vm.createContext(box)
vm.runInContext(entry.slice(entry.indexOf('const mgStagePacks='),entry.indexOf('const mgPictures=')),box)
const i=entry.indexOf('window.mgBackground98=')
vm.runInContext(entry.slice(entry.lastIndexOf(';(()=>{',i),entry.indexOf('})()',i)+4),box)
async function run(){
 const bg=box.mgBackground98,load=s=>bg.load(s,()=>true)
 await assert.rejects(load('web/web_0011.ExportJson'),/missing/)
 installed=true
 for(const [n,source] of [[11,'web_0002.jpg'],[12,'web_black.jpg']]){
   const b=await load('web/web_00'+n+'.ExportJson')
   assert.deepEqual(Buffer.from(await b.arrayBuffer()),fs.readFileSync(dir+'/resource/image_native/bg/web/'+source))
 }
 assert.equal(await load('web/unknown.ExportJson'),undefined)
 assert.equal(await bg.load('web/web_0011.ExportJson',()=>false),undefined)
 const set=filename=>bg.change({filename,filedir:'resource/image_native/bg/web/'})
 set('web_0011.ExportJson');set('web_black.jpg');styles.background='black'
 await new Promise(r=>setTimeout(r,25));assert.equal(styles.background,'black')
 set('web_0012.ExportJson');await new Promise(r=>setTimeout(r,50));assert.match(styles.background,/blob:/)
 set('web_black.jpg')
 console.log('PASS missing pack, stored & deflated bytes, unknown files, late response discarded')
}
run().catch(e=>{console.error(e);process.exitCode=1})
