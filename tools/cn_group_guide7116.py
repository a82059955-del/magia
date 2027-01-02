# SPDX-License-Identifier: GPL-3.0-only
"""Read the installed Kimochi guide for this round, including optional packs."""
from cn_web_v17 import once


# The four top slides, three select-union slides and independent fifth hint
# share a directory. The dates, boss and elemental advice in 2039's artwork
# are specific to that round. Never remap absent files to a different round.
_GUIDE = r'''
(function(){
 var cached;
 a.groupGuide7116=function(id){
   var key=String(id),visit=a.routeSerial716;
   if(!/^[0-9]{4}$/.test(key))return Promise.resolve(0);
   if(cached&&cached.key===key&&cached.visit===visit)return cached.mask;
   var mask=new Promise(function(resolve){
     function finish(value){
       clearTimeout(timer);
       resolve(Number.isInteger(value)&&value>=0&&value<=31?value:0);
     }
     var timer=setTimeout(finish,2500);
     try{
       window.webkit.messageHandlers.magiaPacks.postMessage({
         key:"52",op:"groupGuide7116",id:key
       }).then(finish,function(){finish()});
     }catch(error){finish()}
   });
   cached={key:key,visit:visit,mask:mask};
   return mask;
 };
 a.groupGuideButton7116=function(el,id,wanted){
   if(!el)return;
   el.style.visibility="hidden";
   a.groupGuide7116(id).then(function(mask){
     if(mask&wanted)el.style.visibility="";
   });
 };
})();
'''


def _common(page):
    # Preserve the original renderer, especially TutorialPopupView's own
    # callback on close. The introduction needs its callback even with no art.
    start = 'a.eventFirstNavi=function(b,c,d,e,g,k){'
    finish = '};a.announceOpen='
    body = page[page.index(start) + len(start):page.index(finish, page.index(start))]
    return once(page, start + body, _GUIDE + start + r'''
 if(d!=="groupBattle"||k!=="regularEvent")return show(b);
 var visit=a.routeSerial716;
 return a.groupGuide7116(c).then(function(mask){
   if(visit!==a.routeSerial716)return;
   var slides=(b||[]).filter(function(name){
     return /^navi_0[1-5]$/.test(name)&&(mask&(1<<(Number(name.slice(-1))-1)));
   });
   if(slides.length)show(slides);
   else if(e)e();
 });
 function show(b){''' + body + '}')


def _boss(page):
    # Android ui-native-delivery supplies the PopupClass parameter sheet.
    # Keep it only when slide 05 is missing. Its old Image probe itself
    # requested a missing file and the CNOfflineHost gate skipped it on iOS.
    first = page.index('if(!window.CNOfflineHost){originalGuide();return}')
    rows = page.index('var rules=master.regularEventGroupBattle', first)
    page = once(page, page[first:rows], '''if(this._cnHintProbe)return;
var visit=b.routeSerial716;
this._cnHintProbe=true;
return b.groupGuide7116(id).then(function(mask){
self._cnHintProbe=false;
if(visit!==b.routeSerial716||!b.doc.documentElement.contains(self.el))return;
if(mask&16)return originalGuide();
''')
    page = once(page, 'new b.PopupClass({title:"攻略提示"', 'if(rows.length)new b.PopupClass({title:"攻略提示"')
    return once(page, '''};
probe.src="/magica/resource/image_web/regularEvent/groupBattle/"+encodeURIComponent(String(id))+"/navi_05.png";''',
                '});')


def stage_group_guide7116(web):
    js = web / 'js'
    group = js / 'regularEvent/groupBattle'
    common = js / '_common/backboneCommon.js'
    boss = group / 'view/BossPageView.js'
    top = group / 'RegularEventGroupBattleTop.js'
    union = group / 'RegularEventGroupBattleSelectUnion.js'
    deck = js / 'formation/DeckFormation.js'
    changes = {common: _common(common.read_text(encoding='utf8')),
               boss: _boss(boss.read_text(encoding='utf8'))}
    marker = 'this.template=f.template(Q);this.createDom()},render:function(){this.$el.html(this.template(d));'
    changes[top] = once(top.read_text(encoding='utf8'), marker,
                        marker + 'a.groupGuideButton7116(this.el.querySelector("#helpBtn"),k.regularEventId,15);')
    # Do not shadow the module's backboneCommon alias with the sorted list.
    page = once(union.read_text(encoding='utf8'), 'b = d.sortBy(c.groupMemberList', 'sorted = d.sortBy(c.groupMemberList')
    changes[union] = once(page, '''a.sortedGroupMemberList = b;
      this.$el.html(this.template(a));''', '''a.sortedGroupMemberList = sorted;
      this.$el.html(this.template(a));
      b.groupGuideButton7116(this.el.querySelector("#helpBtn"),h.regularEventId,7);''')
    marker = 'this.$el.html(this.template({model:this.model.toJSON(),deckCatType:d,img:a.imgData}));'
    changes[deck] = once(deck.read_text(encoding='utf8'), marker,
                         marker + 'if(L)a.groupGuideButton7116(this.el.querySelector("#regularEventNaviBtn"),L.regularEventId,16);')
    for path, page in changes.items():
        path.write_text(page, encoding='utf8')
