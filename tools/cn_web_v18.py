"""Stage only a fresh web copy. Keep the existing player and its completion owner."""
import json
from pathlib import Path
from cn_web_v17 import stage as previous_stage, once

INTRO = '103401-1_iTr7I'


def patch(js):
    def change(old, new):
        nonlocal js
        js = once(js, old, new)

    change('async function showStory(info){', '''/* MG18_STORY */
async function showStory(info){
 try{return await renderStory18(info)}
 catch(e){
  window.__mgStory18?.('failed',info?.storyId)
  const panel=document.getElementById('magiaStory')
  if(panel)panel.remove()
  window.iosGame?.notice('剧情初始化失败，请重新进入')
 }
}
async function renderStory18(info){''')
    change('document.body.append(panel)\n window.homeVoiceStop', '''document.body.append(panel)
 window.__mgStory18?.('mounted',id)
 window.homeVoiceStop''')
    change("function failed(msg){\n  halt()", """function failed(msg){
  window.__mgStory18?.('failed',id)
  halt()""")
    change("try{groups=await scenario(id)}", """try{
  groups=await scenario(id)
  if(!groups?.group_1?.length)throw Error('剧情内容缺失')
  window.__mgStory18?.('loaded',id,groups.group_1.length)
 }""")
    change("if(id==='103401-1_iTr7I')groups={group_1:window.magiaIntro}",
           """if(id==='103401-1_iTr7I'){
   groups={group_1:window.magiaIntro}
   window.__mgStory18?.('fallback',id,groups.group_1?.length)
  }""")
    change("if(!closed)draw()\n}", """if(!closed){draw();if(mode==='line')window.__mgStory18?.('drawn',id)}
}""")
    change("  window.nativeCallback(result)\n }", """  window.__mgStory18?.(saved?'saved':skip?'skip':'finish',id)
  if(id!=='103401-1_iTr7I'||saved)return window.nativeCallback(result)
  window.__mgIntroResult18=result
  try{window.nativeCallback(result)}finally{delete window.__mgIntroResult18}
 }""")
    change("if(mode!=='error')return finish(true)", """if(mode!=='error')return finish(true)
    if(id==='103401-1_iTr7I'){
     if(closed)return
     closed=true;halt();stage.destroy();panel.remove()
     advIndex=null
     return showStory(info)
    }""")
    change("q('.exit').textContent='返回'", "q('.exit').textContent=id==='103401-1_iTr7I'?'重试':'返回'")
    change("if(!await ready('4'))return null", """if(!await ready('4')){
   if(!/^[a-zA-Z0-9_-]+[.](jpg|png)$/.test(name))return null
   const r=await advLoad('/magica/resource/image_native/bg/story/'+name)
   return valid()&&r.ok?r.blob():null
  }""")
    change('if(!file&&!installed)return null', """if(!file&&!installed){
   const row=(await index()).entries[id]
   if(!row)return null
   const [,,size,digest,png]=row
   const raw=await native('picture',{size})
   if(!raw)return null
   const buf=Uint8Array.from(atob(raw),c=>c.charCodeAt(0))
   if(buf.length!==size||await hash(buf)!==digest)return null
   return new Blob([buf],{type:png?'image/png':'image/jpeg'})
  }""")
    change("const mgStagePacks=(()=>{", """const looseModels18=new Set()
const mgStagePacks=(()=>{""")
    change("if(!entry||!await ready('5'))return null", """const loose=looseModels18.has(id)
  if(!entry||(!loose&&!await ready('5')))return null""")
    change("const b=await blob('5',range,name.endsWith", """let b
    if(loose){
     if(!/^[a-zA-Z0-9_./-]+$/.test(name)||name.includes('..')||name.startsWith('/'))throw Error('模型路径无效')
     const r=await advLoad('/magica/resource/image_native/live2d_v4/'+id+'/'+name)
     if(!r.ok)throw Error('模型文件缺失')
     b=await r.blob()
     if(!b.size)throw Error('模型文件为空')
     if(name.endsWith('.moc3')&&await b.slice(0,4).text()!=='MOC3')throw Error('模型格式错误')
     if(name.endsWith('.json'))JSON.parse(await b.text())
    }else b=await blob('5',range,name.endsWith""")
    change("const expansion=mgStagePacks.ready('5').then(ok=>expanded=ok)", """const expansion=mgStagePacks.ready('5').then(async ok=>{
   expanded=ok
   if(!ok)try{
    const ids=await window.webkit.messageHandlers.magiaPacks.postMessage({key:'5',op:'models'})
    for(const id of ids)if(/^\\d{6}$/.test(id))looseModels18.add(id)
    window.__mgStory18?.('models','',looseModels18.size)
   }catch{}
   return expanded
 })""")
    change('m=>m[2]||expanded)', 'm=>m[2]||expanded||looseModels18.has(m[0]))')
    change('if(expanded&&gameModel)restore()', 'if((expanded||looseModels18.size)&&gameModel)restore()')
    change('window.homeCharacter=info=>{', """window.homeCharacter=info=>{
   window.__mgStory18?.('requested',info.id)""")
    change("host.dataset.render='live'\n   }catch(e){console.warn('Live2D'", """host.dataset.render='live'
     window.__mgStory18?.('live',id)
   }catch(e){if(request===seq)window.__mgStory18?.('portrait',id);console.warn('Live2D'""")
    change(" async function mount(id){\n   const target=document.querySelector('#MyPage .live2dArea')", """ let waitForHome18,waitTimer18
 async function mount(id){
   const target=document.querySelector('#MyPage .live2dArea')
   if(id&&!target&&gameModel){
    if(!waitForHome18){
     const stop=()=>{waitForHome18?.disconnect();waitForHome18=null;clearTimeout(waitTimer18)}
     waitForHome18=new MutationObserver(()=>{
      if(document.querySelector('#MyPage .live2dArea')){stop();restore()}
     })
     waitForHome18.observe(document.body,{childList:true,subtree:true})
     waitTimer18=setTimeout(stop,15000)
    }
    return
   }""")
    return js


