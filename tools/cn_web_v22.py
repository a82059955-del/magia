"""CN 2.2.1 web compatibility. Apply only to the staged copy."""
from pathlib import Path
from cn_web_v17 import once
from cn_session32 import API, GUARD, MENU
from cn_web_v21 import stage as previous, between, DRAW

DRAW22=between(DRAW,'b.setWebView(!1);','if(!done)timer=',r'''var sent=false;
function start22(ready){
 if(done)return;
 clearTimeout(timer);
 if(location.href!==page)return cancel();
 if(ready!==1)return finish(true);
 b.setWebView(!1);
 try{sent=window.gameCommand("game:231,"+JSON.stringify(a.gachaResultJson))===true}catch(_){}
 ''')+'''
}
timer=setTimeout(function(){finish(true)},6000);
try{
 window.webkit.messageHandlers.magiaPacks.postMessage({key:"22",op:"gacha"})
 .then(start22,function(){finish(true)})
}catch(_){finish(true)}'''
DRAW22=DRAW22.replace('mg21_draw','mg22_draw').replace('if(fallback)b.', 'if(fallback&&sent)b.').replace('cleanup();b.end','cleanup();if(sent)b.end')

MOVIE=r""" // CN registers pushSceneMovie (351) but no 353.
 if(c.startsWith('game:353,'))c='game:351,'+c.slice(9)
 const opening=c==='game:351,resource/movie/other/op_movie3.usm'
 const sent=window.__mgDisplay20?.(c)===true
 if(!done)timer=setTimeout(recover,sent?240000:0)
 if(opening&&sent&&!done){
   let misses=0
   const check=async()=>{
     if(done||location.href!==page)return
     let visible
     try{visible=await window.webkit.messageHandlers.magiaPacks.postMessage({key:'22',op:'movie'})}
     catch{return}
     if(done||location.href!==page||visible!==0)return
     if(++misses===2)return recover()
     probe=setTimeout(check,3000)
   }
   probe=setTimeout(check,4000)
 }
"""

