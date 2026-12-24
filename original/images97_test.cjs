const fs=require('fs'),assert=require('node:assert/strict')
global.window=global
require('./ios/archive_images.js')
async function test(){
 const f=new Blob([fs.readFileSync(process.argv[2])]),list=await mgArt97.index(f)
 assert.ok(list.size)
 for(const [key,entry] of [...list].slice(0,4)){
   const image=await mgArt97.picture(f,entry)
   assert.equal(image.size,entry.raw);assert.ok(key.startsWith('resource/'))
 }
 await assert.rejects(mgArt97.index(new Blob(['bad zip'])))
 console.log('PASS image directory, sample reads, rejected invalid input',list.size)
}
test().catch(e=>{console.error(e);process.exitCode=1})
