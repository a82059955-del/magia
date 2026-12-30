const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const read=p=>fs.readFileSync(p,'utf8')
const key='vo_char_2201_00_01'
const ctx={location:{hash:'#/MyPage'},document:{},performance,clearTimeout,setTimeout,addEventListener(){},
 mgLines:{},mgVoiceIndex:{cues:{}},mgCharacters41:{2201:{charaMessageList:[
 {charaNo:2201,messageId:6,message:'A＠B'},{charaNo:2202,messageId:1,message:'other'}]}},
 advLoad:async url=>({ok:true,json:async()=>({story:{
 first:[{chara:[{id:220100,voice:key,motion:7}]}],
 second:[{chara:[{id:220100,voice:key,textHome:'exact',motion:8}]}]}})})}
ctx.window=ctx
vm.runInNewContext(read('original/cn-offline/MagiaCharacter38.js'),ctx)
const h=ctx.mgPages38
;(async()=>{
 let count=0
 for(let i=1;i<=99;i++){
   const k='vo_char_2201_00_'+String(i).padStart(2,'0')
   h.hydrate(k)
   if(ctx.mgLines[k])count++
 }
 assert.equal(count,50)
 assert.equal(h.line(key),'')
 assert.equal(h.line('vo_char_2201_00_06'),'A\nB')
 assert.equal(h.line('vo_char_2201_01_06'),'')
 const poses=[]
 await h.animate(key,'220100',a=>poses.push(a.motion),false)
 assert.deepEqual(poses,[7])
 assert.equal(h.line(key),'exact')
 await h.animate(key,'220200',()=>assert.fail('cross-character pose'))
 if(process.argv[2]){
   const dir=process.argv[2],src=read(dir+'/engine.js')
   const start=src.indexOf('const decode=function readCompactCatalog')
   const decode=Function(src.slice(start,src.indexOf('\n};',start)+3)+';return decode')()
   ctx.mgCharacters41=decode(Uint8Array.from(fs.readFileSync(dir+'/master.bin')).buffer).tables.chara
   vm.runInNewContext(read(dir+'/talk/lines.js'),ctx)
   vm.runInNewContext(read(dir+'/talk/cues.js'),ctx)
   const before=Object.keys(ctx.mgLines).length
   let added=0,chars=new Set()
   for(const id of Object.keys(ctx.mgCharacters41))for(let i=1;i<100;i++){
     const k='vo_char_'+id+'_00_'+String(i).padStart(2,'0')
     const prior=h.line(k)
     h.hydrate(k)
     if(!prior&&h.line(k)){added++;chars.add(id)}
   }
   console.log({before,after:Object.keys(ctx.mgLines).length,added,characters:chars.size,
     lines2201:Object.keys(ctx.mgLines).filter(k=>k.startsWith('vo_char_2201_00_')&&h.line(k)).length})
 }
 console.log('V41 passed')
})()
