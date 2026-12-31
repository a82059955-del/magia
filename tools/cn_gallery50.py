# SPDX-License-Identifier: GPL-3.0-only
"""Expose the 713 reviewed battle recordings through the CN collection view.

Roster and speaker mapping from ProgettoMagius-1 v1.8.9
CNOfflineActivitySimulationTemplates (a90ec975).
"""
import gzip
import hashlib
import json
from pathlib import Path

# Derived from the 1.8.9 gallery roster (字幕：沙漏). Read the actual caption
# from the same staged scenario as the native player; no copied caption table.
OWNERS = (1020, 1021, 1024, 1028, 1031, 1034, 1035, 1036, 1037, 1038,
          1043, 1044, 1045, 1046, 1047, 1048, 1049, 1050, 1051, 1052,
          1053, 1102, 1104, 1106, 1107, 1110, 1112, 1113, 1116, 1118,
          1120, 1121, 1125, 1133, 3900, 4043)
ROSTER = '1b65060ec76983d242e2556f3107671c7d3e7fba83944172a330a3d09d7858bf'
DETAIL = 'js/view/collection/CollectionDetailView.js'


def battle_rows(root):
    physical = Path(__file__).resolve().parents[1]/'original/cn-offline/VoiceKeys43.json.gz'
    with gzip.open(physical) as f:
        recorded = set(json.load(f))
    keys, rows = set(), {}
    for owner in OWNERS:
        model = str(owner)+'00'
        groups = json.loads((root/'talk/general42'/(model+'.json')).read_bytes())['story']
        slots = []
        prefix = 'vo_char_'+str(owner)+'_00_'
        for group in groups.values():
            for frame in group:
                for actor in frame.get('chara', ()):
                    key = actor.get('voice') or ''
                    if not key.startswith(prefix) or not actor.get('textHome'):
                        continue
                    slot = int(key[len(prefix):])
                    # These two Magia sets predate the supplementary roster.
                    if slot < 47 or (owner in (1107, 1118) and 63 <= slot <= 66):
                        continue
                    if str(actor['id']) != model or key not in recorded or key in keys:
                        raise ValueError('Unexpected battle voice '+key)
                    keys.add(key)
                    slots.append(slot)
        rows[owner] = sorted(slots)
    if len(keys) != 713 or hashlib.sha256('\n'.join(sorted(keys)).encode()).hexdigest() != ROSTER:
        raise ValueError('V50 battle voice roster mismatch')
    return rows


HELPERS = r"""
var mgGallery50=__ROWS__;
function mgQuestRows50(view,id){
  var slots=mgGallery50[id];
  if(!slots)return;
  var quest=view.el.querySelector('#charaVoice .commonFrame3.quest');
  if(!quest)return;
  var nums='①②③④⑤⑥⑦⑧⑨⑩',other=0;
  slots.forEach(function(n){
    var key='vo_char_'+id+'_00_'+n;
    if(view.el.querySelector('[data-archive-voice="'+key+'"]'))return;
    var label=n<=50?'选择 Disc'+nums[n-47]:
      n===51?'选择 Connect 目标':n===52?'接受 Connect':
      n<=62?'攻击'+nums[n-53]:n<=66?'Magia'+nums[n-63]:
      ['Doppel','发动 Connect 攻击','接受 Connect 攻击','技能（自身）','技能（我方）',
       '技能（敌方）','受击','濒危受击','阵亡'][n-67];
    if(!label){other++;label='战斗语音'+(nums[other-1]||other);}
    var item=a.doc.createElement('div');
    item.className='commonFrame4 voiceBtn';
    item.dataset.battleCue=key;
    item.textContent=label;
    quest.appendChild(item);
  });
  var credit=a.doc.createElement('p');
  credit.dataset.battleCredit='';
  credit.style.cssText='line-height:1.5;text-align:center';
  credit.textContent='战斗语音字幕：沙漏';
  quest.appendChild(credit);
}
function mgQuestRefresh50(view){
  var visible=cnRarityDefault(view);
  var nodes=view.el.querySelectorAll('#charaVoice [data-battle-cue],#charaVoice [data-battle-credit]');
  for(var i=0;i<nodes.length;i++)nodes[i].style.display=visible?'':'none';
}
"""

CLICK = r"""
var battle50=b.currentTarget.dataset.battleCue;
if(battle50!==undefined){
  var slot50=Number(battle50.split('_').pop());
  if(!cnRarityDefault(this)||!this.el.contains(b.currentTarget)||!mgGallery50[e]||
     mgGallery50[e].indexOf(slot50)<0||battle50!=='vo_char_'+e+'_00_'+slot50)return;
  f=battle50;
}
// Command 481 reuses the visible actor. Reopen via 311 when the speaker
// changes. Keep the selected outfit and the original shared audio bank.
var speaker50=cnRarityDefault(this)&&String(e)==='1042'&&/^vo_char_1042_00_/.test(f)
  ? ({'03':'02','04':'01','07':'04','09':'01','10':'02','11':'03'})[f.slice(16)] : null;
var resume50=mgSharedCast50;
cnCollectionStopVoiceV1();
mgSharedCast50=!!speaker50&&!this.voiceFullScreen;
var c=!1;
"""


