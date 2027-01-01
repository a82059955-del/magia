# SPDX-License-Identifier: GPL-3.0-only
"""Keep the CN archive's unlock rules and play only installed movie variants."""
from cn_web_v17 import once


def _archive(page):
    begin = page.index('playMovie:function(a){')
    end = page.index('}),G=p.View.extend', begin)
    old = page[begin:end]
    # Keep the original button -> USM mapping, including the separate NA ending.
    files = old[old.index('var c="";switch('):old.index('h.playMovie(c);')]
    if files.count('resource/movie/other/') != 5:
        raise ValueError('Review StoryCollection movie names against the native allowlist')
    new = '''playMovie:async function(a){
 a.preventDefault();
 if(b.isScrolled()||this.movie7113||a.currentTarget.classList.contains("none"))return;
 ''' + files + '''
 if(!c)return;
 var owner=this,visit=b.routeSerial716,name=c.split("/").pop(),ticket={},path;
 owner.movie7113=ticket;
 function current(){return owner.movie7113===ticket&&b.onScreen716("StoryCollection",visit);}
 function alertMovie(text){
   owner.movie7113=null;
   new b.PopupClass({title:"影片确认",content:text,closeBtnText:"确定"});
 }
 try{
   path=await window.webkit.messageHandlers.magiaPacks.postMessage({key:"21",op:"archiveMovie7113",name:name});
 }catch(error){
   if(current())alertMovie("无法检查影片资源，请稍后重试。");
   return;
 }
 if(!current())return;
 if(path!==c&&path!=="resource/movie/other/high/"+name&&path!=="resource/movie/other/low/"+name){
   alertMovie(name==="102005_epilogue_mn.usm"?"当前资源包中未找到可播放的第一部片尾动画（北美版）。":"未找到可播放的影片，请检查本地影片资源。");
   return;
 }
 b.preNativeFadeIn(function(){
   if(!current())return;
   var channel=$("#commandDiv");
   function finish(e,reply){
     if(!current()||(reply&&reply.mgPageEcho716))return;
     owner.movie7113=null;
     channel.off(".movie7113");
     b.ready.target.className="";
     h.changeBg(b.background);h.startBgm(b.bgm);b.androidKeyStop=false;h.setWebView();b.ready.hide();
   }
   b.ready.show();h.stopBgm();
   channel.on("nativeCallback.movie7113",finish);
   try{h.playMovie(path);window.isBrowser&&nativeCallback();}
   catch(error){finish();alertMovie("无法播放影片，请检查本地影片资源。");}
 },500);
}'''
    page = once(page, old, new)
    return once(page, '$("#commandDiv").off(".review717 .voice717 .bookmark717");',
                '$("#commandDiv").off(".review717 .voice717 .bookmark717 .movie7113");'
                'if(F)F.movie7113=null;')


def stage_movies7113(web):
    template = web / 'template/collection/StoryCollection.html'
    html = once(template.read_text(encoding='utf8'),
                'data-id="ep1ending_mn"><span>第一部片尾动画（北美版）</span>',
                'data-id="ep1ending_mn" aria-label="第一部片尾动画（北美版）"><span>第一部片尾（北美版）</span>')
    archive = web / 'js/collection/StoryCollection.js'
    script = _archive(archive.read_text(encoding='utf8'))
    template.write_text(html, encoding='utf8')
    archive.write_text(script, encoding='utf8')
