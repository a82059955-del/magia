# SPDX-License-Identifier: GPL-3.0-only
"""Restore native event media on return and retain the original shop currency and prices."""
import json
from pathlib import Path

from cn_assets715 import RERUN, index715
from cn_web_v17 import once


def _accomplish(src):
    # The history selection has readOnly=true even when battleStart is true.
    # Both Android and the CN web copy skip the opening **and** its media on
    # this branch. startCommand suppresses router.js's usual background/BGM.
    # Keep the opening/registration and shop restrictions entirely intact.
    marker = "function historical(){"
    src = once(src, marker, """function restoreAccomplish7118(app,cmd,event){
    if(!app.onScreen716("EventAccomplishTop",app.routeSerial716))return;
    var view=event&&event.viewParameterMap||{};
    // Android event-three-accomplish.js omits BG_IMG. Use the event's
    // own HOME_EV item and matching bg/web export from the CN pack.
    // For 1106 use the first listed background. Never replace an explicit
    // map background or persist this presentation choice in a save.
    var media={1042:"web_ev_1042_16071",1085:"web_ev_1085_21131",1106:"web_ev_1106_20561"};
    var stem=view.BG_IMG||event&&event.eventType==="ACCOMPLISH"&&media[event.eventId];
    var background=stem?stem+".ExportJson":app.background;
    var music=view.BGM||app.bgm;
    if(background)cmd.changeBg(background);
    if(music)cmd.startBgm(music);
 }
 """ + marker)
    src = once(src, '}):_init()},startCommand:function(){pageJson=',
               '}):(restoreAccomplish7118(common,cmd,eventMaster),_init())},startCommand:function(){pageJson=')
    # Keep router.js's music when the original BGM is unspecified.
    branch = 'a && !window.isLocal ? O(a, d) : A()'
    if src.count(branch) != 2:
        raise ValueError('Unexpected Accomplish opening dispatch')
    return src.replace(branch, 'a && !window.isLocal ? O(a, d) : (restoreAccomplish7118(b,f,c), A())')


def _shop(src):
    # ShopTopView has one tab, two writers of the reused balance icon and
    # detached price/details popups. Hook error/load once per AMD module.
    helper = Path(__file__).with_suffix('.js').read_text(encoding='utf8')
    keys = set(RERUN).union(*index715().values())
    images = sorted(Path(key).stem for key in keys if key.startswith('item/event/event_') and '_exchange' in key)
    helper = once(helper, '/* EVENT_ART7118 */[]', json.dumps(images, separators=(',', ':')))
    marker = 'var g,y=function(){k.endL2d();'
    src = once(src, marker, '\n' + helper + '\n' + marker)
    src = once(src, 'd.src=f.iconImgPath;d.className="tabItemIcon";',
               'd.className="tabItemIcon";shopIcon7118(d,f.iconImgPath);')
    balance = 'c.doc.getElementById("hasItems").getElementsByClassName("costIcon")[0]'
    for name in ('a', 'e'):
        src = once(src, balance + '.src=' + name + '.iconImgPath;',
                   'shopIcon7118(' + balance + ',' + name + '.iconImgPath);')
    return src


# Match Android's text-only handling of genuinely missing shop item, price
# and detail images. The original tab title occupies the empty icon space.
_STYLE = """
#ShopTop #btnWrap ul.btnScrollInner li.shopBtn.titleOnly7118 span{margin-left:14px;width:186px;text-align:center}
#ShopTop .cnRemainingLabel,#popupArea .cnRemainingLabel{box-sizing:border-box;color:#58415d;font-family:inherit;white-space:pre-line;overflow-wrap:anywhere;line-height:1.3;pointer-events:none;background:#fff7ed;border:1px solid #cbb4ca}
#ShopTop .cnRemainingItem,#popupArea .cnRemainingItem{display:flex;align-items:center;justify-content:center;width:100%;height:76px;max-width:100px;padding:4px;font-size:13px;text-align:center}
#popupArea .cnRemainingDetail{display:block;min-height:100px;padding:20px;font-size:20px;text-align:center}
#popupArea .cnRemainingFee{display:inline-block;vertical-align:middle;max-width:172px;padding:2px 4px;font-size:12px}
#popupArea .popupShop #shopPopMain .shopCurrencyRow.cnRemainingFeeRow>.shopCurrencyIcon{flex:1 1 auto;width:auto;height:auto}
"""


def _daily(src):
    marker = 'b.content.append(this.render().el);'
    return once(src, marker, marker + """
(function bindEventItem7118(img){
    if(!img||!img.dataset.cnMissingLabel)return;
    var name;
    function unavailable(){
        if(name||img.naturalWidth)return;
        name=document.createElement("span");
        name.className="shopItemImg c_gold";
        name.textContent=img.dataset.cnMissingLabel;
        name.style.cssText="display:flex;align-items:center;justify-content:center;text-align:center;font-size:15px;line-height:19px";
        img.after(name);
        img.style.display="none";
    }
    img.addEventListener("error",unavailable);
    img.addEventListener("load",function(){
        if(!name||!img.naturalWidth)return;
        name.remove();name=null;img.style.removeProperty("display");
    });
    if(img.complete)unavailable();
})(this.el.querySelector("#eventShopWrap img.shopItemImg"));
""")


def stage_shop7118(web):
    web = Path(web)
    for name, apply in (('js/event/accomplish/EventAccomplishTop.js', _accomplish),
                        ('css/shop/ShopTop.css', lambda s: s + _STYLE),
                        ('js/event/dailytower/EventDailyTowerTop.js', _daily),
                        ('js/view/shop/ShopTopView.js', _shop)):
        path = web / name
        path.write_text(apply(path.read_text(encoding='utf8')), encoding='utf8')