def stage_gallery50(root):
    root = Path(root)
    rows = battle_rows(root)
    path = root/DETAIL
    src = path.read_text(encoding='utf8')
    def patch(before, after):
        nonlocal src
        if src.count(before) != 1:
            raise ValueError('Unexpected '+path.name+' template near '+before[:55])
        src = src.replace(before, after)
    marker = 'function cnRarityRefresh(view){'
    patch(marker, HELPERS.replace('__ROWS__', json.dumps(rows, separators=(',', ':'))) +
          marker+'\n  mgQuestRefresh50(view);')
    marker = 'cnArchiveAppend(this,model.charaId);'
    patch(marker, marker+'mgQuestRows50(this,model.charaId);')
    marker = 'function cnCollectionStopVoiceV1(){'
    patch(marker, 'var mgSharedCast50=false;\n'+marker+'mgSharedCast50=false;')
    patch('cnCollectionStopVoiceV1();var c=!1;', CLICK)
    patch('var k=function(b,e,f){if(!e)', 'var k=function(b,e,f,opening50){if(!e&&!opening50)')
    patch('c.type=1,c.key="idle",d.endL2d()', 'c.type=opening50?0:1,c.key=opening50||"idle",d.endL2d()')
    patch('b.id=String(e+this.live2dId),b.key=g?', 'b.id=String(e+(speaker50||this.live2dId)),b.key=g?')
    patch('g?d.startVoice(f):(c={},c.id=String(e+this.live2dId)',
          'g?d.startVoice(f):(speaker50||resume50)?k(this.model.toJSON(),null,speaker50||"00",f):'
          '(c={},c.id=String(e+this.live2dId)')
    path.write_text(src, encoding='utf8')
    path = root/'entry.js'
    src = path.read_text(encoding='utf8')
    patch("mgTalk.attach({actor:()=>actor?.outfit===active?actor:null,",
          "mgTalk.attach({partner:()=>partner,actor:()=>actor?.outfit===active?actor:null,")
    patch("mgCharacter38.homeMotion(event.voice,actor,active,mgTalk.pref.sub)",
          "mgCharacter38.homeMotion(event.voice,actor,active,mgTalk.pref.sub,partner)")
    patch("mgCharacter38.homeMotion(voice,partner,partner.outfit,mgTalk.pref.sub)",
          "mgCharacter38.homeMotion(voice,partner,partner.outfit,mgTalk.pref.sub,actor)")
    patch("mgCharacter38.animate(key,role[1],frame=>{", "mgCharacter38.animate(key,role[1],frame=>{\n"
          "     const target50=s.cast.find(x=>x[1]===String(frame.id))||role")
    patch("if(face)role[2]=Number(face[1])\n     if(Number.isInteger(frame.motion))role[3]=frame.motion\n"
          "     s.stage.draw([s.cast,[]],role[0])\n   })",
          "if(face)target50[2]=Number(face[1])\n     if(Number.isInteger(frame.motion))target50[3]=frame.motion\n"
          "     s.stage.draw([s.cast,[]],target50[0])\n   },true,s.cast.map(row=>row[1]))")
    # Pixi Applications have independent WebGL contexts, but the shipped
    # Cubism renderer has a single shader owner. A cached actor can have the
    # right outfit and a visible canvas and still point at the last scene's GL.
    patch("if((expanded||looseModels18.size)&&gameModel)restore()",
          "if((expanded||looseModels18.size)&&gameModel&&location.hash.split('?')[0]==='#/MyPage')restore()")
    patch("if(!inHome()||!actor||!engine||actor.outfit!==active){restore();return}",
          "if(!inHome()||!target.dataset.render||!actor||!engine||actor.outfit!==active){restore();return}")
    patch(" let gameModel=''", """ let gameModel='',returnModel551='',returnTimer551,recovered551=false
 function cancelReturn551(){
   clearTimeout(returnTimer551)
   returnModel551=''
 }
 function pauseHome551(){
   clearTimeout(homeTimer25);pending=null;engine?.stop()
   // Live2D uses Ticker.shared, not the application ticker.
   if(actor)actor.autoUpdate=false
   if(partner)partner.autoUpdate=false
 }
 function resumeActors551(){
   for(const item of [actor,partner])if(item&&!item.autoUpdate)item.autoUpdate=true
 }
 function leaveForGallery551(){
   if(gameModel)returnModel551=gameModel
   gameModel=''
   waitForHome18?.disconnect();waitForHome18=null;clearTimeout(waitTimer18)
   pauseHome551()
   window.mgVoice?.stop('talk')
   if(host||actor||partner)window.mgStoryStart21?.()
 }
 function requestHome551(){
   // Let MyPage's 311 select the current primary and partner first. A
   // cached MyPage without a new 311 still needs a bounded fallback.
   if(returnModel551&&!gameModel){
     const ticket=seq
     returnTimer551=setTimeout(()=>{
       if(!returnModel551||gameModel||ticket!==seq||location.hash.split('?')[0]!=='#/MyPage')return
       gameModel=returnModel551;cancelReturn551()
       restore()
     },650)
   }
   requestAnimationFrame(()=>window.mgHomeRefresh23())
 }""")
    patch(" window.mgNativeHome26=()=>{"," window.mgNativeHome26=()=>{\n   cancelReturn551()")
    patch(" window.homeCharacter=info=>{"," window.homeCharacter=info=>{\n   cancelReturn551()")
    patch("if(location.hash.split('?')[0]==='#/BackgroundSet')window.mgStoryStart21?.()\n"
          "   else requestAnimationFrame(()=>window.mgHomeRefresh23())",
          r"""const page50=location.hash.split('?')[0]
   clearTimeout(returnTimer551);recovered551=false
   if(page50==='#/BackgroundSet')window.mgStoryStart21?.()
   else if(page50==='#/MyPage')requestHome551()
   else if(/^#\/(CollectionTop|CharaCollection)(?:\/|$)/.test(page50))leaveForGallery551()
   else if(host){
     pauseHome551()
     window.mgVoice?.stop('talk')
     if(host.dataset.pending==='yes'){
       ++seq;delete host.dataset.pending;delete host.dataset.render
     }
   }""")
    patch("host=null;wanted='';engine.stop();mgTalk.stop()",
          "host=null;wanted='';pauseHome551();mgTalk.stop()")
    patch("if(host&&!host.isConnected){\n           ++seq;pending=null",
          "if(host&&!host.isConnected){\n           ++seq;pending=null;observer?.disconnect()")
    patch("   const target=document.querySelector('#MyPage .live2dArea')\n   if(id&&!target&&gameModel){",
          """   if(!gameModel||location.hash.split('?')[0]!=='#/MyPage')return
   const target=document.querySelector('#MyPage .live2dArea')
   if(id&&!target&&gameModel){""")
    patch("resize();engine?.start()", "resumeActors551();resize();engine?.start()")
    patch("     if(partner)target.dataset.partner=partner.outfit",
          "     resumeActors551()\n     if(partner)target.dataset.partner=partner.outfit")
    patch("   actor.visible=true;actor.alpha=1",
          """   resumeActors551()
   actor.visible=true;actor.alpha=1
   if(partner){partner.visible=true;partner.alpha=1}""")
    patch("   if(engine.renderer.gl?.isContextLost())return retryHome54(retry)",
          """   if(engine.renderer.gl?.isContextLost())return retryHome54(retry)
   const renderer=engine.renderer,gl=renderer.gl
   const shader=window.PIXI?.live2d?.CubismShader_WebGL?.getInstance?.()
   const stale=item=>item&&(item.destroyed||!item.internalModel||item.parent!==engine.stage||
     item.renderable===false||!item.textures?.length||item.textures.some(tex=>!tex?.valid||!tex.baseTexture?.valid)||
     (gl&&shader?.gl&&shader.gl!==gl&&item.glContextID===renderer.CONTEXT_UID))
   if(stale(actor)||stale(partner)){
     if(!recovered551){
       recovered551=true
       window.__mgStory18?.('homeRebind',active,0)
       window.mgStoryStart21()
       restore()
     }else retryHome54(retry)
     return
   }""")
    patch("if(view.isConnected&&rect.width>0&&rect.height>0&&actor.visible&&actor.worldAlpha>0&&",
          """const bound=item=>!item||(item.visible&&item.worldAlpha>0&&(!gl||
     (item.glContextID===renderer.CONTEXT_UID&&(!shader?.gl||shader.gl===gl)&&
      item.textures.every(tex=>tex.baseTexture._glTextures?.[renderer.CONTEXT_UID]?.texture))))
   if(view.isConnected&&rect.width>0&&rect.height>0&&bound(actor)&&bound(partner)&&""")
    patch("if(reported54!==seq||retry)window.__mgStory18?.('homeCanvas',active,Math.round(rect.width))",
          """if(reported54!==seq||retry){
       window.__mgStory18?.('homeBound',active,actor.textures.length+(partner?.textures?.length||0))
       window.__mgStory18?.('homeCanvas',active,Math.round(rect.width))
     }""")
    patch("     reported54=seq", "     reported54=seq;recovered551=false")
    path.write_text(src, encoding='utf8')
    path = root/'talk/talk.js'
    src = path.read_text(encoding='utf8')
    patch("window.mgPages38?.homeMotion(k,actor,curr,pref.sub)",
          "window.mgPages38?.homeMotion(k,actor,curr,pref.sub,ctx.partner?.())")
    path.write_text(src, encoding='utf8')
    print('V50 gallery 36 characters, 713 recordings')
