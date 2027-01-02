# SPDX-License-Identifier: GPL-3.0-only
"""Fix the shared Web46/48 touch handler and guard the CN archive player."""
from cn_web_v17 import once


def _touch(page):
    # The CN release reads an undeclared timeSpan on a TE button. Keep
    # the original 500 ms suppression, including on a touchmove. Do not
    # change the event used by Backbone, or disable synthetic keyboard taps.
    page = once(page, 'function f(b){if(b.currentTarget&&b.currentTarget.classList.contains("touch")',
                '''var touchStart717=new WeakMap();
function f(b){
 var target=b.currentTarget,start=touchStart717.get(target);
 if(b.type!=="touchmove")touchStart717.delete(b.currentTarget);
 if(b.currentTarget&&b.currentTarget.classList.contains("touch")''')
    page = once(page, '&&500>timeSpan', '&&start!==undefined&&500>b.timeStamp-start')
    page = once(page, 'a.removeClass(b.currentTarget,"touch")', 'a.removeClass(target,"touch")')
    target = '$(document).on("touchstart",".TE",function(b){'
    page = once(page, target, target + 'touchStart717.set(b.currentTarget,b.timeStamp);')
    cancel = '$(document).on("touchend",".TE",f);'
    return once(page, cancel, cancel + '''$(document).on("touchcancel",".TE",function(b){
 touchStart717.delete(b.currentTarget);
 a.removeClass(b.currentTarget,"touch");
});''')


def _command(page):
    # Propagate only the story relay result. Native playback completion
    # still arrives through #commandDiv, never via this synchronous return.
    page = once(page, 'l&&window.gameCommand(a))},tipsObj:',
                '(sent717=l&&window.gameCommand(a)));if(/^game:261,/.test(a))return sent717},tipsObj:')
    page = once(page, 'sendCommand:function(a){a=String(a);',
                'sendCommand:function(a){var sent717;a=String(a);')
    return once(page, 'this.sendCommand(b.SCENE_PUSH_STORY+', 'return this.sendCommand(b.SCENE_PUSH_STORY+')


def _fade(page):
    # The initial archive fade resolves asynchronously. A route change
    # before its completion must not hide the next page's web view.
    start = page.index('a.preNativeFadeIn=')
    end = page.index('a.storyPlayCheck=', start)
    old = page[start:end]
    marker = 'var d=c?c:300;'
    guarded = once(old, marker, marker + '''
 var visit=a.routeSerial716,archive=a.onScreen716("StoryCollection",visit);
 function left717(){return archive&&!a.onScreen716("StoryCollection",visit);}
 ''')
    guarded = once(guarded, 'function(c){a.androidKeyStop=', 'function(c){if(left717())return;a.androidKeyStop=')
    guarded = once(guarded, 'function(){l(a.ready.target).off();',
                   'function(){if(left717())return;l(a.ready.target).off();')
    guarded = once(guarded, 'function(){c.setWebView(!1);b()}',
                   'function(){if(left717())return;c.setWebView(!1);b()}')
    guarded = once(guarded, 'l(a.ready.target).on("webkitAnimationEnd",function(){',
                   'l(a.ready.target).on(archive?"webkitAnimationEnd.review717":"webkitAnimationEnd",function(){')
    return once(page, old, guarded)


def _progress_index(engine):
    # A scan for every candidate story used to split its ID once per saved
    # row. Keep exact IDs from this profile only. A saved base unlocks the
    # matching suffixed story, but a suffix must not unlock its siblings.
    begin = engine.index('  function unlocked(rows,group){var key=identity(group);')
    end = engine.index('    LISTS.forEach(function(name){result[name]=', begin)
    engine = once(engine, engine[begin:end], '''  function readStory(idsRead,ids){
    var list=ids.split(',').filter(Boolean);
    return list.length>0&&list.every(function(id){return idsRead.has(id)||idsRead.has(id.split('_')[0]);});
  }
  function project(state,catalog,at){
    var c=config(catalog),rows=owned(state),result={},idsRead=new Set(),groups={};
    IDS.forEach(function(key){groups[key]=new Set();});
    rows.forEach(function(row){
      if(row.adventureId!==undefined)idsRead.add(row.adventureId);
      IDS.forEach(function(key){if(row[key]!==undefined)groups[key].add(row[key]);});
    });
''')
    engine = once(engine, 'var g=clone(master),all=unlocked(rows,g);',
                  'var g=clone(master),key=identity(g),all=groups[key].has(g[key]);')
    return once(engine, 's.isOpen=all||readStory(rows,s.storyIds);',
                's.isOpen=all||readStory(idsRead,s.storyIds);')


