// SPDX-License-Identifier: GPL-3.0-only
// Exercise the shipped list's actual deferred loader with synthetic rectangles.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const src=fs.readFileSync(process.argv[2]+'/js/view/memoria/UserMemoriaListPartsView.js','utf8')
const script=src.slice(src.indexOf('var cnMemoriaWeb='),src.indexOf(';Backbone.Model.extend()'))
for(const modern of [true,false]){
  const tasks=new Map(),icons=new Set(),nodes=[]
  let signal,seq=0
  const ctx={common:{doc:{documentElement:{contains:e=>e.live},
    querySelectorAll:()=>nodes.filter(e=>e.pending)}},
    setTimeout(fn,ms){tasks.set(++seq,{fn,ms});return seq},clearTimeout:key=>tasks.delete(key),
    getComputedStyle:()=>({}),innerWidth:1024,innerHeight:576}
  if(modern)ctx.IntersectionObserver=class{
    constructor(cb){signal=cb}
    observe(x){icons.add(x)}
    unobserve(x){icons.delete(x)}
  }
  ctx.window=ctx
  vm.runInNewContext(script,ctx)
  const {stats,defer}=ctx.cnMemoriaWeb
  const path=i=>'/magica/resource/image_web/memoria/memoria_'+i+'_s.png'
  const tick=ms=>{
    assert.equal(tasks.size,1)
    const [k,{fn,ms:delay}]=tasks.entries().next().value
    tasks.delete(k);assert.equal(delay,ms);fn()
  }
  for(let i=0;i<12;i++){
    assert(defer('<img src="'+path(i)+'">').includes('data-cn-memoria-web-src'))
    const icon={classList:{contains:n=>n==='userMemoriaIcon'},getBoundingClientRect(){
      const y=i<10?this.y:this.y+590
      return {left:100,right:200,width:100,height:45,top:y,bottom:y+45}
    },y:0}
    nodes.push({parentNode:icon,live:true,pending:true,
      getAttribute:()=>path(i),hasAttribute(){return !!this.src},
      setAttribute(k,v){this[k]=v},removeAttribute(k){if(k==='src')delete this.src;else this.pending=false},
      addEventListener(k,fn){this[k]=fn},removeEventListener(k){delete this[k]}})
  }
  tick(0)
  assert.equal(stats.loading,8)
  assert.equal(stats.active,10)
  assert.equal(nodes[0].decoding,'async')
  const stale=nodes[0].load
  nodes[1].load({type:'load'});tick(0)
  assert.equal(stats.sources,9)
  for(const n of nodes)n.parentNode.y=-560
  if(modern)signal()
  tick(modern?0:120)
  assert.equal(stats.sources,2)
  assert.equal(nodes[11].src,path(11))
  stale({type:'load'})
  for(const n of nodes)n.live=false
  tick(modern?500:120)
  assert.equal(stats.loading,0);assert.equal(stats.maxLoading,8)
  assert.equal(icons.size,0);assert.equal(tasks.size,0)
  assert(nodes.every(n=>!n.src&&!n.load&&!n.error))
}
console.log('Memory list viewport, eight loads, stale replies and teardown passed')