def stage(root):
    previous_stage(root)
    base = Path(root)/'www'/'magica'
    index = json.loads((base/'adv/index.json').read_text(encoding='utf8'))
    chunk = str(index[INTRO])
    if not chunk.isdecimal() or not json.loads((base/'adv'/(chunk+'.json')).read_text(encoding='utf8'))[INTRO]['group_1']:
        raise ValueError('Missing Puella Historia prologue')
    entry = base/'entry.js'
    entry.write_text(patch(entry.read_text(encoding='utf8')),encoding='utf8')
    # base.js forwards the same object synchronously through #commandDiv.
    common = base/'js/_common/backboneCommon.js'
    hook = 'var n=function(){l("#commandDiv").on("nativeCallback",function(){l("#commandDiv").off();c.setWebView(!0);g()'
    common.write_text(once(common.read_text(encoding='utf8'),hook,hook.replace(
        'function(){l("#commandDiv").off();',
        'function(event,result){if(e==="103401-1_iTr7I"&&(!result||result!==window.__mgIntroResult18))return;l("#commandDiv").off();'
    )),encoding='utf8')
    top = base/'js/quest/puellaHistoria/Top.js'
    success = 'localStorage.setItem("watchPuellaHistoriaPrologue","true");window.rememberIntro?.();location.hash="#/MyPage";'
    top.write_text(once(top.read_text(encoding='utf8'),success,
        'if(!window.__mgIntroResult18)return;try{'+success.split(';')[0]+';}catch{}try{window.rememberIntro?.()}catch{}'
        'location.hash="#/MyPage";window.__mgStory18?.("home","'+INTRO+'");'),encoding='utf8')
