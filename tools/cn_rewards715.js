// SPDX-License-Identifier: GPL-3.0-only
// Inside EventAccomplishTop's AMD factory. Opening a section list never
// requests a battle, mutates a master, or issues a reward.
function rewardPopup715(e,id){
  e.preventDefault();
  var common=args[2], page=ajax.getPageJson(), schedule=common.doc.getElementById("ScheduleTemp");
  if(common.isScrolled() || !schedule || !page || !(page.eventList||[]).some(function(row){
    return row.eventId===id && row.eventType==="ACCOMPLISH";
  }))return;
  var html=schedule.textContent;
  if(id===1019 && page.offlineHowahowa && page.offlineHowahowa.challenge===110){
    html=html.replace("/1019/reward_list.png","/1019/reward_list_a.png");
  }
  // The CN 1027 sheet belongs to the alternate edition accepted by the
  // import validator (ds). 1.8.9 settles MASTER.section.clearRewardCode,
  // e.g. five gems for 502701, not the ten printed on that sheet.
  var live=id===1027 && page.offlineAccomplishSelection;
  if(live)html=html.replace(/<img [^>]*\/1027\/reward_list\.png[^>]*>/,"");
  new common.PopupClass({popupType:"typeB",exClass:"rewardPopup"},html,function(){
    var owner=this, popup=owner.popupView.el, inner=popup.querySelector("#popScrollOuter .popScrollInner");
    var list=inner.querySelector("img"), header=popup.querySelector(".popupInner > img");
    if(header)header.alt="剧情关卡　　　　　　　　挑战关卡";
    function ready(){
      if(list)list.onload=list.onerror=null;
      if(common.g_popup_instance!==owner || !owner.popupView)return;
      if(live || !list || !list.naturalWidth)showSectionRewards715(page,id,inner);
      // Reset only this popup's scroller after its opening animation.
      setTimeout(function(){
        if(common.g_popup_instance!==owner || !owner.popupView)return;
        common.scrollSet("popScrollOuter","popScrollInner");
        common.scrollRefresh("popScrollOuter","popScrollInner",true);
      },500);
    }
    if(live || !list || list.complete)ready();
    else list.onload=list.onerror=ready;
  });
}

// Keep the original scroll area, header columns and item component. Only
// section clear rewards belong here, never quest first wins or missions.
function showSectionRewards715(page,id,inner){
  var doc=inner.ownerDocument, common=args[2], rows=[], nativeItems=false;
  function item(cell,s){
    var code=s.clearRewardCode, model=common.getRewardImgModel(code);
    var parts=code.split("_"), type=parts.shift();
    parts.pop();
    var key=parts.join("_"), data;
    if(type==="ITEM"){
      model.itemCode=key;
      data=(page.itemList||[]).find(function(x){return x.itemCode===key;});
    }else if(type==="GIFT"){
      model.genericId=Number(key);
      data=(page.giftList||[]).find(function(x){return x.id===model.genericId;});
      nativeItems=true;
    }else if(type==="PIECE" || type==="MAXPIECE"){
      data=(page.pieceList||[]).find(function(x){return x.pieceId===Number(key);});
      if(!data){cell.textContent=code;return;}
      model.piece=data;
      delete model.nativeimgkey;
    }else if(type!=="RICHE"){cell.textContent=code;return;}
    var name=type==="RICHE"?"诅咒晶片":data && (data.name||data.pieceName) ||
             s.clearReward && s.clearReward.displayName || key;
    cell.textContent=name+(type==="MAXPIECE"?"（满破）":"");
    var view=new ItemImgParts715({type:type,model:model});
    cell.appendChild(view.render().el);
  }
  var sections=(page.userSectionList||[]).map(function(row){return row.section;}).filter(function(s){
    return s && s.eventId===id && s.questType==="ACCOMPLISH";
  }).sort(function(a,b){return a.sectionId-b.sectionId;});
  ["NORMAL","CHALLENGE"].forEach(function(mode,column){
    var count=0;
    sections.forEach(function(s){
      if(s.parameter!=="ACCOMPLISHTYPE="+mode)return;
      var battles=(page.userQuestBattleList||[]).filter(function(row){
        var q=row.questBattle;
        return q && q.eventId===id && q.sectionId===s.sectionId;
      });
      count+=battles.length;
      if(!s.clearRewardCode || !battles.length)return;
      if(!rows[count])rows[count]=[];
      rows[count][column]=s;
    });
  });
  inner.textContent="";
  if(!rows.length){
    inner.textContent="本地缺少本期报酬表，请检查活动资源。";
    return;
  }
  var table=doc.createElement("table");
  table.className="sectionRewards715";
  var style=doc.createElement("style");
  style.textContent=".sectionRewards715{border-spacing:4px;border-collapse:separate;table-layout:fixed;width:876px;margin:-4px;font-size:20px}"+
    ".sectionRewards715 th,.sectionRewards715 td{height:70px;vertical-align:middle;background:white;border-radius:3px}"+
    ".sectionRewards715 th{width:168px;color:white;background:#c8a276;text-align:center}"+
    ".sectionRewards715 td{position:relative;color:#595959;text-align:left;padding:0 78px 0 14px}"+
    ".sectionRewards715 td:empty{background:#f1e6d4}"+
    ".sectionRewards715 .commonItemImgWrap{position:absolute;right:5px;top:4px;width:62px;height:62px}"+
    ".sectionRewards715 .commonItemImg{width:100%;height:100%;object-fit:contain}"+
    ".sectionRewards715 .quantity{position:absolute;bottom:-2px;right:0;font-size:17px;color:white;white-space:nowrap;"+
    "text-shadow:-1px -1px 1px #8a5f29,1px -1px 1px #8a5f29,-1px 1px 1px #8a5f29,1px 1px 1px #8a5f29}";
  inner.appendChild(style);
  rows.forEach(function(pair,n){
    var tr=table.insertRow(), title=doc.createElement("th");
    title.textContent="BATTLE "+n;
    tr.appendChild(title);
    for(var col=0;col<2;col++){
      var td=tr.insertCell();
      if(pair[col])item(td,pair[col]);
    }
  });
  inner.appendChild(table);
  if(nativeItems)args[4].getBaseData(common.getNativeObj());
}
