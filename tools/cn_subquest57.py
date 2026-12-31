# SPDX-License-Identifier: GPL-3.0-only
"""Index MAIN and SUB menu rows without changing unlocks or save data."""

# Only retain the battles of visible SUB sections for this render. Keep the
# original strict numeric keys, order within equal indices and row identities.
_INDEX = """
var sections57=new Map(),battles57=new Map();
g.each(f.userSectionList,function(row){
 var s=row.section;
 if(!s||s.questType!=="SUB"||w.getIsScene0Info({section:row}).isScene0)return;
 if(!sections57.has(s.genericId))sections57.set(s.genericId,[]);
 sections57.get(s.genericId).push(row);
 battles57.set(s.sectionId,[]);
});
if(battles57.size)g.each(f.userQuestBattleList,function(row){
 var list=row.questBattle&&battles57.get(row.questBattle.sectionId);
 if(list)list.push(row);
});
"""

# startCommand has already picked the background from a cross-slot preference.
# Use actual visible sections, not e.g. chapter 51 (part 1 begins at chapter 52).
_PART = """
function selectSubPart57(view,parts){
 if(!parts[view.partNo]){
  var next=parts[1]?1:parts[2]?2:1;
  if(view.partNo!==next){
   view.partNo=next;
   localStorage.setItem("SubQuestSelectPart",JSON.stringify({selectPart:next}));
   e.changeBg(next===1?"web_0021.jpg":"bg_adv_21075.jpg");
  }
 }
 a.addClassId("SubQuest","season"+view.partNo);
 if(!parts[1]||!parts[2])a.addClassId("partToggleWrap","none");
}
function releaseSubScroll57(view){
 if(view.listScroll){view.listScroll.destroy();view.listScroll=null;}
}
"""


_MAIN = """
var chapters57=new Map(),bySection=new Map();
h.each(k.userSectionList,function(row){
 var s=row.section;
 if(!s)return;
 if(s.questType==="SUB")r++;
 if(s.questType==="CHARA")t++;
 if(s.questType!=="MAIN"||B.getIsPuellaHistoriaInfo({sectionInfo:row}).isPuellaHistoria||
    C.getIsScene0Info({section:row}).isScene0)return;
 if(!chapters57.has(s.genericId))chapters57.set(s.genericId,[]);
 chapters57.get(s.genericId).push(row);
 bySection.set(s.sectionId,[]);
});
h.each(k.userQuestBattleList,function(row){
 var list=row.questBattle&&bySection.get(row.questBattle.sectionId);
 if(list)list.push(row);
});
"""


def _patch(path, marker, edits):
    source = path.read_text(encoding='utf-8')
    if marker in source:
        return
    for old, new in edits:
        if source.count(old) != 1:
            raise ValueError('V57 ' + path.name + ' changed at ' + old[:44])
        source = source.replace(old, new)
    path.write_text(source, encoding='utf-8')


def stage_subquest57(web):
    views = web / 'js/view/quest'
    _patch(views / 'SubQuestView.js', 'function selectSubPart57(', [
        ('q=!1,f;return t.View.extend', 'q=!1,f;' + _PART + 'return t.View.extend'),
        ('a.addClassId("SubQuest","season"+this.partNo);', ''),
        ('g.each(f.userChapterList,', _INDEX + 'g.each(f.userChapterList,'),
        ('''g.each(f.userSectionList,function(b){var c=w.getIsScene0Info({section:b});a.chapterId!==b.section.genericId||"SUB"!=b.section.questType||c.isScene0||(b.chapterId=a.chapterId,b.section.questBattleList=[],g.each(f.userQuestBattleList,function(a){b.section.sectionId===
a.questBattle.sectionId&&b.section.questBattleList.push(a)}),''',
         '''g.each(sections57.get(a.chapterId),function(b){(b.chapterId=a.chapterId,
b.section.questBattleList=battles57.get(b.section.sectionId).slice(),'''),
        ('d[2]||a.addClassId("partToggleWrap","none");', 'selectSubPart57(this,d);'),
        ('this.createDom()},createDom:function(){if(1===this.partNo)',
         'this.createDom(!!d[this.partNo])},createDom:function(visible57){if(visible57&&1===this.partNo)'),
        ('else if(2===this.partNo){var b=', 'else if(visible57&&2===this.partNo){var b='),
        ('questListReset:function(){', 'questListReset:function(){releaseSubScroll57(this);'),
        ('removeView:function(){this.off();',
         'removeView:function(){releaseSubScroll57(this);if(k.prototype.rootView===this){k.prototype.rootView=null;f=null;}this.off();'),
    ])
    # r and t are availability flags for the side and character tabs. Keep
    # the original mode, campaign, section-state and chapter gates downstream.
    _patch(views / 'MainQuestView.js', 'var chapters57=new Map()', [
        (',bySection=Object.create(null);h.each(k.userQuestBattleList,function(row){var id=row.questBattle.sectionId;(bySection[id]||(bySection[id]=[])).push(row);});',
         ';' + _MAIN),
        ('''h.each(k.userSectionList,function(c,b){b=B.getIsPuellaHistoriaInfo({sectionInfo:c}).isPuellaHistoria;var u=C.getIsScene0Info({section:c});if(a.chapterId!==c.section.genericId||"MAIN"!=c.section.questType||b||u.isScene0)"SUB"==c.section.questType?r++:"CHARA"==c.section.questType&&
t++;else if(c.section.questBattleList=[],h.each(bySection[c.section.sectionId],''',
         '''h.each(chapters57.get(a.chapterId),function(c){
if(c.section.questBattleList=[],h.each(bySection.get(c.section.sectionId),'''),
        ('var r=0,t=0,n=0,k,D=', '''function releaseMainScroll57(view){
 if(view.listScroll){view.listScroll.destroy();view.listScroll=null;}
}
var r=0,t=0,n=0,k,D='''),
        ('questListReset:function(){', 'questListReset:function(){releaseMainScroll57(this);'),
        ('removeView:function(){this.off();this.remove()}}),v=',
         '''removeView:function(){
releaseMainScroll57(this);
if(q.prototype.rootView===this)q.prototype.rootView=null;
if(v.prototype.rootView===this){v.prototype.rootView=null;k=null;}
this.off();this.remove()}}),v='''),
        ('this.listenTo(this.rootView,"change",this.render)',
         'this.listenTo(this.rootView,"modeToggle",this.removeView);this.listenTo(this.rootView,"change",this.render)'),
    ])
