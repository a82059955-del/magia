"""Stage the existing Mirrors confirmation and result views for the CN bridge."""

from pathlib import Path


def stage_arena_ui59(web):
    def patch(name, *replacements):
        path = Path(web) / 'js' / name
        code = path.read_text(encoding='utf8')
        for before, after in replacements:
            if code.count(before) != 1:
                raise ValueError(f'V59 arena anchor changed in {name} near {before[:50]}')
            code = code.replace(before, after, 1)
        path.write_text(code, encoding='utf8')

    # ArenaPartsView sets the active popup before rendering it. Avoid a
    # second owner of the same confirm button during a quick double tap.
    patch('view/arena/ArenaPartsView.js',
          ('common.doc.getElementById("tapBlock").style.display="none",ConfirmPop.prototype.parentView=this;',
           '''if(common.arenaConfirmView&&["FREE_RANK","SIMULATE"].includes(this.model.battleType))return;
common.doc.getElementById("tapBlock").style.display="none";
ConfirmPop.prototype.parentView=this;'''))
    # Keep the original BP and expiry checks, AJAX request, startArena (271),
    # native get callback, QuestBackground and native endArena (272).
    patch('view/arena/ArenaConfirmView.js',
          ('var d=this;b="BP 不足。";', '''var d=this,battle59=d.model.battleType;
var mirror59=battle59==="FREE_RANK"||battle59==="SIMULATE",route59=location.hash;
function current59(){return a.arenaConfirmView===d&&location.hash===route59}
function failed59(){
 if(!current59())return;
 $("#commandDiv").off(".arena59");
 a.ready.target.className="";a.battleEnemy=null;
 if(typeof window.gameCommand==="function")e.setWebView(true);
 a.tapBlock(false);d.removeView();
 window.iosGame?.notice?.("镜界战斗未能启动，请在首页核对出击记录。");
 location.replace("#/MyPage");
}
if(mirror59){
 if(!current59())return;
 if(window.isBrowser||typeof window.__mgNativeQuest482!=="function"||typeof window.gameCommand!=="function"){
   new a.PopupClass({title:"镜界",content:"当前无法进入镜界战斗，未消耗 BP。",closeBtnText:"确定"});
   return;
 }
}
b="BP 不足。";'''),
          ('function(b){a.acpTimeCure&&', '''function(b){
if(mirror59){
 if(!current59()||d.accepted59)return;
 var q=b?.userQuestBattleResultList?.[0],r=b?.userArenaBattleResultList?.[0];
 if(!q?.id||q.battleType!=="ARENA"||q.questBattleStatus!=="CREATED"||
    r?.userQuestBattleResultId!==q.id||r.opponentUserId!==d.model.userId||
    r.arenaBattleType!==battle59||!q.replayId||r.replayId!==q.replayId)return failed59();
 d.accepted59=true;
}
a.acpTimeCure&&'''),
          ('function(){e.changeBg("web_black.jpg");',
           '''function(){
if(mirror59){if(!current59()||d.launching59)return;d.launching59=true}
e.changeBg("web_black.jpg");'''),
          ('c.tips={type:2};', 'if(mirror59)c.questLoop=false;c.tips={type:2};'),
          ('setTimeout(function(){e.setWebView(!1);$("#commandDiv").on("nativeCallback",',
           '''setTimeout(function(){
if(mirror59){
 if(!current59())return;
 if(typeof window.__mgNativeQuest482!=="function"||typeof window.gameCommand!=="function")return failed59();
}
e.setWebView(!1);$("#commandDiv").on(mirror59?"nativeCallback.arena59":"nativeCallback",'''),
          ('function(b,c){$("#commandDiv").off();', '''function(b,c){
if(mirror59){
 if(!current59()||(c?.webData&&window.__mgCallback48?.(c)===false))return;
 $("#commandDiv").off(".arena59");
}else $("#commandDiv").off();'''),
          ('e.startArena(c)},500)', '''if(mirror59){
 try{if(e.startArena(c)===false)failed59()}catch(error){failed59()}
}else e.startArena(c)},500)'''),
          ('removeView:function(){a.removeClass(',
           '''removeView:function(){
if(a.arenaConfirmView===this)$("#commandDiv").off(".arena59");
a.removeClass('''))

    # A restored result has neither the match popup nor a pre-battle Backbone
    # cache. Use the same committed receipt before the opponent page request.
    patch('arena/ArenaResult.js',
          ('var b={strUserId:a.battleEnemy};', '''window.__mgEventResult50?.(a);
var result59=a.questNativeResponse,row59=result59?.userArenaBattleResultList?.[0];
if(row59&&["FREE_RANK","SIMULATE"].includes(row59.arenaBattleType)){
 a.battleEnemy=row59.opponentUserId;
 if(result59.oldArenaBattle)a.oldModel.userArenaBattle=result59.oldArenaBattle;
}
var b={strUserId:a.battleEnemy};'''),
          ('c=a.questNativeResponse;a.setStyle(f);', '''window.__mgBeforeView47?.(a);
c=a.questNativeResponse;a.setStyle(f);'''))

    # The localized template needs a hydrated class and the opponent selected
    # by this result. Never acknowledge an incomplete page or another match.
    patch('view/arena/ArenaResultView.js',
          ('this.oldArenaBattle=a.storage.userArenaBattle.toJSON();',
           'this.oldArenaBattle=a.storage.userArenaBattle?.toJSON();'),
          ('this.model.userArenaBattleResultList[0]?(h=this,', '''var row59=this.model?.userArenaBattleResultList?.[0];
this.mirror59=!!row59&&["FREE_RANK","SIMULATE"].includes(row59.arenaBattleType);
var q59=this.model?.userQuestBattleResultList?.[0];
if(row59&&this.mirror59&&(!q59?.id||row59.userQuestBattleResultId!==q59.id||
   !this.oldArenaBattle?.currentFreeRankClass||!this.model.userArenaBattle?.currentFreeRankClass||
   this.newestModel.userProfile?.userId!==row59.opponentUserId||
   !this.newestModel.userProfile?.userDeck||!this.newestModel.userProfile?.leaderUserCard))row59=null;
row59?(h=this,'''),
          ('f.endArena();f.nativeReload("#/TopPage")',
           'if(window.__mgResultHome46)return window.__mgResultHome46();f.endArena();f.nativeReload("#/TopPage")'),
          ('f.setWebView()},toggleTapBlock:',
           '''f.setWebView();
if(this.mirror59)window.__mgShown47?.(this.model)
},toggleTapBlock:'''),
          # CN has no command 276. The existing save API requires an actual
          # native recording. Do not enter its unresolvable callback wait.
          ('replayBtn:function(b){if(!b.currentTarget', '''replayBtn:function(b){
if(this.mirror59){
 b.preventDefault();
 if(!a.isScrolled())new a.PopupClass({title:"保存回放",content:"国服客户端未提供本场战斗的回放数据，无法保存。",closeBtnText:"确定"});
 return;
}
if(!b.currentTarget'''),
          ('storyCheck:function(b){$(a.ready.target).on("webkitAnimationEnd",function(){',
           '''storyCheck:function(b){
var owner59=this;
if(this.mirror59){if(this.leaving59)return;this.leaving59=true}
$(a.ready.target).on("webkitAnimationEnd",function(){
if(owner59.mirror59){if(owner59!==h||owner59.closed59)return;owner59.closed59=true}
'''))
