const fs=require('fs'),vm=require('vm'),assert=require('assert')
const parts=Array.from(fs.readFileSync("index.html","utf8").matchAll(/<script type="application\/json" id="p[0-9]+">([^<]*)<\/script>/g), m=>({textContent:m[1]}))
const src=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]
let dump
function start(){
 const nodes={}
 const ctx=vm.createContext({document:{getElementById:k=>parts[+k.slice(1)],querySelector:k=>nodes[k]??={}},Blob,DecompressionStream,URL,clearTimeout,setTimeout,scrollY:0,scrollTo(){},localStorage:{getItem(){return dump},setItem(k,v){dump=v}},assert,console})
 vm.runInContext(src,ctx)
 return s=>vm.runInContext(s,ctx)
}
let run=start()
run(`
console.log(state.team,all.length,S.length,all.filter(c=>!c.hp||!c.atk||!c.defense).length)
go(1);q='晓美焰';filterCards();let hom=all.find(c=>c.name.includes(q));assert(hom);detail(hom.id);star(hom.id);join(hom.id);join(hom.id,0);assert(state.team[0]==hom.id)
go(2);sq='丘比';findStory();assert(document.querySelector('#list').innerHTML.includes('丘比'));read(0,1)
`)
run=start()
run(`
assert(state.read[0]===1 && state.fav.length===1 && state.team.length===3)
for(let c of all)detail(c.id)
let total=0;for(let i=0;i<S.length;i++){assert(lines(i).length===S[i][4]);total+=lines(i).length};assert(total===stats.lines);read(7,0);assert(main.innerHTML.includes("我最近"));read(S.length-1,0);console.log(total)
go(3);for(let i=0;i<50;i++){fight();while(b.enemy>0&&b.hp>0){if(b.mp===100)magic();if(b.enemy<=0)break;pick(0);pick(1);pick(2);attack();assert(b.turn<30)}}
console.log('wins',state.wins)
assert(state.wins>0);fight();b.hp=1;pick(0);pick(1);pick(2);attack();assert(b.hp<=0)
`)
run("go(2);sq='我最近，总是做同一个梦';fullSearch()").then(()=>{
 run("assert(results.some(pair=>pair[0]===7 && pair[1]===0));console.log('search ok')")
})
const additional=start()
additional(`
bulletin();assert(document.querySelector('#bulletins').innerHTML.includes('3591'));article(0);assert(main.innerHTML.includes('2024'))
resources();assert(main.innerHTML.includes('cn_scenario_img.zip'))
read(0,0);assert(main.innerHTML.includes('id="scene"'));assert(pictures[lines(0)[0][4]])
showCG=true;go(2);assert(results.length>0);console.log('CG groups',results.length)
`)
if(process.argv[2]){
 const file=require('node:fs').openAsBlob
 file(process.argv[2]).then(async blob=>{
 const verify=additional('(async file=>{for(let i=0;i<paths.length;i++)await extract(file,i);return paths.length})')
 console.log('CRC OK',await verify(blob))
 })
}
additional(`
assert(positions.every((p,i)=>p.length===S[i][4]))
for(const [i,options] of Object.entries(routes))for(const [label,dest] of options)assert(S[dest]&&Number(i)!==dest)
read(36,999);assert(main.innerHTML.includes('选择分支'));jump(38);assert(nextGroup(38)===39)
jump(39);assert(main.innerHTML.includes('绝交'));previous(39);assert(state.last===38)
bookmark(38,0);assert(state.bookmarks[38]===0);assert(nextGroup(103)===105)
console.log('Reader navigation OK')
`)
