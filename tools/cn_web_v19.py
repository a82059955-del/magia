"""Use the CN client's existing WK sound commands. No extra codec or player."""
from pathlib import Path
from cn_web_v18 import stage as previous_stage
from cn_web_v17 import once


def between(text, start, end, replacement=''):
    if text.count(start)!=1:
        raise ValueError('V19 unexpected anchor '+start[:48])
    a=text.index(start)
    return text[:a]+replacement+text[text.index(end,a+len(start)):]


def entry(s):
    s=once(s,'if(!window.webkit.messageHandlers.magiaSaves)window.webkit.messageHandlers.gameCommand={postMessage:gameCommand}',
           'if(!window.webkit.messageHandlers.gameCommand)window.webkit.messageHandlers.gameCommand={postMessage:gameCommand}')
    s=once(s,"  if(typeof c==='string'&&/^game:10[0-4](?:,|$)/.test(c))window.mgMusic?.command(c)",r"""  /* MG19_CN_AUDIO */
  if(typeof c==='string'&&/^game:(?:10[0-3]|11[01]|13[01])(?:,|$)/.test(c)){
    if(window.__mgSound19?.(c))return
    if(c.startsWith('game:10'))window.mgMusic?.command(c)
    return
  }
  if(typeof c==='string'&&/^game:1[12]4,/.test(c))window.__mgSound19?.(c)
  if(c==='game:121'){window.mgVoice?.stop();window.homeVoiceStop?.();return}
  if(typeof c==='string'&&c.startsWith('game:120,')){
    const cue=c.slice(9)
    if(location.hash.split('?')[0]==='#/MyPage'&&/^vo_char_/.test(cue)){
      const previous=window.mgVoice?.inspect().serial
      window.homeVoice?.(cue,'direct')
      if(window.mgVoice?.inspect().serial!==previous)return
    }
    window.mgVoice?.play(cue,'direct')
    return
  }""")
    s=once(s,"if(c==='game:121'||c==='game:312')","if(c==='game:312')")
    s=once(s,"  if(c.startsWith('game:120,'))return window.homeVoice?.(c.slice(9),'direct')\n",'')
    # Keep the automatically resolved images. Remove the in-story ZIP importer.
    s=once(s,'<input hidden class="zip" type="file"><button hidden class="pics"></button>','')
    s=between(s," const picker=panel.querySelector('.zip'),btn=panel.querySelector('.pics')",
              " function clearImages(){")
    s=between(s,"     else btn.textContent='载入插图'","   },70)","    }catch{}\n")
    s=between(s," function character(id){\n   if(!/^\\d+$/.test(String(id)))return",
              ' function command(c){\n   if(c.startsWith("game:481,")',
              " function update(){close();window.mgVoice?.stop();setTimeout(window.mgArt97.clean,300)}\n")
    s=between(s,' function tap(x){\n   if(!x)return notice',' async function full(img,name,info)')
    s=between(s,' function show(list,i){',' function update(){close();window.mgVoice')
    s=once(s,"gallery,command,character,response","command,response")
    s=s.replace("let view,bar,art,stills=[],retry,chapter='',page=0,urlSet","let view,art,retry,urlSet")
    s=once(s,"['主线章节','扭蛋','角色列表'].includes(b.textContent)",
           "['主线章节','扭蛋','角色列表','主页','剧情回放','互动设置','游戏原曲'].includes(b.textContent)")
    return s


VOICE=r"""// MG19_CN_AUDIO. The native command has no playback-completion reply.
;(()=>{
 let owner='',current='',state='idle',serial=0
 const send=c=>window.__mgSound19?.(c)===true
 function stop(scope){
  if(typeof scope==='string'&&scope!==owner)return
  if(current||scope===undefined)send('game:121')
  owner='';current='';state='idle'
 }
 function play(keys,scope='',report){
  const cues=[...new Set([].concat(keys||[]).filter(k=>typeof k==='string'&&/^(?:fullvoice\/section_(?:event_)?\d+\/)?vo_[A-Za-z0-9_-]+$/.test(k)))]
  if(current)stop()
  if(!cues.length||document.hidden||/(?:^|;\s*)mg99_voice=0(?:;|$)/.test(document.cookie))return
  owner=scope
  const sent=cues.filter(cue=>send('game:120,'+cue))
  const ok=sent.length>0
  if(ok)serial++
  current=sent[0]||''
  state=ok?'sent':'unavailable'
  report?.(ok?'':'语音接口不可用')
 }
 window.addEventListener('pagehide',()=>stop())
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 window.mgVoice={play,stop,inspect:()=>({state,current,serial}),lastStatus:()=>state,has:id=>!!window.mgVoiceIndex?.cues?.[id]}
})()
"""


def stage(root):
    previous_stage(root)
    base=Path(root)/'www'/'magica'
    page=base/'entry.js'
    page.write_text(entry(page.read_text(encoding='utf8')),encoding='utf8')
    music=base/'music/player.js'
    s=music.read_text(encoding='utf8')
    if s.count('window.mgMusic={setVolume,mount,command,')!=1:
        s=once(s,'window.mgMusic={mount,command,','window.mgMusic={mount,setVolume,command,')
    s=once(s,"  if(save)document.cookie=cookie+volume",
           "  if(save)window.__mgSound19?.('game:104,'+volume/100)\n  if(save)document.cookie=cookie+volume")
    music.write_text(s,encoding='utf8')
    talk=base/'talk/talk.js'
    t=talk.read_text(encoding='utf8')
    t=between(t," const linked=keys.filter(k=>window.mgVoiceIndex.cues[k])", " get('total').textContent", " get('hint').hidden=true\n")
    t=once(t,"(window.mgVoiceIndex.cues[k]?'':'缺少资源 · ')+k.slice(8)", "k.slice(8)")
    talk.write_text(t,encoding='utf8')
    voice=base/'talk/voice.js'
    if "window.mgVoice={play,stop" not in voice.read_text(encoding='utf8'):
        raise ValueError('Review voice interface')
    voice.write_text(VOICE,encoding='utf8')
