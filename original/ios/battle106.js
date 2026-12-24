// Read only the central directory and selected test files from verified ZIPs.
// This fixture uses the isolated 1011011 / deck 11 test, never the player's save.
async function inspectBattlePack(key,read,progress=()=>{}){
 const size=catalog[key][2],text=new TextDecoder()
 const check=(ok,msg='资源目录异常')=>{if(!ok)throw Error(msg)}
 const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength)
 async function range(offset,n){
  check(offset>=0&&n>0&&n<=8*1024*1024&&offset+n<=size)
  const result=new Uint8Array(n)
  for(let at=0;at<n;at+=1048576){
   const count=Math.min(1048576,n-at)
   const str=atob(await read(key,'read',{offset:offset+at,size:count}))
   check(str.length===count,'资源读取不完整')
   for(let i=0;i<count;i++)result[at+i]=str.charCodeAt(i)
  }
  return result
 }
 // Pack 6 also has a ZIP64 end record with matching 32-bit directory values.
 const end=view(await range(size-22,22))
 check(end.getUint32(0,true)===0x06054b50&&end.getUint32(4,true)===0&&end.getUint16(20,true)===0)
 const start=end.getUint32(16,true),len=end.getUint32(12,true)
 if(start+len===size-98){
  const ext=view(await range(size-98,76))
  check(ext.getUint32(0,true)===0x06064b50&&ext.getUint32(56,true)===0x07064b50&&
    Number(ext.getBigUint64(64,true))===size-98&&Number(ext.getBigUint64(32,true))===end.getUint16(10,true)&&
    Number(ext.getBigUint64(40,true))===len&&Number(ext.getBigUint64(48,true))===start)
 }else check(start+len===size-22)
 const raw=await range(start,len),dir=view(raw),entries=new Map()
 let p=0
 for(let i=0;i<end.getUint16(10,true);i++){
  check(p+46<=len&&dir.getUint32(p,true)===0x02014b50)
  const n=dir.getUint16(p+28,true),next=p+46+n+dir.getUint16(p+30,true)+dir.getUint16(p+32,true)
  check(next<=len&&n>0)
  const name=text.decode(raw.subarray(p+46,p+46+n))
  const offset=dir.getUint32(p+42,true),packed=dir.getUint32(p+20,true),length=dir.getUint32(p+24,true)
  check(!entries.has(name)&&offset+30+packed<=start)
  if(!name.endsWith('/')){
   check(length&&packed&&!(dir.getUint16(p+8,true)&1)&&dir.getUint16(p+10,true)===8)
   entries.set(name,{offset,packed,length})
  }
  p=next
 }
 check(p===len)
 const prefix='madomagi/resource/image_native/'
 if(key==='9'){
  const paths=[...entries.keys()].filter(x=>x.startsWith(prefix+'effect/quest_v2/'))
  const pairs=paths.filter(x=>x.endsWith('.vfxb')&&entries.has(x.slice(0,-5)+'.mobile.vfxt'))
  check(paths.length===252&&pairs.length===126,'战斗特效配对不完整')
  return '目录检查通过 · 126 组战斗特效文件配对完整'
 }
 check(key==='6')
 const folder=prefix+'mini/anime_v2/'
 async function extract(file){
  const path=folder+file,e=entries.get(path)
  check(e&&e.length<=4*1024*1024,'缺失或异常 · '+file)
  const h=view(await range(e.offset,30))
  check(h.getUint32(0,true)===0x04034b50&&h.getUint16(8,true)===8)
  const n=h.getUint16(26,true),extra=h.getUint16(28,true)
  check(e.offset+30+n+extra+e.packed<=start)
  const b=await range(e.offset+30,n+extra+e.packed)
  check(text.decode(b.subarray(0,n))===path)
  const stream=new Blob([b.subarray(n+extra)]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const out=await new Response(stream).arrayBuffer()
  check(out.byteLength===e.length,'解压长度异常 · '+file)
  return text.decode(out)
 }
 const units=['210100_r','200100_r','100101_r','400101_r','710300_l',
              '210100_m_r','200100_m_r','100101_m_r','400100_m_r','100100_d_r']
 let frames=0,motions=0
 for(const [i,id] of units.entries()){
  progress('主线 1011011 样本 · '+(i+1)+' / '+units.length)
  const stem='mini_'+id
  const data=JSON.parse(await extract(stem+'.ExportJson'))
  const tiles=new Set()
  check(data.config_file_path.length>0)
  for(const file of data.config_file_path){
   const plist=await extract(file)
   const png=plist.match(/<key>textureFileName<\/key>\s*<string>([^<]+)<\/string>/)?.[1]
   check(png&&entries.has(folder+png),'缺少图集 · '+file)
   for(const match of plist.matchAll(/<key>([^<]+\.png)<\/key>/g))tiles.add(match[1])
  }
  const bones=new Map(data.armature_data.flatMap(a=>a.bone_data.map(b=>[b.name,b.display_data])))
  for(const animation of data.animation_data)for(const m of animation.mov_data){
   motions++
   for(const track of m.mov_bone_data)for(const f of track.frame_data){
    frames++
    const idx=f.dI??0
    if(idx<0)continue
    const sprite=bones.get(track.name)?.[idx]?.name
    check(typeof sprite==='string'&&(!sprite.endsWith('.png')||tiles.has(sprite)),'部件引用异常 · '+id+' / '+m.name)
   }
  }
 }
 check(frames===26419&&motions===137,'样本动作数量不符')
 return '主线 1011011 样本通过 · 10 套动作数据，'+motions+' 个动作，'+frames+' 个关键帧'
}
