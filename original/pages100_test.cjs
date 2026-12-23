// Execute the actual handlers bundled in the IPA without starting the phone UI.
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const read=n=>fs.readFileSync(process.argv[2]+'/'+n,'utf8')
const js=read('js/collection/StoryCollection.js')
const fun=js.slice(js.indexOf('eventStoryStart:function')+'eventStoryStart:'.length,js.indexOf(',openStory:function'))
function select(type,continuous,index){
 const nodes=['old','a','b','c'].map((ids,i)=>({dataset:{ids},parentNode:{classList:{contains:()=>i===2},parentNode:{getElementsByClassName(){return nodes}}}}))
 const ctx={b:{isScrolled:()=>false},w:s=>s,l:continuous,q:null}
 const run=vm.runInNewContext('('+fun+')',ctx)
 let selected
 run.call({model:{eventType:type},openStory:(...args)=>selected=args,startStory:v=>selected=v},{currentTarget:nodes[index],preventDefault(){}})
 return selected
}
assert.deepEqual(select('DAILYTOWER',true,1),['a:c','b','a:b:c'])
assert.deepEqual(select('DAILYTOWER',false,2),['c','b','b'])
for(const type of ['BRANCH','WITCH'])assert.equal(select(type,true,1),'a')
assert.ok(js.includes('q=cnAfterKey||(a+=c)')&&js.includes('window.mg97.gallery(E)')&&js.includes('queue98:q'))
const list=read('js/view/memoria/UserMemoriaListPartsView.js')
const factory=list.slice(list.indexOf('var cnMemoriaWeb=')+'var cnMemoriaWeb='.length,list.indexOf('(common);',list.indexOf('var cnMemoriaWeb=')))
const timers=[],nodes=[]
const doc={documentElement:{contains:n=>n.connected},querySelectorAll:()=>nodes.filter(n=>n.connected&&n.hasAttribute('data-cn-memoria-web-src'))}
const view=vm.runInNewContext(factory+'(common)',{common:{doc},setTimeout(fn){timers.push(fn);return 1},window:{innerWidth:854,innerHeight:390,getComputedStyle(){return {}}}})
for(let i=0;i<30;i++){
 const attrs={},events={},url='/magica/resource/image_web/memoria/memoria_'+(1001+i)+'_s.png'
 const html=view.defer('<img src="'+url+'">')
 assert.ok(html.includes('data-cn-memoria-web-src='))
 attrs['data-cn-memoria-web-src']=url
 const icon={classList:{contains:()=>true},getBoundingClientRect:()=>({top:0,bottom:32,left:0,right:32,width:32,height:32})}
 nodes.push({parentNode:icon,connected:true,events,attrs,hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k],
 setAttribute(k,v){attrs[k]=v},removeAttribute(k){delete attrs[k]},addEventListener(k,v){events[k]=v},removeEventListener(k){delete events[k]}})
}
timers.shift()()
assert.equal(nodes.filter(n=>n.attrs.src).length,8)
const stale=nodes[0].events.load
nodes[0].connected=false;nodes[1].events.error({type:'error'});timers.shift()()
stale({type:'load'})
assert.equal(view.stats.maxLoading,8)
assert.equal(nodes[0].attrs.src,undefined)
for(const n of nodes)n.connected=false
timers.shift()()
assert.equal(view.stats.loading,0)
assert.ok(nodes.every(n=>!n.attrs.src))
const rows=JSON.parse(read('json/event_banner/event_banner.json'))
assert.equal(rows.length,1237)
assert.equal(rows.find(x=>x.bannerId===1211).bannerLink,'#/StoryCollection/1212')
assert.ok(!rows.some(x=>x.endAt.startsWith('2069')))
for(const path of ['js/view/user/BannerView.js','js/view/system/AnnounceView.js'])assert.ok(read(path).includes('CN_OFFLINE_BANNER_TITLES_V2'))
assert.ok(read('js/user/MyPage.js').includes('cnAmbientNow'))
assert.ok(read('js/chara/CharaCompose.js').includes('CN_COMPOSE_SEGMENT_GUARD_V2'))
console.log('PASS story order, individual and branch selection, 8-image window, stale/detached release, 1237 banners, original jump and ambience')
