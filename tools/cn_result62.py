# SPDX-License-Identifier: GPL-3.0-only
"""V62 global result transition handling and Mirrors. Run after V60/V61."""
from pathlib import Path
from cn_web_v26 import touch_guard483


def _once(s, before, after):
    if s.count(before) != 1:
        raise ValueError("V62 result anchor changed near " + before[:80])
    return s.replace(before, after, 1)


def _router(web):
    # The original router uses bubbling prefixed events. Other pages can
    # remove those handlers with .off(). Bind to the actual result layers
    # from ready.hide, preserving the old router on unrelated pages.
    common = web / 'js/_common/backboneCommon.js'
    s = common.read_text(encoding='utf8')
    s = _once(s, 'a.ready.show=function(){a.androidKeyForceStop',
              'a.ready.show=function(){a.ready.epoch62=(a.ready.epoch62||0)+1;a.androidKeyForceStop')
    s = _once(s, 'a.ready.hide=function(){',
              'a.ready.hide=function(options62){const stamp62=a.ready.epoch62,after62=options62?.afterContent62;')
    s = _once(s, 'a.ready.target.className="fadeout";a.androidKeyForceStop=!1},100)',
              '''if(stamp62!==a.ready.epoch62)return;
a.ready.target.className="fadeout";a.androidKeyForceStop=!1;
window.__mgReady62(a,true)},100)''')
    s = _once(s, 'a.removeClass(a.ready.content,"fadeout");a.addClass(a.ready.content,"fadein");a.androidKeyForceStop=!1},300)',
              '''if(stamp62!==a.ready.epoch62)return;
a.removeClass(a.ready.content,"fadeout");a.addClass(a.ready.content,"fadein");a.androidKeyForceStop=!1;
window.__mgReady62(a,false,after62)},300)''')
    common.write_text(s, encoding='utf8')
    route = web / 'js/_common/router.js'
    s = route.read_text(encoding='utf8')
    for target, name in [('target', 'readyFadeOut'), ('content', 'readyFadeIn')]:
        event = '$(a.ready.' + target + ').on("webkitAnimationEnd",function(b){"' + name + '"=='
        check = 'a.ready.' + target + '.motion62?.epoch===a.ready.epoch62'
        s = _once(s, event, event.replace('function(b){', 'function(b){if(a.ready.'+target+'.motion62&&'+check+')return;'))
    route.write_text(s, encoding='utf8')


# Reuse the original gauge calculations, layout, sounds and level-up screen.
# The CSS animation drives the gauge. Animation frames only refresh the
# number shown alongside it and cannot close a battle or select a route.
_GAUGE = r'''
const owner=this,box=a.doc.getElementById("requireWrap"),
      bar=box?.getElementsByClassName("requireGuageInner")[0],label=a.doc.getElementById("leftCount");
const from=this.model.oldArenaBattle.freeRankArenaPoint,
      required=this.model.oldArenaBattle.currentFreeRankClass.requiredPoint;
let last=0;
function count(step){
  if(!owner.live62())return;
  if(label)label.textContent=Math.round(required-from-(g-from)*step/50);
  if(step!==last){last=step;f.startSe(1007)}
}
function frame(){
  if(!owner.live62()||!owner.gauge62)return;
  const anim=bar?.getAnimations?.().find(x=>x.animationName==="arenaPoint62"||x.animationName==="arenaRank62");
  if(!anim||anim.playState!=="running")return;
  const step=Math.min(50,Math.floor((anim.currentTime||0)/20));
  count(step);
  if(step<50)window.requestAnimationFrame(frame);
}
this.gauge62=window.__mgMotion62(bar,["arenaPoint62","arenaRank62"],()=>{
  owner.gauge62=null;
  if(!owner.live62())return;
  count(50);
  if(bar)bar.style.width=c+"%";
  if(owner.model.rankup){
    owner.rankUps();
    const next=a.doc.getElementById("rankupWrap")?.getElementsByClassName("nextMirrorAfter")[0];
    owner.rank62=window.__mgMotion62(next,"nextMirrorAfterFadeIn",()=>{
      if(owner.live62())owner.rankUpAfter()
    });
  }else{
    for(const id of ["resultDate","enemyBtn","replayBtn"])a.addClass(a.doc.getElementById(id),"fadeOut");
    for(const id of ["mainWrap","resultMirror","resultTitle"])a.addClass(a.doc.getElementById(id),"endAnim");
    owner.nextPageHandler()
  }
},()=>{
  if(!bar)return;
  bar.style.setProperty("--before62",e+"%");
  bar.style.setProperty("--after62",c+"%");
  bar.style.animation=(owner.model.rankup?"arenaRank62 1s":"arenaPoint62 2s")+" linear both";
});
if(window.requestAnimationFrame)window.requestAnimationFrame(frame);
},'''

