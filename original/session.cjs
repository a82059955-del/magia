const fs=require('fs'), c=require(process.cwd()+'/offline/tools/read-compact-catalog')('original.bin'), P=require(process.cwd()+'/offline/src/profiles'), F=require(process.cwd()+'/offline/tests/fixtures'), S=require(process.cwd()+'/offline/src/session')
const store=P.createStore(F.bridge()),now=Date.now(),p=P.createInitial(c,'progress',now)
store.save('progress',p,0);store.select('progress')
const s=S.create({store,catalogs:{progress:c},now:()=>now})
const readline=require('node:readline')
readline.createInterface({input:process.stdin}).on('line',line=>{
 try{
  const [method,path,body]=JSON.parse(line)
  const r=s.dispatch(method,path,body)
  process.stdout.write(JSON.stringify([r.status,r.body])+'\n')
 }catch(error){
  console.error(error)
  process.stdout.write('[500,{}]\n')
 }
})
