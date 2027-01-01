# SPDX-License-Identifier: GPL-3.0-only
"""Drive the two existing patrol cut-in steps from their own CSS animations."""

from cn_web_v17 import once


def cutin(source, *, bulk):
    # startAll goes through PatrolResult. Only endAll uses PatrolLumpResult.
    cmd, view, receipt, mode = ('k', 'r', 'm', 'p') if bulk else ('h', 'p', 'l', 'n')
    s = source
    # Keep Android's animationTrigger (poses, text and final reading pause).
    # A direct observation also sees animations that finish with no bubbling
    # WebKit event. A single observer owns each phase, even after resuming.
    start = 'this.createDom()},events:function(){var a='
    s = once(s, start, start.replace('var a=', 'if(window.__mgMotion62)return {};var a='))
    anchor = cmd + '.showMultiMiniChara(this.sdCharaList);a.ready.hide()'
    s = once(s, anchor, anchor + r""";
this.route7112=location.hash;
this.watch7112("curtainWrapL","patrolResult_curtain")
},watch7112:function(id,name){
 if(!window.__mgMotion62)return;
 const node=this.el.querySelector("#"+id);
 this.stop7112=window.__mgMotion62(node,name,()=>{
   if(this.live7112())this.animationTrigger({currentTarget:{id:id}})
 })
},live7112:function(){
 return !this.closed7112&&this.route7112===location.hash&&this.el.isConnected!==false&&this===OWNER
},detach7112:function(){
 this.closed7112=true;
 this.stop7112?.();
 clearTimeout(this.pause7112);
 this.off();this.remove()""".replace('OWNER', view))
    text = 'a.addClass(a.doc.getElementById("textWrap"),"anim");'
    s = once(s, text, text + 'this.watch7112("textBg2","patrolResult_textBg2_2");')
    end = 'setTimeout(function(){this.removeView()}.bind(this),b)}},removeView:function(){' + cmd + '.hideMultiMiniChara();this.off();this.remove();'
    s = once(s, end, '''this.pause7112=setTimeout(()=>{if(this.live7112())this.removeView()},b)}},
removeView:function(){
 if(!this.live7112())return;
 this.detach7112();
 ''' + cmd + '.hideMultiMiniChara();')
    # Router teardown must not open a reward view or return to PatrolTop.
    left = receipt + '=' + mode + '=null;'
    s = once(s, left + view + '&&' + view + '.removeView();',
             f'if({view}){{{view}.detach7112();{view}=null}}' + left)
    # Cold returns can lose the in-memory receipt. Neither the first SD
    # party nor the reward view can be constructed without a result row.
    guard = 'a.patrolStartResponse=null;a.patrolEndResponse=null;window.isLocal'
    return once(s, guard, guard.replace('window.isLocal', f'''
if((window.__MAGIA_OFFLINE_DOCUMENT__===true||{receipt})&&!{receipt}?.userPatrolResultList?.[0]){{
 location.replace("#/PatrolTop");return
}}
window.isLocal'''))


def stage_patrol7112(web):
    for name in ('PatrolResult', 'PatrolLumpResult'):
        path = web / 'js/patrol' / (name + '.js')
        path.write_text(cutin(path.read_text(encoding='utf8'), bulk=name=='PatrolLumpResult'), encoding='utf8')
