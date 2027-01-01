// SPDX-License-Identifier: GPL-3.0-only
// Native story timing drives this sampler. No DOM, timers, renderer or input handlers.
(function(root) {
 'use strict'
 // Load this file before Vendor/core.js in a standalone JavaScriptCore context.
 // Its embedded JS runtime decodes a base64 initializer, even without WebAssembly.
 if(typeof root.atob!=='function')root.atob=function(text){
   const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
   const s=String(text).replace(/[\t\n\f\r ]/g,'').replace(/={1,2}$/,'')
   if(s.length%4===1)throw Error('Invalid base64 length')
   let value=0,bits=0,out=''
   for(let i=0;i<s.length;i++){
     const x=chars.indexOf(s[i])
     if(x<0)throw Error('Invalid base64 byte')
     value=(value<<6)|x
     if((bits+=6)>=8){bits-=8;out+=String.fromCharCode((value>>bits)&255)}
   }
   return out
 }
 if(!root.console)root.console={log(){},warn(){},error(){}}
 const finite=Number.isFinite
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
 const ease=t=>0.5-0.5*Math.cos(Math.PI*clamp(t,0,1))
 function bezier(a,b,c,d,u){
   const v=1-u
   return v*v*v*a+3*v*u*(v*b+u*c)+u*u*u*d
 }
 // Each motion3 curve starts with a time/value pair. Reuse the active
 // segment until a boundary, a loop or a restart changes it.
 function sampler(a,restricted){
   if(!Array.isArray(a)||a.length<2||!a.every(finite))return null
   const spans=[]
   for(let i=2;i<a.length;){
     const kind=a[i],end=i+(kind===1?5:1)
     if(!Number.isInteger(kind)||kind<0||kind>3||end+1>=a.length||a[end]<a[i-2])return null
     spans.push({kind,i,end})
     i=end+2
   }
   if(!spans.length)return ()=>a[1]
   let cursor=0
   return time=>{
     if(time<=a[0])return a[1]
     if(time>=a[a.length-2])return a[a.length-1]
     while(cursor>0&&time<a[spans[cursor].i-2])cursor--
     while(cursor+1<spans.length&&time>=a[spans[cursor].end])cursor++
     const {kind,i,end}=spans[cursor]
     const x=a[i-2],y=a[i-1],right=a[end],last=a[end+1]
     if(kind===2)return y
     if(kind===3||right===x)return last
     let u=(time-x)/(right-x)
     if(kind===0)return y+(last-y)*u
     // Non-restricted Cubism handles carry their own time coordinates.
     if(!restricted){
       let low=0,high=1
       for(let pass=0;pass<16;pass++){
         const actual=bezier(x,a[i+1],a[i+3],right,u)
         if(Math.abs(actual-time)<1e-6)break
         if(actual<time)low=u
         else high=u
         u=(low+high)*0.5
       }
     }
     return bezier(y,a[i+2],a[i+4],last,u)
   }
 }
 function parse(value){return typeof value==='string'?JSON.parse(value):value}
 // Core's JS heap grows by copying into a new ArrayBuffer. Previously
 // created models keep views into the old buffer until those views are
 // rebuilt. Keep each object's identity for the existing mesh packer.
 const heaps=new WeakMap()
 function prepare(core,model,spec,readJson){
   const refs=spec.FileReferences,p=model.parameters,parts=model.parts
   heaps.set(core,p.values.buffer)
   const lookup=ids=>new Map(ids.map((name,i)=>[name,i]))
   const pi=lookup(p.ids),bi=lookup(parts.ids)
   // Older stories still pass names such as PARAM_BRACELET to v4 actors.
   // Prefer exact IDs and only alias parameters present in this MOC.
   const key=id=>id.replace(/_/g,'').toLowerCase()
   const aliases=lookup(p.ids.map(key))
   const paramIndex=id=>pi.has(id)?pi.get(id):aliases.get(key(id))
   const motions=new Map(),faces=new Map(),cache=new Map()
   function load(file){
     if(typeof file!=='string'||!/^(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.json$/.test(file))return null
     if(!cache.has(file)){
       let data=null
       try{data=parse(readJson(file))}catch(_){}
       cache.set(file,data)
     }
     return cache.get(file)
   }
   const faceKey=s=>{
     const m=/(?:^|\/)mtn_ex_0*(\d{1,3})\.exp3?\.json$/.exec(s)
     return m?Number(m[1]):null
   }
   for(const list of Object.values(refs.Motions||{}))for(const entry of list){
     const match=/(?:^|\/)motion_(\d+)(_?)\.motion3\.json$/.exec(entry.File)
     if(match&&(!match[2]||!motions.has(Number(match[1]))))motions.set(Number(match[1]),entry)
   }
   for(const entry of refs.Expressions||[]){
     const key=faceKey(entry.File)
     if(key!==null)faces.set(key,entry.File)
   }
   function expression(name){
     const id=faceKey(name)
     if(id===null)return null
     // Some manifests omit real tracks. Probe only the conventional local
     // filename derived from the numeric ID, never a scenario-supplied path.
     return load(faces.get(id))||load('exp/mtn_ex_'+String(id).padStart(3,'0')+'.exp3.json')||null
   }
   function group(name,defaults){
     const group=(spec.Groups||[]).find(g=>g.Target==='Parameter'&&g.Name===name)
     return (group&&group.Ids||defaults).filter(id=>pi.has(id)).map(id=>pi.get(id))
   }
   const eyes=group('EyeBlink',['ParamEyeLOpen','ParamEyeROpen'])
   const lips=group('LipSync',['ParamMouthOpenY'])
   const partDefaults=parts.opacities.slice(),links=[]
   const pose=load(refs.Pose)
   for(const list of (pose&&pose.Groups)||[]){
     let first=true
     for(const item of list)if(bi.has(item.Id)){
       const id=bi.get(item.Id)
       partDefaults[id]=first?1:0
       first=false
       for(const link of item.Link||[])if(bi.has(link))links.push([bi.get(link),id])
     }
   }
   const clips=new Map()
   function clip(entry){
     if(!entry)return null
     if(clips.has(entry.File))return clips.get(entry.File)
     const data=load(entry.File),meta=data&&data.Meta
     if(!meta||!(meta.Duration>0)||!finite(meta.Duration)||!Array.isArray(data.Curves))return null
     const curves=[]
     for(const curve of data.Curves){
       const part=curve.Target==='PartOpacity',index=(part?bi:pi).get(curve.Id)
       const effect=curve.Target==='Model'&&['EyeBlink','LipSync'].includes(curve.Id)
       if(!effect&&(index===undefined||(!part&&curve.Target!=='Parameter')))continue
       const at=sampler(curve.Segments,meta.AreBeziersRestricted)
       if(at)curves.push({at,index,part,effect:effect&&curve.Id})
     }
     const fade=finite(entry.FadeInTime)?entry.FadeInTime:meta.FadeInTime
     const result={duration:meta.Duration,loop:meta.Loop===true,curves,fade:fade>0?fade:0}
     clips.set(entry.File,result)
     return result
   }
   const idle=motions.get(0)||(refs.Motions&&refs.Motions.Idle||[])[0]||{File:'mtn/motion_000.motion3.json'}
   function track(id){
     if(!Number.isInteger(id)||id<0||id>999)return null
     return clip(id===0?idle:motions.get(id)||{File:'mtn/motion_'+String(id).padStart(3,'0')+'.motion3.json'})
   }
   let params=p.values,opacity=parts.opacities
   const base=params.slice(),prior=params.slice(),priorParts=opacity.slice()
   const set=(id,value)=>{
     if(!finite(value))return
     const i=paramIndex(id)
     if(i!==undefined)params[i]=value
   }
   let active=null,serial,motion=0,age=0,clock=0,transition=0
   let queue=null,queueAt=0,queueMotion
   let face=null,faceRequest,previous=null,faceAge=0,faceFade=0
   function advanceQueue(){
     while(queueAt<queue.length){
       const next=track(queue[queueAt++])
       if(next)return next
     }
     queue=null
     return clip(idle)
   }
   function express(entry,weight){
     if(!entry||weight<=0)return
     for(const row of entry.Parameters||[]){
       const i=pi.get(row.Id)
       if(i===undefined||!finite(row.Value))continue
       if(row.Blend==='Multiply')params[i]*=1+(row.Value-1)*weight
       else if(row.Blend==='Overwrite')params[i]+=(row.Value-params[i])*weight
       else params[i]+=row.Value*weight
     }
   }
   function start(next){
     const fade=active&&next&&clock>0?next.fade:0
     if(fade){prior.set(base);priorParts.set(opacity)}
     transition=fade
     active=next
     age=0
   }
   return function step(dt,o){
     if(params.buffer!==heaps.get(core)){
       Object.assign(p,new core.Parameters(model._ptr))
       Object.assign(parts,new core.Parts(model._ptr))
       Object.assign(model.drawables,new core.Drawables(model._ptr))
       params=p.values
       opacity=parts.opacities
       heaps.set(core,params.buffer)
     }
     o=o||{}
     dt=finite(dt)&&dt>0?dt:0
     const id=Number.isInteger(o.motion)?o.motion:motion
     const stamp=Number.isInteger(o.motionSerial)?o.motionSerial:serial
     const changed=stamp!==serial
     if(!active||changed||id!==motion||(queue&&Number.isInteger(o.motion)&&o.motion!==queueMotion)){
       motion=id
       serial=stamp
       queue=changed&&Array.isArray(o.motionQueue)&&o.motionQueue.length?o.motionQueue.slice():null
       queueAt=0
       queueMotion=o.motion
       start(queue?advanceQueue():track(id)||clip(idle))
     }
     clock+=dt
     age+=dt
     // Queued tracks run once even if their source clips normally loop.
     // Carry fractional time through every boundary, including slow frames.
     while(active&&age>=active.duration&&(queue||(!active.loop&&active!==clip(idle)))){
       const extra=age-active.duration
       start(queue?advanceQueue():clip(idle))
       age=extra
     }
     params.set(p.defaultValues)
     opacity.set(partDefaults)
     let blink=null,voice=null
     if(active){
       const time=active.loop?age%active.duration:Math.min(age,active.duration)
       for(const c of active.curves){
         const value=c.at(time)
         if(c.effect==='EyeBlink')blink=value
         else if(c.effect==='LipSync')voice=value
         else (c.part?opacity:params)[c.index]=value
       }
       if(age<transition){
         const w=ease(age/transition)
         for(let i=0;i<params.length;i++)params[i]=prior[i]+(params[i]-prior[i])*w
         for(let i=0;i<opacity.length;i++)opacity[i]=priorParts[i]+(opacity[i]-priorParts[i])*w
       }
     }
     for(const [child,parent] of links)opacity[child]=opacity[parent]
     base.set(params)
     if(o.face!==undefined&&o.face!==faceRequest){
       faceRequest=o.face
       const next=expression(o.face)
       if(next!==face){
         previous=face
         face=next
         faceAge=0
         faceFade=clock===dt?0:Math.max(0,(next&&next.FadeInTime)||(previous&&previous.FadeOutTime)||0)
       }
     }
     faceAge+=dt
     const mix=faceAge<faceFade?ease(faceAge/faceFade):1
     express(previous,1-mix)
     express(face,mix)
     if(mix===1)previous=null
     // An authored eye shape (wink, smile, closed eye) survives the blink.
     if(blink===null){
       const t=clock%4.1
       blink=t<3.78?1:t<3.87?1-ease((t-3.78)/0.09):t<3.91?0:ease((t-3.91)/0.19)
     }
     for(const i of eyes)params[i]*=o.eyeClose===1?0:blink
     for(const i of lips){
       if(o.lipSynch===0)params[i]=0
       else if(finite(o.mouth))params[i]=o.mouth
       else if(voice!==null)params[i]+=voice
     }
     set('ParamCheek',o.cheek)
     set('ParamTear',o.tear)
     set('ParamSoulGem',o.soulGem)
     if(o.params)for(const id of Object.keys(o.params))set(id,o.params[id])
     for(let i=0;i<params.length;i++)params[i]=clamp(params[i],p.minimumValues[i],p.maximumValues[i])
     model.drawables.resetDynamicFlags()
     model.update()
     return model
   }
 }
 // Read the same logical extents as the Pixi renderer, once in the
 // idle pose. Later facial expressions must not move the sprite pivot.
 function frameForStory(model,spec,readJson,width,height){
   let params
   try{params=parse(readJson('params.json'))}catch(_){}
   const d=model.drawables,c=model.canvasinfo
   let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
   for(let i=0;i<d.count;i++){
     if(d.opacities[i]<=0)continue
     const p=d.vertexPositions[i]
     for(let j=0;j<p.length;j+=2){
       const x=p[j]*c.PixelsPerUnit,y=c.CanvasOriginY-p[j+1]*c.PixelsPerUnit
       left=Math.min(left,x);right=Math.max(right,x)
       top=Math.min(top,y);bottom=Math.max(bottom,y)
     }
   }
   const bounds=right>left&&bottom>top?{left,right,top,bottom}:
     {left:0,right:c.CanvasWidth,top:0,bottom:c.CanvasHeight}
   return mgFrame7113(width,height,c.CanvasWidth,c.CanvasHeight,bounds,params,spec.HitAreas&&spec.HitAreas.length,1)
 }
 root.mgStoryModel719=function(core,bytes,json,readJson,width=1024,height=576){
   const spec=parse(json)
   if(!spec||!spec.FileReferences||typeof readJson!=='function')throw Error('Invalid story model settings')
   if(!bytes||bytes.byteLength<64||bytes[0]!==77||bytes[1]!==79||bytes[2]!==67||bytes[3]!==51)
     throw Error('Invalid story model header')
   let moc,model,sample
   function release(){
     if(!model&&!sample)return
     if(model)model.release()
     model=null
     sample=null
     moc._release()
   }
   try{
     if(core.Moc.prototype.hasMocConsistency&&!core.Moc.prototype.hasMocConsistency(bytes))
       throw Error('Inconsistent story model')
     moc=core.Moc.fromArrayBuffer(bytes)
     if(!moc)throw Error('Unsupported story model')
     model=core.Model.fromMoc(moc)
     if(!model)throw Error('Cannot allocate story model')
     sample=prepare(core,model,spec,readJson)
     sample(0,{})
     return {frame:frameForStory(model,spec,readJson,width,height),get model(){return model},step(dt,o){return sample?sample(dt,o):null},release}
   }catch(error){
     // Even a rejected allocation can have grown the shared heap.
     heaps.delete(core)
     if(model)model.release()
     if(moc)moc._release()
     throw error
   }
 }
 // Reuse one packet for a model's fixed topology. The native renderer consumes
 // each packet synchronously, before the next sample or release.
 root.mgStoryMeshes719=function(actor){
   const m=actor.model,d=m.drawables,c=m.canvasinfo
   const ids=new Int32Array(d.count)
   let words=6
   for(let i=0;i<d.count;i++)
     words+=8+d.maskCounts[i]+4*d.vertexCounts[i]+Math.ceil(d.indexCounts[i]/2)
   const bytes=new Uint8Array(words*4)
   const u32=new Uint32Array(bytes.buffer),f32=new Float32Array(bytes.buffer),u16=new Uint16Array(bytes.buffer)
   const big=new Uint8Array(new Uint32Array([1]).buffer)[0]===0?new DataView(bytes.buffer):null
   function little32(a,b){
     for(;a<b;a++)big.setUint32(4*a,u32[a],true)
   }
   u32[0]=d.count
   f32[1]=c.CanvasWidth
   f32[2]=c.CanvasHeight
   f32[3]=c.CanvasOriginX
   f32[4]=c.CanvasOriginY
   f32[5]=c.PixelsPerUnit
   if(big)little32(0,6)
   const compare=(a,b)=>d.renderOrders[a]-d.renderOrders[b]||a-b
   return function packet(){
     if(!actor.model)return null
     // Core normally returns a permutation of [0,count). Keep original
     // drawable indices for masks even when draw order changes.
     ids.fill(-1)
     for(let i=0;i<d.count;i++){
       const order=d.renderOrders[i]
       if(ids[order]!==-1){
         for(let k=0;k<d.count;k++)ids[k]=k
         ids.sort(compare)
         break
       }
       ids[order]=i
     }
     let w=6
     for(let k=0;k<ids.length;k++){
       const i=ids[k],start=w,mask=d.maskCounts[i],n=d.vertexCounts[i],count=d.indexCounts[i]
       u32[w++]=i
       u32[w++]=d.textureIndices[i]
       u32[w++]=d.constantFlags[i]
       f32[w++]=(d.dynamicFlags[i]&1)?d.opacities[i]:0
       u32[w++]=mask
       u32[w++]=n
       u32[w++]=count
       u32[w++]=0
       if(mask){u32.set(d.masks[i],w);w+=mask}
       const xy=d.vertexPositions[i],uv=d.vertexUvs[i]
       for(let j=0;j<n*2;j+=2){
         f32[w++]=xy[j]
         f32[w++]=xy[j+1]
         f32[w++]=uv[j]
         f32[w++]=uv[j+1]
       }
       if(big)little32(start,w)
       const at=w*2
       u16.set(d.indices[i],at)
       if(count&1)u16[at+count]=0
       if(big)for(let j=at;j<at+count;j++)big.setUint16(2*j,u16[j],true)
       w+=Math.ceil(count/2)
     }
     return bytes
   }
 }
})(typeof globalThis==='object'?globalThis:this)

// Shared with the Web renderer by stage_actors7113. CN92 LAppView::draw
// and Android LAppViewCustom::onDraw call SetWidth on a two-unit canvas.
// The result is relative to the scene node, never to its touch rectangle.
function mgFrame7113(width,height,mw,mh,b,params,hitAreas,zoom){
 if(![width,height,mw,mh].every(n=>Number.isFinite(n)&&n>0))return null
 const valid=params&&Number.isFinite(params.height)&&Math.abs(params.height)<=576
 const factor=valid&&Number.isFinite(params.modelScale)&&params.modelScale>=.2&&params.modelScale<=3?
     params.modelScale:1.3
 const pad=height*.025,span=b.right-b.left,tall=b.bottom-b.top
 let scale=width*factor*zoom/(2*mw)
 // Incomplete old imports can lack the sidecar. Only fit a short
 // stand-in with no hit areas. Never zoom out a portrait to fit wings.
 const compact=!valid&&!hitAreas&&tall<=span
 if(compact)scale=Math.min(scale,(height-pad*2)/tall,(width-pad*2)/span)
 if(!Number.isFinite(scale)||scale<=0)return null
 // CN92 LAppView::draw and Android LAppViewCustom::onDraw normalize
 // height by half the viewport height *before* projecting Y by W/H.
 // Keep scene x/y and subY in logical stage coordinates. A local
 // script posY is applied separately by its actor, after halving.
 const offsetY=-(valid?params.height:-70)*width/height
 const top=compact?-(b.bottom+b.top)*scale/2:offsetY-mh*scale/2
 // Authored positions can put a hat or wings above the view. Aligning
 // those edges would erase height differences between the actors.
 return {scale,top:valid?top:Math.max(top,pad-height/2-b.top*scale)}
}
