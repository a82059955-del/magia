# SPDX-License-Identifier: GPL-3.0-only
"""Route Web Cubism actors through the CN scene placement and cue controls."""
from pathlib import Path
from cn_web_v17 import once


def _home_portrait7114(source):
    """Keep the fallback card separate from the game's own background."""
    def replace(before, after):
        nonlocal source
        source = once(source, before, after)

    # Loading a second picture, handing off to CN or restoring a GL context
    # can all reuse the same live2dArea. Remove only our own image node.
    replace(" function portrait(){", """ let portraitImage7114
 function clearPortrait7114(){
   const image=portraitImage7114
   if(!image)return
   portraitImage7114=null
   image.onload=image.onerror=null
   image.remove()
 }
 function portrait(){
   clearPortrait7114()""")
    replace("""   probe.onload=()=>{if(validPortrait())target.style.background='center / contain no-repeat url("'+probe.src+'")'}""",
            """   portraitImage7114=probe
   probe.alt=''
   probe.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;z-index:1'
   probe.onload=()=>{if(portraitImage7114===probe&&validPortrait())target.prepend(probe)}""")
    replace("   target.style.background='none'\n   probe.src=", "   probe.src=")
    replace("   const request=++seq\n   observer?.disconnect()",
            "   const request=++seq\n   clearPortrait7114()\n   observer?.disconnect()")
    replace("           ++seq;pending=null;observer?.disconnect()",
            "           ++seq;pending=null;clearPortrait7114();observer?.disconnect()")
    replace(" window.mgStoryStart21=()=>{", " window.mgStoryStart21=()=>{\n   clearPortrait7114()")
    replace("     host.style.background='none'\n     host.dataset.render='live'",
            "     clearPortrait7114()\n     host.dataset.render='live'")
    # Keep the fallback until the restored renderer has drawn this actor.
    replace("         host.style.background='none';host.dataset.render='live'\n", "")
    replace("     if(reported54!==seq||retry){",
            """     if(target.dataset.render==='portrait'){
       clearPortrait7114()
       target.dataset.render='live'
     }
     if(reported54!==seq||retry){""")
    return source


