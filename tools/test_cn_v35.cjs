// node tools/test_cn_v35.cjs <staged magica root> <catalog>
const fs=require('node:fs'),assert=require('node:assert/strict')
const read=path=>fs.readFileSync(process.argv[2]+'/'+path,'utf8')
for(const [bulk,file] of ['MissionTopListView','MissionTopView'].entries()){
 const s=read('js/view/mission/'+file+'.js')
 const a={cgti:'touchend',isScrolled:()=>true},b=a
 const start=s.indexOf('events:function()'),end=s.indexOf(',initialize:',start)
 const guard=s.slice(s.indexOf('claimScrolled35:function'),s.indexOf(bulk?'allReserve:function':'missionBtn:function'))
 const view=Function('a','b','return {'+s.slice(start,end)+','+guard+'}')(a,b)
 const map=view.events(),key=bulk?' #allReserve':' .missionBtn'
 const send=(type,x)=>{
   const point={clientX:x,clientY:20,identifier:1}
   const e={originalEvent:{type,touches:type==='touchend'?[]:[point],changedTouches:[point]}}
   return type==='touchend'?view.claimScrolled35(e):map[type+key].call(view,e)
 }
 send('touchstart',50)
 for(let i=0;i<30;i++)send('touchmove',50+i%3)
 assert.equal(send('touchend',51),false)
 assert.equal(send('touchend',51),true)
 send('touchstart',50);send('touchmove',80);assert.equal(send('touchend',50),true)
 send('touchstart',50);send('touchcancel',50);assert.equal(send('touchend',50),true)
}
const src=read('engine.js').split('async function run(){')[0]
const {P,decode,slots33,launchSlots33}=Function('return '+src+'return {P:require("./profiles"),decode,slots33,launchSlots33}})()')()
const cat=decode(Uint8Array.from(fs.readFileSync(process.argv[3])).buffer)
const db=new Map(),choices=[2,0,0]
let rev='',menus=0
async function send(op,b){
 if(op==='rev')return rev
 if(op==='legacy')return {}
 if(op==='get')return db.get(b.slot)||''
 if(op==='commit'){
   assert.equal(b.rev,rev)
   for(const [k,v] of Object.entries(b.values))db.set(k,v)
   return rev=String(+rev+1)
 }
 if(op==='menu'){
   if(!menus++)assert.match(b.message,/未完成/)
   assert(choices.length)
   return {index:choices.shift()}
 }
 throw Error(op)
}
;(async()=>{
 const hub=await slots33(P,cat,send,async()=>({}))
 const original=hub.list().active
 await hub.manage('new',{template:'full',name:'full'})
 const key='auto_'+hub.list().active
 const obj=JSON.parse(db.get(key)),rows=new Map(obj.records)
 const store=P.createStore({get:k=>rows.get(k)??null,set(k,v){rows.set(k,v);return true},list:()=>JSON.stringify([...rows.keys()])})
 const {profile,revision}=store.load('progress')
 profile.battleSession={id:'pending'}
 store.save('progress',profile,revision)
 obj.records=[...rows]
 const pending=JSON.stringify(obj)
 db.set(key,pending)
 await assert.rejects(hub.manage('clock',{}))
 global.window=global
 global.location={hash:'#/MyPage',search:''}
 global.sessionStorage={getItem(){return null},setItem(){}}
 global.webkit={messageHandlers:{magiaPacks:{postMessage:b=>send(b.op,b)}}}
 await launchSlots33(P,cat)
 assert.equal(menus,3)
 assert.equal(JSON.parse(db.get('index')).active,original)
 assert.equal(db.get(key),pending)
 console.log('Mission gestures, pending full-profile menu and non-destructive switching passed')
})().catch(e=>{console.error(e);process.exitCode=1})