_CONTROLS = r'''
live62:function(){
  return this===h&&!this.closed59&&!this.removed62&&this.el.isConnected!==false&&
    location.hash.split("?")[0]==="#/ArenaResult";
},
inputs62:function(){
  if(this.title62||!this.live62())return;
  const view=this;
  // Do not unlock a new step on an animation from the step we just skipped.
  this.title62=window.__mgMotion62(a.doc.getElementById("resultTitle"),"simpleFadeIn",()=>{
    if(view.live62()&&!view.leaving59&&!view.guageUpFlag)view.toggleTapBlock()
  });
  this.points62=window.__mgMotion62(a.doc.getElementById("pointsWrap"),"simpleFadeIn",()=>{
    if(view.live62()&&!view.leaving59&&!view.guageUpFlag)view.toggleTapStep()
  });
  this.enemy62=window.__mgMotion62(a.doc.getElementById("enemyBtn"),"simpleFadeIn",()=>{
    if(view.live62()&&!view.leaving59)view.enemyBtnActive()
  });
},
dispose62:function(){
  this.removed62=true;
  for(const key of ["title62","points62","enemy62","gauge62","rank62","fade62"])this[key]?.();
  if(this.resultSe)clearTimeout(this.resultSe);
  if(h===this)h=null;
},
storyCheck:function(b){
  if(!this.live62()||this.leaving59||window.__mgArenaExit62?.(this.model)===false)return;
  const view=this,ready=a.ready.target,epoch=a.ready.epoch62;
  this.leaving59=true;
  window.__mgStory18?.("loaded","271_arenaExit62",0);
  this.fade62=window.__mgMotion62(ready,"readyFadeIn",()=>{
    if(!view.live62()||epoch!==a.ready.epoch62||ready!==a.ready.target)return;
    // Only close the match that this page presented. A cold receipt
    // never pushed a native scene. The command bridge handles that case.
    if(window.__mgArenaExit62?.(view.model)===false)return;
    view.closed59=true;
    f.endArena();
    location.href=view.storyId?"#/ArenaTop":b;
  },()=>a.addClass(ready,"preNativeFadeIn"))
},'''


def _mirrors(web):
    page = web / 'js/arena/ArenaResult.js'
    s = page.read_text(encoding='utf8')
    s = _once(s, 'a.ready.hide();e.startBgm', 'a.ready.hide({afterContent62:()=>b?.inputs62()});e.startBgm')
    s = _once(s, 'b&&b.remove();c()', 'if(b){b.dispose62();b.remove();b=null}c()')
    page.write_text(s, encoding='utf8')
    view = web / 'js/view/arena/ArenaResultView.js'
    s = view.read_text(encoding='utf8')

    def section(first, end, replacement):
        nonlocal s
        if s.count(first) != 1 or s.count(end) != 1:
            raise ValueError('V62 ArenaResultView changed near '+first)
        i = s.index(first)
        j = s.index(end, i)
        s = s[:i]+replacement+s[j:]

    # V59's additional latch on the old WebKit-only listener is superseded.
    section('storyCheck:function(b){', 'enemyBtnActive:function(', _CONTROLS)
    section('b["webkitTransitionEnd #resultTitle"]', 'return b},initialize:function', '')
    s = touch_guard483(s, 'b', 'a', '#touchScreen', 'toggles:function(b)')
    s = _once(s, 'toggles:function(b){b.preventDefault();!a.isScrolled()&&this.tapFlag&&',
              '''toggles:function(b){
b.preventDefault();
if(!this.live62()||this.saving60||this.leaving59||a.g_popup_instance||!this.tapFlag)return;
if(b.currentTarget?.id==="touchScreen"?this.claimScrolled35(b):a.isScrolled())return;
window.__mgStory18?.("loaded","271_arenaTap62",this.tapStep==="first"?1:2);
this.title62?.();this.points62?.();this.enemy62?.();
''')
    s = _once(s, 'setTimeout(function(){h.tapFlag=!0;a.removeClass(a.doc.getElementById("touchScreen"),"nodisp")},300)',
              'this.tapFlag=true,a.removeClass(a.doc.getElementById("touchScreen"),"nodisp")')
    s = _once(s, 'window.__mgShown47?.(this.model)\n}', '''window.__mgShown47?.(this.model)
}
if(!a.ready.content?.classList.contains("fadeout"))this.inputs62();''')
    s = _once(s, 'if(!active()||a.isScrolled()', 'if(view.guageUpFlag||!active()||a.isScrolled()')
    s = _once(s, 'this.resultSe=setTimeout(function(){f.startSe(b);\nh.resultSe=null}',
              'this.resultSe=setTimeout(()=>{if(this.live62())f.startSe(b);this.resultSe=null}')
    section('var b=function(b){h.model.rankup?', 'c=this.model.oldArenaBattle.previousFreeRankClass?', 'var ')
    section('var d=0,k=(c-e)/50', 'rankUpAfter:function()', _GAUGE)
    s = _once(s, 'removeView:function(){h=null;', 'removeView:function(){this.dispose62();')
    view.write_text(s, encoding='utf8')
    css = web / 'css/arena/ArenaResult.css'
    with css.open('a', encoding='utf8') as out:
        out.write("""
@keyframes arenaPoint62{from{width:var(--before62)}50%,to{width:var(--after62)}}
@keyframes arenaRank62{from{width:var(--before62)}to{width:var(--after62)}}
""")


def stage_result62(web):
    web = Path(web)
    bundle = web / 'js/libs/jquery-3.7.1.min.js'
    motion = Path(__file__).with_name('result_motion62.js').read_text(encoding='utf8')
    with bundle.open('a', encoding='utf8') as out:
        out.write('\n'+motion)
    _router(web)
    _mirrors(web)
