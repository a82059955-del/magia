// SPDX-License-Identifier: GPL-3.0-only
// ShopTopView, once per AMD module. Android CNOfflineRemainingDisplay keys
// its fallback on image failure. Also handle display-only tabs and shelves
// added after its fixed list. A later successful image always takes priority.
function resetShopImage7118(img){
    var saved=img.__shopFailure7118;
    if(!saved)return;
    if(saved.row)saved.row.classList.remove(saved.rowClass);
    if(saved.label)saved.label.remove();
    img.style.display=saved.display;
    delete img.__shopFailure7118;
}
function shopIcon7118(img,url){
    // The balance icon survives tab switches and amount refreshes.
    resetShopImage7118(img);
    img.src=url;
}
function missingShopImage7118(event){
    var img=event.target;
    if(img.tagName!=="IMG"||!img.isConnected||!img.complete||img.naturalWidth||img.__shopFailure7118)return;
    var src=img.getAttribute("src")||"",root="/magica/resource/image_web/";
    if(!src.startsWith(root)||!img.closest("#ShopTop,#popupArea .popupShop,#popupArea .popupDetail,#popupArea .completePop"))return;
    var key=src.slice(root.length),label=img.dataset.cnMissingLabel,kind,row,rowClass;
    if(img.matches(".tabItemIcon,.costIcon")&&key.startsWith("common/icon/")){
        // Only retry the *same* event currency in its full-sized item
        // form when that PNG is in the source catalog (e.g. 1120, 1184).
        var match=/^common\/icon\/event\/icon_(event_[a-z0-9_]+)_f\.png$/.exec(key);
        if(match&&eventArt7118.has(match[1])){
            img.src=root+"item/event/"+match[1]+".png";
            return;
        }
    }
    if(img.matches(".tabItemIcon,.costIcon")){
        if(img.classList.contains("tabItemIcon")){
            // Keep the existing title, badge and native clickable element.
            row=img.closest(".shopBtn");
            rowClass="titleOnly7118";
        }else if((row=img.closest(".shopCurrencyRow"))&&row.id!=="hasItems"){
            // Some historical offers have needItemId but no needItemMaster.
            // Use only the current shop's own name if its fee matches.
            if(!label){
                var current=document.querySelector("#ShopTop .shopBtn.current");
                var shop=current&&g&&g.shopList.find(function(model){
                    return String(model.shopId)===current.dataset.shoptype;
                });
                if(shop&&c.getIconImgPath(shop.itemId)===src)label=shop.name.replace(/＠/g,"");
            }
            kind="Fee";
            rowClass="cnRemainingFeeRow";
        }else{
            // Balance and list prices are already headed by the active
            // shop title. Never replace the quantity or the currency ID.
            row=null;
        }
    }else if(img.matches(".commonItemImg[data-cn-missing-label]")&&key.startsWith("item/")){
        kind="Item";
    }else if(img.hasAttribute("data-cn-missing-price")&&key.startsWith("page/shop/detail/")){
        kind="Detail";
        if(label)label+="\n"+img.dataset.cnMissingPrice;
    }else return;
    if(kind&&!label){kind=null;row=null;}
    var state=img.__shopFailure7118={display:img.style.display,row:row,rowClass:rowClass};
    if(row)row.classList.add(rowClass);
    if(kind){
        var node=state.label=document.createElement("span");
        node.className="cnRemainingLabel cnRemaining"+kind;
        node.textContent=label;
        img.after(node);
    }
    img.style.display="none";
}
var eventArt7118=new Set(/* EVENT_ART7118 */[]);
document.addEventListener("error",missingShopImage7118,true);
document.addEventListener("load",function(e){
    if(e.target.__shopFailure7118&&e.target.naturalWidth)resetShopImage7118(e.target);
},true);
