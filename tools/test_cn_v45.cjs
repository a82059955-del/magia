const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>fs.readFileSync(__dirname+'/'+p,'utf8')
const src=read('../original/cn-offline/MagiaCharacter38.js')
const ctx={}
vm.runInNewContext(read('../original/cn-offline/MagiaStoryModel719.js'),ctx)
vm.runInNewContext(src.slice(src.indexOf('const mgBounds45=')),ctx)
const style=()=>({setProperty(key,v){this[key]=v}})
const host={clientWidth:480,clientHeight:516,offsetLeft:110,offsetTop:60,
 offsetParent:{clientWidth:1024,clientHeight:576},style:style()}
const engine={view:{style:style()},renderer:{resize(width,height){engine.screen={width,height}}}}
function actor(width,height){
 return {internalModel:{width,height,localTransform:{a:1,d:1,tx:0,ty:0},
 coreModel:{getDrawableCount:()=>1,getDrawableOpacity:()=>1},getDrawableVertices:()=>[0,0,width,height]},
 position:{set(x,y){this.x=x;this.y=y}},scale:{set(v){this.value=v}}}
}
const pref={scale:100,shift:0}
for(const [w,h] of [[1000,700],[700,700],[450,1200]]){
 const a=actor(w,h)
 ctx.mgLayout45(host,engine,a,null,0,pref)
 assert.equal(engine.screen.width,1024)
 assert.equal(engine.view.style.left,'-110px')
 assert(a.position.y>=0)
 assert(a.position.x-w*a.scale.value/2>=0&&a.position.x+w*a.scale.value/2<=1024)
 if(w>=h)assert(a.position.y+h*a.scale.value<=576)
}
const a=actor(360,1000),b=actor(360,1000)
host.offsetLeft=272
// The CN general script puts main in slot 0, companion in slot 1.
ctx.mgLayout45(host,engine,a,b,{x:692,subX:-60},pref)
assert.equal(a.position.x,396)
assert.equal(b.position.x,632)
assert.equal(engine.view.style.left,'-272px')
assert(!read('build_cn_offline.sh').includes('mini_'+'bundle27'))
console.log('V45 wide, compact, tall, paired and menu layouts passed')
