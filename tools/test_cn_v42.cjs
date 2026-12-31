// node tools/test_cn_v42.cjs <staged magica> [original magica]
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const [root,base]=process.argv.slice(2)
const read=p=>fs.readFileSync(p,'utf8')
let timer,now=0
const ctx={location:{hash:'#/CharaCollection'},document:{},performance:{now:()=>now},
 clearTimeout(){timer=null},setTimeout(fn,ms){timer=()=>{timer=null;now+=ms;fn()}},
 addEventListener(){},advLoad:async path=>{
   const file=root+path.slice('/magica'.length)
   return {ok:fs.existsSync(file),json:async()=>JSON.parse(read(file))}
 }}
ctx.window=ctx
vm.runInNewContext(read(root+'/talk/lines.js'),ctx)
vm.runInNewContext(read('original/cn-offline/MagiaCharacter38.js'),ctx)
const h=ctx.mgPages38
;(async()=>{
 assert.equal(ctx.mgGeneral42.length,310)
 assert.equal(ctx.mgGeneral50.size,37)
 for(const id of ctx.mgGeneral50)assert(ctx.mgGeneral42.includes(id))
 let timed=0,captioned=0,miss=[],keys=new Set()
 for(const model of ctx.mgGeneral42){
   const data=JSON.parse(read(root+'/talk/general42/'+model+'.json'))
   for(const group of Object.values(data.story)){
     for(const row of group)for(const actor of row.chara||[]){
       const k=actor.voice
       if(!/^vo_char_\d{4}_\d{2}_\d{2,3}$/.test(k)||k.slice(8,12)!==model.slice(0,4))continue
       if(actor.textHome?.trim()&&!['未定','（空）'].includes(actor.textHome.trim())){
         assert(h.line(k),k)
         keys.add(k)
       }
       if(model==='220100'){
         if(h.line(k))captioned++
         else miss.push(k.slice(-2))
       }
       if(!actor.face&&!Number.isInteger(actor.motion))continue
       let fired=false
       await h.animate(k,model,()=>{fired=true},false)
       while(timer)timer()
       assert(fired,k)
       timed++
     }
   }
 }
 assert.equal(captioned,43)
 assert.deepEqual(miss.sort(),['03','04','05','63','64','65','66'])
 console.log({timed,captioned,miss,uniqueCaptions:keys.size})
 let el
 ctx.document={body:{append(node){el=node;node.isConnected=true}},documentElement:{clientWidth:1024},
   createElement(){return {style:{},dataset:{},textContent:'',
      replaceChildren(){this.textContent=''},append(span){this.textContent+=span.textContent},
      remove(){this.isConnected=false}}},getElementById(){}}
 const short=[...ctx.mgAdded42].find(k=>h.line(k).length<10&&!h.line(k).includes('\n'))
 assert(short)
 const native=visible=>'game:481,'+JSON.stringify({voice:short,txtVisible:visible})
 assert.equal(JSON.parse(h.native(native(true)).slice(9)).txtVisible,'false')
 assert.equal(el.textContent,h.line(short))
 assert.equal(h.native(native(false)),native(false))
 assert(!el.isConnected)
 if(base){
   const old={window:{}}
   vm.runInNewContext(read(base+'/talk/lines.js'),old)
   const source=read(base+'/engine.js'),start=source.indexOf('const decode=function readCompactCatalog')
   const decode=Function(source.slice(start,source.indexOf('\n};',start)+3)+';return decode')()
   ctx.mgCharacters41=decode(Uint8Array.from(fs.readFileSync(base+'/master.bin')).buffer).tables.chara
   const updated=ctx.mgLines
   ctx.mgLines=old.window.mgLines
   for(const k of keys)h.hydrate(k)
   const added=[...keys].filter(k=>!h.line(k))
   ctx.mgLines=updated
   console.log({addedOverV41:added.length,characters:new Set(added.map(k=>k.slice(8,12))).size,
     homura:added.filter(k=>k.startsWith('vo_char_2201_00_')).length})
 }
})()