def stage_actors7113(web):
    path = web / 'entry.js'
    source = _home_portrait7114(path.read_text(encoding='utf8'))

    def replace(before, after):
        nonlocal source
        source = once(source, before, after)

    # The story renderer already embeds this source in its JSContext.
    # Include just the pure camera calculation on the WebKit side.
    sampler = Path(__file__).resolve().parents[1] / 'original/cn-offline/MagiaStoryModel719.js'
    js = sampler.read_text(encoding='utf8')
    camera = js[js.index('function mgFrame7113('):]
    anchor = 'const mgBounds45=new WeakMap()'
    replace(anchor, anchor + '\n' + camera)

    # A 311 carries stage coordinates. The similarly shaped 481 carries the
    # touch position, which must never be used to reposition the character.
    replace("let partner=null,partnerUrls=[],wanted='',offset=-60",
            "let partner=null,partnerUrls=[],wanted='',placement7113={}")
    replace("mgLayout45(host,engine,actor,partner,offset,mgTalk.pref)",
            """const sameCast=!!partner===!!placement7113.subId
   mgLayout45(host,engine,actor,partner,sameCast?placement7113:{},mgTalk.pref)""")
    replace("""   const incoming=String(info.id)
   if(/^\\d{6}$/.test(info.subId)&&String(info.subId)!==incoming){
    pairs.set(incoming,String(info.subId))
    offset=Number(info.subX)||-60
   }else if(!pairs.has(incoming))offset=-60""",
            """   const incoming=String(info.id)
   const paired=/^\\d{6}$/.test(info.subId)&&String(info.subId)!==incoming
   if(paired)pairs.set(incoming,String(info.subId))
   // The portrait viewer can send (0,0) to request its default center.
   placement7113=info.isPortrait&&info.x===0?{subId:info.subId}:info""")
    # Only the collection owns this panel. The other ADV caller uses
    # original script slots, separate from its card fallback.
    replace("   panel.offsets99=pair?(full?[.38,.62]:[.15,.36]):[full?.5:.26]",
            """   const w=host.clientWidth
   panel.placement7113={...data,subId:pair?data.subId:null,x:Number.isFinite(data.x)?data.x:
     full?w/2+(pair?180:0):pair?400:250}
   panel.offsets99=[(panel.placement7113.x-(pair?296:0))/w]""")
    replace("""   r.actor.scale.set(h*1.76/r.actor.internalModel.height)
   r.actor.position.set(w*(panel.offsets99||[.265,.5,.735])[r.slot],-h*.065)""",
            """   const info=panel.placement7113
   const [x,y]=info?mgPosition7113(info,!!info.subId,r.slot,w/2,h/2):
     [w/2+(r.slot-1)*296,h/2]
   mgPlace7113(r.actor,w,h,x,y)""")
    replace("  a.alpha=focus==null||focus===r.slot?1:.79",
            """  a.alpha=panel.placement7113||focus==null||focus===r.slot?1:.79
  if(r.controls7113)mgCharacter38.controls7113(a,r.controls7113)""")
    replace("   r.actor.anchor.set(.5,0);app.stage.addChild(r.actor);fit();pose(r)",
            """   r.actor.anchor.set(.5,0)
   if(panel.placement7113&&r.slot===1)app.stage.addChildAt(r.actor,0)
   else app.stage.addChild(r.actor)
   fit();pose(r)""")
    replace("  for(const [slot,id,face,motion] of cast){",
            "  for(const [slot,id,face,motion,controls7113] of cast){")
    replace("Object.assign(r,{slot,face,motion});pose(r)",
            "Object.assign(r,{slot,face,motion,controls7113});pose(r)")
    replace("const rec={slot,id,face,motion,remote:false,urls:[]}",
            "const rec={slot,id,face,motion,controls7113,remote:false,urls:[]}")
    replace("   const role=s.cast.find(x=>x[1].slice(0,4)===key.slice(8,12))||s.cast.find(x=>x[1]===String(id))",
            """   const bank=s.cast.filter(x=>x[1].slice(0,4)===key.slice(8,12))
   const role=bank.find(x=>x[1]===String(id))||bank[0]""")
    replace("     s.stage.draw([s.cast,[]],target50[0])",
            """     // A timed row can change just lipSynch. Keep the last state
     // even if the atlas is still loading, without replaying prior motions.
     target50[4]={...(target50[4]?.playback7113===frame.playback7113?target50[4]:{}),...frame}
     s.stage.draw([s.cast,[]],null)""")
    replace("   if(!line||(!line[1]&&line[2]==null))return",
            "   if(s.cast.length>1||!line||(!line[1]&&line[2]==null))return")
    path.write_text(source, encoding='utf8')

    # The standalone resource viewer has its own Pixi application and
    # explicitly lets the user switch between portrait and full body.
    # Keep this choice separate from CharaCollection's fullscreen voices.
    helpers = source[source.index('async function mgLoad44('):source.index('function mgLayout45(')]
    path = web / 'collection.js'
    source = path.read_text(encoding='utf8')
    replace('function layout(){', 'const advLoad=window.fetch.bind(window)\n' + helpers + 'function layout(){')
    replace("const next=await PIXI.live2d.Live2DModel.from(src,{autoInteract:false,motionPreload:'IDLE'})",
            "const next=await mgLoad44(src,{autoInteract:false,motionPreload:'IDLE'})")
    replace("""  actor.scale.set(h*(full?.76:1.60)*mgTalk.pref.scale/100/actor.internalModel.height)
  actor.position.set(w*(.5+mgTalk.pref.shift/100),full?0:-h*.05)""",
            """  if(!w||!h)return
  const x=w*(.5+(Number(mgTalk.pref.shift)||0)/100)
  const zoom=(Number(mgTalk.pref.scale)||100)/100
  if(!full){
    const m=actor.internalModel
    const frame=mgFrame7113(1024,576,m.width,m.height,mgMeasure45(actor),
      actor.params7113,m.settings.json.HitAreas?.length,zoom)
    if(!frame)return
    actor.scale.set(frame.scale*h/576)
    actor.position.set(x,h/2+frame.top*h/576)
  }else{
    const b=mgMeasure45(actor)
    const scale=Math.min(w/(b.right-b.left),h/(b.bottom-b.top))*.95*zoom
    actor.scale.set(scale)
    actor.position.set(x-(b.left+b.right)*scale/2,h/2-(b.top+b.bottom)*scale/2)
  }""")
    path.write_text(source, encoding='utf8')