def _direct_review(page):
    # An event link already identifies its tab. Register the other CN
    # lists only when selected. A normal visit via the gallery is unchanged.
    page = once(page, 'E=ga();F=new fa;', 'F=new fa;')
    page = once(page, 'this.storyMainSub=Z();this.puellaHistoriaModel=aa();',
                '''if(/^[0-9]+$/.test(t)){E=[];this.reviewTabs=new Set();this.reviewRows=new WeakMap();}
else{E=ga();this.storyMainSub=Z();this.puellaHistoriaModel=aa();}''')
    begin = page.index('v("main",this.storyMainSub.mainStoryModels);')
    end = page.index('r.prototype.parentView=this;', begin)
    page = once(page, page[begin:end], 'if(!this.reviewTabs){' + page[begin:end] + '}')
    page = once(page, 'v("accomplish",ea());', 'if(!this.reviewTabs)v("accomplish",ea());')
    begin = page.index('b.scrollSet("mainHiddenWrap"')
    end = page.index('b.scrollSet("storyTabScroll"', begin)
    page = once(page, page[begin:end], 'if(!this.reviewTabs){' + page[begin:end] + '}')
    page = once(page, 'tabScreen:function(a){', '''reviewTab:function(tab){
 if(this.reviewTabs.has(tab)||tab==="event"||tab==="special")return;
 switch(tab){
   case "main":case "mainSecond":case "sub":case "subSecond":
     if(!this.storyMainSub){E=ga();this.storyMainSub=Z();}
     v(tab,tab.indexOf("main")===0?this.storyMainSub.mainStoryModels:this.storyMainSub.subStoryModels);
     break;
   case "puellaHistoria":ba(aa());break;
   case "chara":v(tab,ca());break;
   case "arena":v(tab,da());break;
   case "accomplish":v(tab,ea());break;
   default:return;
 }
 this.reviewTabs.add(tab);
 h.getBaseData(b.getNativeObj());
 b.scrollSet(tab+"HiddenWrap","scrollInner");
},tabScreen:function(a){''')
    page = once(page, 'm=a.currentTarget.dataset.wrap;b.scrollRefresh("mainHiddenWrap",',
                '''m=a.currentTarget.dataset.wrap;
if(this.reviewTabs){this.reviewTab(m);b.scrollRefresh(m+"HiddenWrap","scrollInner",!0);return;}
b.scrollRefresh("mainHiddenWrap",''')
    # Keep every header in the native scroll list with its original height,
    # scroll hash and lock state. Create the original buttons on expansion.
    page = once(page, 'var d=new r({model:a});', '''var d=new r({model:a}),rows=r.prototype.parentView.reviewRows;
if(rows&&String(a.eventId||a.regularEventId)!==String(t)){
  d.model=Object.assign({},a,{storyList:[]});
  rows.set(d.el,function(){d.model=a;d.render();});
}''')
    anchor = 'var c=b.doc.getElementById(m),d=c.getElementsByClassName("chapterId"+'
    page = once(page, anchor, '''var row=a.currentTarget.parentNode;
if(this.reviewRows&&this.reviewRows.has(row)){
 this.reviewRows.get(row)();this.reviewRows.delete(row);
}
''' + anchor)
    return once(page, 'c.scrollTop=a.currentTarget.parentNode.offsetTop-20', 'c.scrollTop=row.offsetTop-20')


