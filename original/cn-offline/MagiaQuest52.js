// QuestBattleSelect owns its text, buttons, background and sound. Only the
// oneShot actor can require Cubism 4 when the CN model or pose is absent.
const mgQuest52=(()=>{
 const nativePoses=/* MG52_POSES */{}
 let active
 function stop(){
   const prev=active
   active=null
   prev?.remove()
 }
 function lookup(refs,frame){
   const name=frame.face?.split('/').pop().replace(/^mtn_ex_(\d{1,3})\.exp3?\.json$/,
       (_,n)=>'mtn_ex_'+n.padStart(3,'0')+'.exp3.json')
   const face=name?refs.Expressions?.findIndex(e=>e.File.split('/').pop()===name):-1
   const file='motion_'+String(frame.motion).padStart(3,'0')+'.motion3.json'
   for(const [group,rows] of Object.entries(refs.Motions||{})){
     const i=rows.findIndex(m=>m.File.split('/').pop()===file)
     if(i>=0)return {face,group,i}
   }
   return {face,i:-1}
 }
 function pose(actor,frame,{face,group,i},miss){
   const model=actor.internalModel
   const tryPose=(tag,run)=>{
     try{Promise.resolve(run()).then(ok=>{if(ok===false)miss(tag)},()=>miss(tag))}
     catch{miss(tag)}
   }
   if(frame.face){
     if(face>=0)tryPose('face',()=>actor.expression(face))
     else miss('face')
   }
   if(Number.isInteger(frame.motion)){
     if(i>=0)tryPose('motion',()=>actor.motion(group,i,3))
     else miss('motion')
   }
   // Apply explicit oneShot overrides after the normal motion and expression.
   const core=model.coreModel,params=[]
   function set(name,value){
     const i=core?.getParameterIndex?.(name)
     if(i>=0&&i<core.getParameterCount())params.push([i,value])
   }
   if(frame.eyeClose===1){set('ParamEyeLOpen',0);set('ParamEyeROpen',0)}
   if(frame.tear===1)set('ParamTear',1)
   if(frame.cheek>0)set('ParamCheek',frame.cheek>=100?frame.cheek/100:frame.cheek)
   if(frame.soulGem===0||frame.soulGem===1)set('ParamSoulgem',frame.soulGem)
   if(params.length)model.on('beforeModelUpdate',()=>{
     for(const [i,value] of params)core.setParameterValueByIndex(i,value)
   })
 }
 async function open(data,stock,native){
   const root=document.getElementById('QuestBattleSelect'),page=location.hash
   if(!root||!window.PIXI?.live2d)return native()
   const key=String(data.key),urls=[]
   let app,actor,box,observer,id='',loading=true
   const session=active={remove}
   const valid=()=>active===session&&location.hash===page&&root.isConnected
   function release(){
     if(actor){
       // A loose atlas can still be in use by a different scene. Drop
       // its cache references without destroying that scene's texture.
       for(const tex of actor.textures||[]){
         PIXI.Texture.removeFromCache(tex)
         PIXI.BaseTexture.removeFromCache(tex.baseTexture)
       }
       actor.parent?.removeChild(actor)
       actor.destroy({children:true,texture:!!urls.length,baseTexture:!!urls.length})
       actor=null
     }
     for(const url of urls.splice(0))URL.revokeObjectURL(url)
   }
   function remove(){
     observer?.disconnect()
     window.removeEventListener('resize',fit)
     if(!loading)release()
     app?.destroy(true,{children:true})
     app=null
     box?.remove()
   }
   function report(phase,kind){
     if(valid())window.__mgStory18?.(phase,'311_quest52_'+kind+'_'+id,Number(key))
   }
   function fallback(reason){
     if(!valid())return
     if(reason)report('failed',reason)
     stop()
     native()
   }
   let frame
   function fit(){
     if(!valid()||!app||!actor||!box.clientWidth||!box.clientHeight)return
     const x=Number.isFinite(data.x)?data.x:280
     mgLayout45(box,app,actor,null,0,{shift:x*100/box.clientWidth-50})
     if(Number.isFinite(frame.posY))actor.position.y+=frame.posY
   }
   try{
     const res=await advLoad('/magica/resource/scenario/json/oneShot/'+key+'.json')
     if(!valid())return
     if(!res.ok)return fallback('script')
     const story=(await res.json())?.story,rows=story?.group_1
     if(!valid())return
     // Multi-actor or timed scenes belong to the original story player.
     if(!Array.isArray(rows)||rows.length!==1||Object.keys(story).length!==1||
        !Array.isArray(rows[0]?.chara)||rows[0].chara.length!==1)return fallback()
     frame=rows[0].chara[0]
     if(!/^\d{6}$/.test(String(frame?.id))||frame.voice)return fallback()
     id=String(frame.id)
     const old=stock.has(id),poses=old&&nativePoses[id]
     const face=frame.face&&/^mtn_ex_(\d{3})\.exp\.json$/.exec(frame.face)
     if(old){
       if(!poses)return fallback()
       const hasFace=!frame.face||face&&poses[0].includes(Number(face[1]))
       const hasMotion=!Number.isInteger(frame.motion)||poses[1].includes(frame.motion)
       if(hasFace&&hasMotion)return fallback()
     }
     actor=await homeModel38(id,urls,valid)
     if(!valid())return
     if(!actor)return fallback('model')
     const selected=lookup(actor.internalModel.settings.json.FileReferences,frame)
     // If neither format has a complete pose, leave native actors on CN.
     // A v4-only actor still has its own idle and all available expressions.
     if(old&&frame.face&&!(selected.face>=0))return fallback('face')
     if(old&&Number.isInteger(frame.motion)&&selected.i<0)return fallback('motion')
     loading=false
     box=document.createElement('div')
     box.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden'
     root.prepend(box)
     app=new PIXI.Application({backgroundAlpha:0,resolution:Math.min(1.5,window.devicePixelRatio||1),autoDensity:true,antialias:true})
     app.view.style.position='absolute'
     box.append(app.view)
     actor.anchor.set(.5,0)
     app.stage.addChild(actor)
     window.addEventListener('resize',fit)
     if(window.ResizeObserver){observer=new ResizeObserver(fit);observer.observe(box)}
     fit()
     pose(actor,frame,selected,kind=>report('failed',kind))
     report('loaded','v4')
   }catch{fallback(id?'model':'script')}
   finally{
     // Model loading may resolve after endL2d or another start on the
     // same route. Its URLs, actor and native fallback are session-local.
     if(!valid()){
       if(active===session)stop()
       if(loading)release()
     }
   }
 }
 return {open,stop}
})()
