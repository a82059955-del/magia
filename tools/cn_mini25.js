// Render the exported Cocos Studio idle skeleton. Never hand a downloaded
// SPFX config to DisplayMiniChar, even if all atlas files exist.
function mountMini25(payload,cmd,current){
 const {model,frames,png}=payload
 const bones=model.armature_data[0].bone_data
 const motions=model.animation_data[0].mov_data
 const move=motions.find(m=>m.name==='stance')||motions.find(m=>m.name==='wait')
 if(!move||!bones.length||bones.length>512)return
 const tracks=new Map(move.mov_bone_data.map(t=>[t.name,t.frame_data]))
 const nodes=new Map(bones.map(b=>[b.name,b]))
 const texture=new Map(model.texture_data.map(t=>[t.name,t]))
 const sheet=new Image(),canvas=document.createElement('canvas')
 const ctx=canvas.getContext('2d')
 let request,closed=false
 function stop(){
  closed=true;sheet.onload=null;sheet.onerror=null
  if(request)cancelAnimationFrame(request)
  canvas.remove()
 }
 function transform(b,f={}){
  const x=b.kX+(f.kX||0),y=b.kY+(f.kY||0)
  const sx=b.cX+(f.cX??1)-1,sy=b.cY+(f.cY??1)-1
  return new DOMMatrix([Math.cos(y)*sx,Math.sin(y)*sx,Math.sin(x)*sy,Math.cos(x)*sy,
   b.x+(f.x||0),b.y+(f.y||0)])
 }
 function sample(track,time){
  if(!track?.length)return {}
  let i=0
  while(i+1<track.length&&track[i+1].fi<=time)i++
  const a=track[i],b=track[i+1]
  if(!b||a.tweenFrame===false||b.fi<=a.fi)return a
  const u=Math.max(0,(time-a.fi)/(b.fi-a.fi)),out={...a}
  for(const k of ['x','y','kX','kY','cX','cY'])if(Number.isFinite(b[k])&&Number.isFinite(a[k])){
   let delta=b[k]-a[k]
   if(k[0]==='k')delta=Math.atan2(Math.sin(delta),Math.cos(delta))
   out[k]+=u*delta
  }
  return out
 }
 let start,last=-Infinity
 function draw(now){
  if(closed||!current()||!canvas.isConnected)return stop()
  if(now-last<30){request=requestAnimationFrame(draw);return}
  last=now;start??=now
  const t=((now-start)*.03)%Math.max(1,move.dr-1)
  const poses=new Map(),parts=[]
  function pose(b){
   if(poses.has(b.name))return poses.get(b.name)
   poses.set(b.name,null)
   const f=sample(tracks.get(b.name),t),parent=nodes.get(b.parent)
   let m=transform(b,f)
   if(parent){const p=pose(parent);if(!p)return null;m=p.multiply(m)}
   poses.set(b.name,m)
   const skin=b.display_data?.[f.dI??b.dI??0],rect=frames[skin?.name]
   if(rect&&rect.width>1&&rect.height>1){
    const tex=texture.get(skin.name.replace(/\.png$/,''))
    const matrix=skin.skin_data?.length?m.multiply(transform(skin.skin_data[0])):m
    parts.push({matrix,rect,tex,z:b.z+(f.z||0)})
   }
   return m
  }
  for(const b of bones)pose(b)
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,640,640)
  ctx.translate(320,510);ctx.scale(1.55,-1.55)
  for(const {matrix:m,rect:r,tex} of parts.sort((a,b)=>a.z-b.z)){
   ctx.save();ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);ctx.scale(1,-1)
   ctx.drawImage(sheet,r.x,r.y,r.width,r.height,
    r.offsetX-r.width/2+(.5-(tex?.pX??.5))*r.originalWidth,
    -r.offsetY-r.height/2+((tex?.pY??.5)-.5)*r.originalHeight,r.width,r.height)
   ctx.restore()
  }
  if(now===start)window.__mgStory18?.('miniSent',String(cmd.id),parts.length)
  request=requestAnimationFrame(draw)
 }
 sheet.onload=()=>{
  if(!current()||closed)return stop()
  const host=document.getElementById('baseContainer')
  if(!host||!Number.isFinite(cmd.x)||!Number.isFinite(cmd.y))return stop()
  canvas.width=canvas.height=640
  canvas.style.cssText='position:absolute;pointer-events:none;z-index:11;width:320px;height:320px;left:'+(cmd.x-160)+'px;top:'+(cmd.y-255)+'px'
  host.append(canvas);request=requestAnimationFrame(draw)
 }
 sheet.onerror=stop
 sheet.src='data:image/png;base64,'+png
 return stop
}