def stage(root):
    previous(root)
    base=Path(root)/'www'/'magica'
    def patch(path,old,new):
        p=base/path
        p.write_text(once(p.read_text(encoding='utf8'),old,new),encoding='utf8')
    patch('js/gacha/GachaAnimation.js',DRAW,DRAW22)
    p=base/'entry.js'
    s=once(p.read_text(encoding='utf8'),'MG21_MEDIA','MG22_MEDIA')
    s=once(s,' let done=false,timer\n function release(){\n   clearTimeout(timer);done=true',
           ' let done=false,timer,probe\n function release(){\n   clearTimeout(probe);clearTimeout(timer);done=true')
    s=between(s,' const sent=window.__mgDisplay20?.(c)===true',' return true\n}',MOVIE)
    p.write_text(s,encoding='utf8')
    # An already open chapter with a single playable section has no visible
    # chapter heading to tap if the keyframe never runs in WKWebView.
    patch('js/view/quest/QuestChapterListPartsView.js','this.sectionList.appendChild(g)',
        '''this.sectionList.appendChild(g);
if(21===Number(this.model.chapterId)&&this.el.classList.contains("open")){
 var list22=this.sectionList,chapter22=this.el;
 setTimeout(function(){
  if(!chapter22.isConnected||!chapter22.classList.contains("open")||!list22.querySelector("li.section:not(.off)"))return;
  if(getComputedStyle(list22).opacity==="0"){
   list22.style.setProperty("animation","none","important");
   list22.style.setProperty("opacity","1","important")
  }
 },650)
}''')
    patch('talk/talk.js','function show(line){','function show(line,key22){')
    patch('talk/talk.js','if(pref.sub)show(phrase)','if(pref.sub)show(phrase,k)')
    patch('talk/talk.js',' timer=setTimeout(()=>el.remove(),duration)',""" const started=performance.now()
 const home=!gallery&&key22&&window.mgVoice?.inspect?.().current===key22
 timer=setTimeout(()=>el.remove(),home?Math.max(9500,line.length*265):duration)
 if(home)Promise.resolve().then(()=>window.webkit.messageHandlers.magiaPacks.postMessage(
   {key:'22',op:'duration',cue:key22})).then(ms=>{
   if(!el.isConnected||cue?.voice!==key22||!(ms>0&&ms<=180000))return
   clearTimeout(timer)
   timer=setTimeout(()=>el.remove(),Math.max(0,Math.max(duration,ms+650)-(performance.now()-started)))
 }).catch(()=>{})""")
    # Never advance CREATED to LOTTERY merely because the app relaunched.
    # Keep session validation and the original cancellation/abandon transactions.
    p=base/'entry.js'
    s=once(p.read_text(encoding='utf8'),' function present(request,home=false){',
        ' /* MG22_RECOVERY */\n'+MENU+' function present(request,home=false,resume=false){')
    s=once(s,"   if(home&&(!row||page()!=='MyPage'))return",
        """   if(home&&!row&&!issue&&page()==='MyPage'&&window.__mgOfferResult48?.())return
   if(home&&((!row&&!issue)||page()!=='MyPage'))return""")
    s=once(s," if(!issue&&row&&!row.scene0StoryOnly&&window.mgQuestRuntime&&window.mgQuestRunner&&typeof window.resolveNativeBattle==='function'){",
        """ const native481=!!window.__mgQuestWK
 const runnable=!native481&&!issue&&match&&row&&(cancel||paid)&&!row.recoveryKind&&!row.scene0StoryOnly&&window.mgQuestRuntime&&
   typeof window.mgQuestRunner==='function'&&typeof window.resolveNativeBattle==='function'
 const mirror=window.iosGame.mirror32?.(row)
 if(home&&!resume&&!issue&&!scene&&(cancel||paid||mirror))
   return recoveryMenu32(row,mirror,runnable)
 const launch32=!!(runnable&&(!home||resume))
 const trace32=phase=>window.__mgStory18?.(phase,'271_battle',Number(row?.questBattleId)||0)
 // The quest web runtime and its recovery UI share the WKWebView hidden by the native handoff.
 if(!home||resume){
   window.gameCommand('game:400,true')
   trace32(launch32?'requested':'fallback')
 }
 if(native481&&!home&&match&&row&&!row.scene0StoryOnly&&!row.recoveryKind&&!row.tutorialPreparation){
   return showBlocked('未能打开原生战斗，已保留当前出击记录。请返回主页继续或取消。')
 }
 if(launch32){""")
    s=once(s,'   window.mgQuestRuntime.open(row,window.mgQuestRunner()).then(()=>{',
        '   Promise.resolve().then(()=>window.mgQuestRuntime.open(row,window.mgQuestRunner())).then(()=>{trace32("finish");')
    s=once(s,"     showBlocked('战斗未完成，已保留存档。'+String(err&&err.message||''))",
        """     trace32('failed')
     if(home&&page()==='MyPage'){
       present(null,true)
       window.iosGame.notice?.('恢复未完成，请重新选择')
     }else showBlocked('战斗未完成，已保留存档。'+String(err&&err.message||''))""")
    s=once(s,"   const check=()=>{if(page()==='MyPage')present(null,true)}",
        """   const check=()=>{
     if(page()!=='MyPage')return
     if(document.readyState==='loading'||!document.body){
       document.addEventListener('DOMContentLoaded',check,{once:true})
       return
     }
     present(null,true)
   }""")
    s=once(s,"   if(cancel)button(scene?'取消剧情准备':'取消出击准备',async()=>{",
           "   if(cancel)button(scene?'取消剧情准备':'放弃准备',async()=>{")
    p.write_text(s,encoding='utf8')
    patch('engine.js','document.close();window.mg97.bind();window.mgQuest101.bind()',
          'document.close();window.mgQuest101.bind();window.mg97.bind()')

    patch('engine.js','function mgAnswer17(info,method,body){',GUARD)
    # Persist only a pointer next to the same save's records. Hydrate via the
    # engine's existing read-only receipt codec, never dispatch result/send again.
    patch('engine.js','cacheResponse:cacheResponse,requestKey:requestKey,makePlan:',
          'restoreResponse48:restoreResponse,cacheResponse:cacheResponse,requestKey:requestKey,makePlan:')
    patch('engine.js',' let reading=saved?JSON.parse(saved).reading||null:null',
          ' let marker48=null,reading=null\n if(saved){const meta=JSON.parse(saved);reading=meta.reading||null;marker48=meta.result48||null}')
    patch('engine.js',' let lastReading=reading',r""" let lastReading=reading
 let lastMarker48=marker48
 let retry48=null,dispatch48=false
 function readResult48(){
   if(!marker48||blocked)return null
   const profile=store.load('progress').profile,rows=profile.battleReceipts
   const last=rows?.[rows.length-1],uid=profile.state.gameUser.userId
   if(profile.battleSession||profile.scene0Session||!last||last.id!==marker48.id||
      uid!==marker48.uid||last.responseVersion!==2)return null
   const row=last.response?.userQuestBattleResultList?.[0]
   if(row?.id!==last.id||row.userId!==uid||row.questBattleId!==marker48.quest||
      !['SUCCESSFUL','FAILED'].includes(row.questBattleStatus))return null
   const body=require('./settlement').restoreResponse48(last,catalog,uid)
   return {id:last.id,quest:row.questBattleId,body:JSON.stringify(body),resumed:true}
 }""")
    patch('engine.js','records:[...data],reading}', 'records:[...data],reading,result48:marker48}')
    patch('engine.js','last===head&&lastReading===reading','last===head&&lastReading===reading&&lastMarker48===marker48')
    patch('engine.js','last=head;lastReading=reading','last=head;lastReading=reading;lastMarker48=marker48')
    # questAPI controls the first flush so the reward and marker land together.
    patch('engine.js','flush().catch(()=>{})\n   return result',
          'if(!dispatch48)flush().catch(()=>{})\n   return result')
    patch('engine.js','window.iosGame={',API+r"""
   readResult48,
   async ackResult48(id){
     if(blocked||!marker48||marker48.id!==id)return
     const old=marker48
     marker48=null
     try{await flush()}catch(e){if(!marker48)marker48=old;throw e}
   },
   async questAPI(path,body,row){
     if(!['/magica/api/quest/native/get','/magica/api/quest/native/result/send'].includes(path))
       throw Error('invalid quest path')
     const {userQuestBattleResultId:id,questBattleId:quest,recoveryEpoch:epoch}=row
     const sending=path.endsWith('/result/send')
     if(blocked)throw Error('正在恢复存档')
     if(sending&&retry48?.id===id){
       const prior=retry48
       if(prior.body!==body||prior.epoch!==epoch||prior.quest!==quest)throw Error('conflicting quest retry')
       await flush()
       if(retry48===prior)retry48=null
       return prior.reply
     }
     const p=requireReservation(id,quest,epoch)
     if(!(canCancelPreparation(p)||ordinaryPaid(p))||p.scene0StoryOnly||p.recoveryKind||p.tutorialPreparation)
       throw Error('invalid quest session')
     const data=JSON.parse(body)
     if(data.userQuestBattleResultId!==id)throw Error('quest mismatch')
     let reply
     dispatch48=sending
     try{reply=session.dispatch('POST',path,body)}finally{dispatch48=false}
     if(sending&&reply.status===200&&reply.body?.resultCode==='success'){
       const result=reply.body.userQuestBattleResultList?.[0]
       if(reply.body.userQuestBattleResultList?.length!==1||result?.id!==id||result.questBattleId!==quest||
          !['SUCCESSFUL','FAILED'].includes(result.questBattleStatus))throw Error('invalid quest receipt')
       marker48={id,quest,uid:result.userId}
       retry48={id,quest,epoch,body,reply}
     }
     await flush()
     if(retry48?.reply===reply)retry48=null
     return reply
   },""")

    patch('engine.js','async function connectStorage(){',
          'async function connectStorage(){\n if(window.__mgIO33)return window.__mgIO33')
    source=(Path(__file__).resolve().parents[1]/'original/cn-offline/MagiaSlots.js').read_text(encoding='utf8')
    patch('engine.js','async function run(){',source+'\nasync function run(){')
    # Prefer the existing 32-part raw bank for large full profiles. Preserve
    # mandatory cleared-history encoding and all CAS/readback checks.
    engine=base/'engine.js'
    text=engine.read_text(encoding='utf8')
    if 'var prepared = typeof nativeJson' in text:
        text=once(text,'var prepared = typeof nativeJson', "var prepared = profile.kind!=='full-unlock' && typeof nativeJson")
    text=once(text,'split(raw,LEGACY_PARTS)',"split(raw,profile.kind==='full-unlock'?MAX_PARTS:LEGACY_PARTS)")
    # Retain the runtime callback in the newer packaging input.
    call='const session=await setupGame(P,S,catalog'
    full=call+',function(runtime){window.mgQuestRuntime=runtime})'
    call=full if full in text else call+')'
    text=once(text,call,'await launchSlots33(P,catalog)\n '+call+'\n bindSession33(session)')
    engine.write_text(text,encoding='utf8')
    patch('engine.js','document.close();window.mgQuest101.bind();window.mg97.bind()',
          'document.close();window.mgQuest101.bind();window.mg97.bind();slotEntry33()')