def _archive(page):
    # The modern-day group can be empty while a historical episode has
    # its own opening. Do not derive availability from group zero.
    page = once(page, 'ba=function(a){var c=function(c){', '''ba=function(a){
 a=f.filter(a||[],function(ch){return ch&&Array.isArray(ch.storyList)&&ch.storyList.length;});
 var readable717=f.some(a,function(ch){return f.some(ch.storyList,function(s){return s.isOpen;});});
 var c=function(c){''')
    page = once(page, '!a||1>a[0].storyList.length?d("puellaHistoriaHiddenWrap")',
                '!readable717?d("puellaHistoriaHiddenWrap")')
    # Keep the native ordering, unlock dialog, bookmark and continuous
    # playback logic. Limit the listener to one item and one route visit.
    begin = page.index('x=function(a,c){var d=function(){a&&a[0]&&h.startStory')
    end = page.index('N=function(){', begin)
    original = page[begin:end]
    saved = original[original.index('g&&g.isSaved?'):original.index('a[0]?d():setTimeout')]
    queue = '''x=function(a,c){
 var visit=b.routeSerial716,channel=$("#commandDiv"),pending=false;
 function current(){return b.onScreen716("StoryCollection",visit);}
 function restore(delay){
   channel.off(".review717");
   function show(){
     if(!current())return;
     h.changeBg(b.background);h.startBgm(b.bgm);h.setWebView(true);
     b.ready.target.className="nativeFadeOut";b.androidKeyStop=false;
   }
   if(delay)setTimeout(show,300);else show();
 }
 function play(){
   if(!current())return;
   if(!a||!a[0])return restore(false);
   var id=a[0],eventStory=/^5\\d{5}-/.test(id);
   function fail(reason){
     if(!current())return;
     window.__mgStory18?.("failed","717_review_"+id,reason);
     restore(false);
     window.iosGame?.notice((reason===1?"未找到可播放的剧情 ":"无法启动剧情 ")+id+"，请检查剧情资源。");
   }
   b.checkEventStory717(id,function(){
     if(!current())return;
     pending=true;
     channel.on("nativeCallback.review717",done);
     if(eventStory)window.__mgStory18?.("requested","717_review_"+id,0);
     if(h.startStory(id,{canSave:true})===false)return fail(3);
     if(window.isBrowser)nativeCallback({});
   },function(){fail(1);});
 }
 function done(e,g){
   if(!current()||!pending||(g&&g.mgPageEcho716))return;
   pending=false;
   channel.off(".review717");
   if(/^5\\d{5}-/.test(a[0]))window.__mgStory18?.(g&&g.isSaved?"saved":"finish","717_review_"+a[0],0);
   ''' + saved + '''
   if(a[0])play();else restore(true);
 }
 play();
},'''
    page = once(page, original, queue)
    # The asynchronous save query can finish after playback has started.
    # It must never clear another consumer's completion handler.
    page = once(page, 'N=function(){$("#commandDiv").on("saveDataCallback",function(a,c){$("#commandDiv").off();',
                'N=function(){$("#commandDiv").off(".bookmark717").one("saveDataCallback.bookmark717",function(a,c){')
    voice = page.index('var d="section_event_"+this.model.eventId;c=function(){')
    stop = page.index('h.downloadFileFullVoice(d);', voice)
    page = once(page, page[voice:stop], '''var d="section_event_"+this.model.eventId,serial=b.routeSerial716;
c=function(){
 if(!b.onScreen716("StoryCollection",serial))return;
 $("#commandDiv").on("nativeCallback.voice717",function(e,r){
   if(!b.onScreen716("StoryCollection",serial)||(r&&r.mgPageEcho716))return;
   $("#commandDiv").off(".voice717");x(a,d);
 });''')
    return once(page, 'remove:function(a){E=C=q=l=B=z=y=u=A=t=null;',
                'remove:function(a){$(b.ready.target).off(".review717");'
                '$("#commandDiv").off(".review717 .voice717 .bookmark717");E=C=q=l=B=z=y=u=A=t=null;')


def stage_story717(web):
    engine = web / 'engine.js'
    engine.write_text(_progress_index(engine.read_text(encoding='utf8')), encoding='utf8')
    archive = web / 'template/collection/StoryCollection.html'
    archive.write_text(once(archive.read_text(encoding='utf8'), '<span>Puella Historia</span>',
                            '<span>魔法少女史记</span>'), encoding='utf8')
    for name, transform in (('_common/commonEvent', _touch), ('_common/nativeCommand', _command),
                            ('_common/backboneCommon', _fade),
                            ('collection/StoryCollection', _archive),
                            ('collection/StoryCollection', _direct_review)):
        path = web / 'js' / (name + '.js')
        path.write_text(transform(path.read_text(encoding='utf8')), encoding='utf8')
