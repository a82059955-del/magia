# SPDX-License-Identifier: GPL-3.0-only
"""Connect the existing Mirrors result and history controls to the CN replay bridge."""

from pathlib import Path


# These buttons normally contain no text. Their backgrounds live in the
# imported web image pack, outside the APK and the built-in CN updates.
# Probe each distinct control once per render and keep a working hit target
# if a player hasn't imported the matching image.
_ART = r'''
function replayArt60(root,labels){
 if(!window.Image||!root.querySelectorAll)return;
 for(const [selector,label] of Object.entries(labels)){
   const buttons=root.querySelectorAll(selector);
   if(!buttons.length)continue;
   for(const button of buttons)button.setAttribute("aria-label",label);
   const image=window.getComputedStyle(buttons[0]).backgroundImage;
   const url=/^url\(["']?([^"')]+)["']?\)$/.exec(image);
   if(!url)continue;
   const probe=new Image();
   probe.onerror=()=>{
     for(const button of buttons){
       if(!button.isConnected||button.textContent)continue;
       const text=a.doc.createElement("span");
       text.textContent=label;
       text.style.cssText="pointer-events:none;padding:0 12px;line-height:36px;border:2px solid #ad8b51;"+
         "border-radius:22px;font-size:20px;white-space:nowrap;text-shadow:none;"+
         (button.classList.contains("current")?"color:white;background:#775286":"color:#633f51;background:#fff7de");
       button.style.cssText+=";display:flex;align-items:center;justify-content:center";
       button.appendChild(text);
     }
   };
   probe.src=url[1];
 }
}
'''


# The cold result receipt predates the replay save. Only the page projection
# knows whether a recording for that exact battle is still in the current slot.
_SHOWN = '''if(this.mirror59){
 replayArt60(this.el,{"#replayBtn":"保存回放"});
 const row=this.model.userArenaBattleResultList[0];
 this.saved60=this.newestModel.userArenaBattleResultList?.some(r=>
   r.userQuestBattleResultId===row.userQuestBattleResultId&&r.replayId===row.replayId&&r.isReplaySaved===true);
 if(this.saved60)a.addClassId("replayBtn","off");
 window.__mgShown47?.(this.model)
}'''

_SAVE = '''if(this.mirror59){
 b.preventDefault();
 const view=this,active=()=>view===h&&!view.leaving59&&view.el.isConnected!==false;
 if(!active()||a.isScrolled()||a.g_popup_instance||view.saving60||view.saved60||
    b.currentTarget?.classList.contains("off"))return;
 const message=content=>new a.PopupClass({title:"保存回放",content,closeBtnText:"确定"});
 if(typeof window.__mgSaveReplay60!=="function")return message("当前无法保存回放。");
 const popup=new a.PopupClass({title:"保存回放",content:"要把本次镜界战斗<br>保存为回放吗？",
   closeBtnText:"不保存",decideBtnText:"保存",decideBtnEvent:async click=>{
     click?.preventDefault();
     if(a.isScrolled()||a.g_popup_instance!==popup||view.saving60||!active())return;
     view.saving60=true;
     popup.remove();
     try{
       const saved=await window.__mgSaveReplay60(view.model);
       if(!active())return;
       const expiry=new Date(saved?.expiresAt);
       if(!Number.isFinite(saved?.expiresAt)||!Number.isFinite(expiry.getTime()))
         throw Error("未能确认保存结果，请在对战记录中查看。");
       view.saved60=true;
       a.addClassId("replayBtn","off");
       const two=n=>String(n).padStart(2,"0");
       const date=[expiry.getFullYear(),two(expiry.getMonth()+1),two(expiry.getDate())].join("/");
       message("已保存为回放。<br><br>有效期至 "+date+" "+two(expiry.getHours())+":"+two(expiry.getMinutes()));
     }catch(error){
       if(active())message(k.escape(error?.message||"保存失败，请重试。"));
     }finally{view.saving60=false}
   }});
 return;
}
'''

# The bridge owns scene and WebView visibility. Keep the current list and
# scroll position mounted throughout playback, including native cancellation.
_HISTORY = r'''
const validId=id=>typeof id==="string"&&/^[A-Za-z0-9]{10}$/.test(id);
function notice(content){
 new a.PopupClass({title:"回放播放",content:e.escape(content),closeBtnText:"确定",popupType:"typeC"});
}
async function play(view,id){
 if(view.closed60||view.playing60||view.displayMode!=="replay")return;
 if(!validId(id))return notice("请输入 10 位字母或数字组成的回放 ID。");
 if(typeof window.__mgPlayReplay60!=="function")return notice("当前无法播放回放。");
 const bg=a.background,music=a.bgm;
 view.playing60=true;
 try{
   d.stopBgm();
   await window.__mgPlayReplay60(id);
 }catch(error){
   if(!view.closed60){
     notice(error?.message||"播放失败，请重试。");
     view.getReplayList();
   }
 }finally{
   view.playing60=false;
   if(!view.closed60){
     if(bg)d.changeBg(bg);
     if(music)d.startBgm(music);
   }
 }
}
'''

