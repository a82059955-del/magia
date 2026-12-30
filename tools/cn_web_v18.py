"""Strip the legacy reader before staging the native command bridge."""
from pathlib import Path
from cn_web_v17 import stage as previous_stage, once



def patch(js):
    def change(old, new):
        nonlocal js
        js = once(js, old, new)

    def strip(start, end):
        nonlocal js
        i=js.index(start)
        js=js[:i]+js[js.index(end,i+len(start)):]
    strip('let advIndex,advAliases',';(function(){\n const rows=')
    strip(';(()=>{\n const replay=()=>location.hash.split','// Keep settings scoped')
    change('window.mgReading.command(c)||','')
    strip("  if(c.startsWith('game:261,')","  if(c==='game:520,configCallback')")
    change("     const cache=new Map()\n     for(const id of ids.split(',')){","     for(const id of ids.split(',')){")
    change("       const data=await scenario(id,cache)\n       if(!Array.isArray(data?.group_1)||!data.group_1.length)throw Error('empty')",
           """       const ready=await window.webkit.messageHandlers.magiaPacks.postMessage({key:'31',op:'story',id})
       if(ready!==true&&ready!==1)throw Error('empty')""")
    # QuestStoryOnly installs a temporary history stack before checking admission.
    # Never leave a failed admission on the way back from Scene0Top.
    change("""     app.androidKeyStop=false
     window.iosGame.notice('缺少 Scene 0 剧情 '+current+'，未提交本次入场请求')
     location.href='#/Scene0Top'""","""     app.androidKeyStop=false
     app.androidKeyForceStop=false
     app.historyArr=['MyPage']
     app.questStoryOnlyModel=null
     app.tapBlock(false)
     window.iosGame.notice('Scene 0 剧情检查未通过 '+current+'，未提交本次入场请求')
     location.replace('#/Scene0Top')""")
    js=js.replace("!document.getElementById('magiaStory') && ","").replace("||document.getElementById('magiaStory')","")
    change('function gameCommand(c){',"""function gameCommand(c){
  /* MG31_NATIVE_STORY */
  if(typeof c==='string'&&/^game:(26[1-4](?:,|$)|27,saveDataCallback$)/.test(c)){
    if(c.startsWith('game:26'))window.mgStoryStart21?.()
    if(window.__mgDisplay20?.(c)===true)return true
    if(c.startsWith('game:26'))window.gameCommand('game:400,true')
    return false
  }""")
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
    change("if(!entry||!await ready('5'))return null", """if(!entry||!valid())return null
  // A partial loose import must not mask a complete indexed archive.
  const packed=await ready('5').catch(()=>false)
  const loose=!packed&&looseModels18.has(id)
  if(!valid()||(!packed&&!loose))return null""")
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
    entry = base/'entry.js'
    entry.write_text(patch(entry.read_text(encoding='utf8')),encoding='utf8')