# Render the shell immediately, even if the local list request fails. Ignore
# late callbacks after a tab switch. Only re-render a changed replay list.
_LIST = '''
labels60:function(){
 replayArt60(this.el,{".historyChange.attack":"进攻记录",".historyChange.defence":"防守记录",
   ".historyChange.replay":"回放","#replayIdPlayBtn":"输入回放 ID",".playReplayBtn":"播放",".copyReplayBtn":"复制 ID"});
},
refresh60:function(){
 a.scrollDestroy("historyScroll","listScrollInner");
 this.render();
 this.labels60();
 d.getBaseData(a.getNativeObj());
 a.scrollSet("historyScroll","listScrollInner");
},
getReplayList:function(){
 if(this.read60||this.closed60||this.displayMode!=="replay")return;
 const token=this.read60={};
 const done=body=>{
   if(this.closed60||this.read60!==token)return;
   this.read60=null;
   const rows=body?.savedResultList;
   if(!Array.isArray(rows)){
     if(!a.g_popup_instance)notice("读取回放列表失败，请重新打开回放页。");
     return;
   }
   const live=rows.filter(r=>validId(r?.replayId)&&["WIN","LOSE"].includes(r.arenaBattleStatus));
   if(!e.isEqual(this.replayList,live)){this.replayList=live;this.refresh60()}
 };
 try{f.ajaxPost(a.linkList.arenaGetSaveReplayList,null,done)}
 catch(error){done(null)}
},
changeList:function(b){
 b.preventDefault();
 const tab=b.currentTarget.classList;
 if(this.closed60||this.playing60||a.isScrolled()||tab.contains("current"))return;
 this.read60=null;
 this.displayMode=tab.contains("attack")?"attack":tab.contains("defence")?"defence":"replay";
 this.refresh60();
 if(this.displayMode==="replay")this.getReplayList();
},
playReplayBtn:function(b){
 b.preventDefault();
 if(!a.isScrolled()&&!a.g_popup_instance)return play(this,b.currentTarget.dataset.replayId);
},
'''

# CN's command-based keyboard and clipboard are unavailable here. WK can
# edit a regular input, and a selectable ID works with clipboard access off.
_CONTROLS = '''
copyReplayBtn:async function(b){
 b.preventDefault();
 if(this.closed60||this.playing60||this.copying60||a.g_popup_instance||a.isScrolled())return;
 const id=b.currentTarget.dataset.replayId;
 if(!validId(id))return notice("回放 ID 无效。");
 this.copying60=true;
 let copied=false;
 try{await navigator.clipboard.writeText(id);copied=true}catch{}
 this.copying60=false;
 if(this.closed60||this.displayMode!=="replay"||a.g_popup_instance||this.playing60)return;
 new a.PopupClass({exClass:"copyReplayId",title:"回放 ID",content:
   (copied?"回放 ID 已复制。":"请长按下方回放 ID 复制。")+
   '<br><br><input readonly value="'+id+'" style="text-align:center;color:#333;font-size:24px;'+
   'pointer-events:auto!important;-webkit-user-select:text!important;user-select:text!important">',
   closeBtnText:"确定",popupType:"typeC"});
},
playReplayIdBtn:function(b){
 b.preventDefault();
 if(this.closed60||this.playing60||a.g_popup_instance||a.isScrolled())return;
 const popup=new a.PopupClass({title:"回放播放",content:a.doc.getElementById("replayPopParts").textContent,
   exClass:"replayPopup",decideBtnText:"播放",closeBtnText:"取消",popupType:"typeA",
   decideBtnEvent:click=>{
     click?.preventDefault();
     if(a.g_popup_instance!==popup||this.playing60||this.closed60||a.isScrolled())return;
     const id=a.doc.getElementById("replayInput").value.trim();
     popup.remove();
     return play(this,id)
   }},null,()=>{
     if(a.g_popup_instance!==popup)return;
     const input=a.doc.getElementById("replayInput");
     input.maxLength=10;input.autocapitalize="off";input.autocomplete="off";input.spellcheck=false;
     input.style.cssText+=";pointer-events:auto!important;-webkit-user-select:text!important;user-select:text!important";
     input.addEventListener("touchend",()=>input.focus());
     a.doc.getElementById("replayInputClearBtn").addEventListener(a.cgti,()=>{input.value="";input.focus()});
   });
},
'''


def stage_replay_ui60(web):
    def replace(code, start, stop, replacement):
        if code.count(start) != 1 or code.count(stop) != 1:
            raise ValueError(f'V60 replay UI anchor changed near {start[:50]}')
        left = code.index(start)
        right = code.index(stop, left + len(start))
        return code[:left] + replacement + code[right:]

    arena = Path(web) / 'js/view/arena'
    result = arena / 'ArenaResultView.js'
    code = result.read_text(encoding='utf8')
    code = replace(code, 'var h;return u.View.extend', '({events:function()',
                   'var h;' + _ART + 'return u.View.extend')
    code = replace(code, 'if(this.mirror59)window.__mgShown47?.(this.model)',
                   '},toggleTapBlock:', _SHOWN)
    code = replace(code, 'replayBtn:function(b){\nif(this.mirror59){',
                   'if(!b.currentTarget.classList.contains("off")', 'replayBtn:function(b){\n' + _SAVE)
    result.write_text(code, encoding='utf8')

    history = arena / 'ArenaHistoryView.js'
    code = history.read_text(encoding='utf8')
    code = replace(code, 'var h=function(b,c)', 'return k.View.extend', _ART + _HISTORY)
    code = replace(code, 'initialize:function(a)', 'render:function()', '''
initialize:function(mode){
 this.displayMode=["attack","defence","replay"].includes(mode)?mode:"attack";
 this.template=e.template(l);this.replayList=[];
 this.createDom();
 this.labels60();
 if(this.displayMode==="replay")this.getReplayList();
},
''')
    code = replace(code, 'getReplayList:function(b)', 'removeHandler:function(){', _LIST + _CONTROLS)
    code = replace(code, 'removeHandler:function(){', 'this.trigger("removeView")',
                   'removeHandler:function(){this.closed60=true;')
    history.write_text(code, encoding='utf8')
