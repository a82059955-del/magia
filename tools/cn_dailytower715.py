# SPDX-License-Identifier: GPL-3.0-only
"""Apply the Android 1.8.9 Daily Tower UI rules to the same Web46/48 code."""
from hashlib import sha256
from pathlib import Path

from cn_web_v17 import once

# CNOfflineActivitySimulationTemplates.java uses UTF-8 byte offsets. Apply
# only its matching rule and verify the upstream postimage, including CRLF.
_SCRIPT = 'js/event/dailytower/EventDailyTowerTop.js'
_BEFORE = '0b924d28d7ac97687af12bda2ce4dbb72e6e881edfed62530dfd77cf321572ed'
_AFTER = '8cc1db853d205bc4d7e4b8323b7484ff9053cafaa8d34193a4c84e4d6c7b06a4'
_EDITS = (
    (4356, 4356, 'if(!v.length){if(!b.isScrolled())new b.PopupClass({title:"玩法",content:"依次完成剧情关卡。"+(d.parameterMap.ENDLESSCHALLENGESECTIONID?"百祸挑战须至少3位魔法少女，不使用支援和续关。":""),closeBtnText:"确定",popupType:"typeC"});return;}'),
    (4477, 4477, 'if(d.cnOfflineSequentialSchedule){if(!b.isScrolled())new b.PopupClass({title:"剧情推进",content:"活动期间内按剧情顺序推进，完成前一节后开放下一节。",closeBtnText:"确定",popupType:"typeC"});return;}'),
    (6799, 6799, '&&(b.doc.querySelector(".itemNumWrap .num")'),
    (6813, 6813, ')'),
    (8460, 8469, "(function(u,rows){var s=u.section,e=s.eventId,f=(4000+e)*100+90;if([1010,1021,1028,1030,1040,1045,1054].indexOf(e)<0||s.sectionId!==f+1||s.parameter!=='DAILYTOWERTYPE=CHALLENGE'||typeof u.cnSameEditionChallengeAfter==='number'||!u.userId||rows.length!==2)return s;var v=rows[0]===u?rows[1]:rows[0],p=v&&v.section;return p&&v.userId===u.userId&&v.cnEarlierChallengeCaption===true&&v.canPlay===true&&v.sectionId===f&&p.sectionId===f&&p.eventId===e&&p.parameter===s.parameter?p:s;})(f,g[a])"),
    (8786, 8786, ',(function(t){if(!t)return;function fit(){if(!t.parentNode||!t.getClientRects().length)return;var prior=t.getAttribute("data-cn-fourline");if(prior){if(t.style.lineHeight!=="1.15")return;t.style.removeProperty("line-height");t.removeAttribute("data-cn-fourline");}if(t.style.lineHeight)return;var s=getComputedStyle(t),h=parseFloat(s.lineHeight),f=parseFloat(s.fontSize);if(!h||!f||Math.abs(f-20)>.1||Math.abs(h-26)>.1)return;if(t.offsetHeight>3.5*h&&t.offsetHeight<4.5*h){t.style.lineHeight="1.15";t.setAttribute("data-cn-fourline","1");}}fit();if(typeof requestAnimationFrame==="function")requestAnimationFrame(fit);if(document.fonts&&document.fonts.status==="loading")document.fonts.ready.then(fit);})(b.doc.querySelector(".serifFont"))'),
    (14355, 14355, '&&v.length'),
    (14409, 14458, 'var a=d.viewParameterMap.EVENT_CONSUME_ITEM_NAME,ticketHint=1040===Number(d.eventId)?"活动期间，通关消耗 AP 的主线等通常关卡可获得次数券。收集次数券后即可挑战活动关卡。":1216===Number(d.eventId)?"活动期间，通关消耗 AP 的主线等通常关卡可获得记忆之页。不消耗 AP 的关卡不会掉落记忆之页。":null;'),
    (14498, 14541, 'title:ticketHint?a+"的获取方法":a+"到手！",content:ticketHint||a+"已发放。'),
    (14796, 14796, 'if(!cnAtom&&z===505091&&d&&d.eventId===1050&&g&&g.challenge){var hdr=k.find(g.challenge,function(row){return row.sectionId===z;});if(hdr&&hdr.section&&hdr.section.eventId===1050&&hdr.section.charaId===1002&&hdr.section.cnNativeHeaderKey==="505022")a.key=hdr.section.cnNativeHeaderKey;}'),
    (16368, 16368, 'd.cnOfflineNaviList?d.cnOfflineNaviList.slice():'),
    (16410, 16410, '!d.cnOfflineNaviList&&'),
)

# Only these seven text-header editions have neither an event_pop nor a
# verified rerun equivalent. Their original story title art is installed.
_TEXT_IDS = (1166, 1183, 1186, 1190, 1191, 1194, 1196)


def _script(raw):
    if sha256(raw).hexdigest() != _BEFORE:
        raise ValueError('Unexpected Daily Tower script')
    for start, stop, text in reversed(_EDITS):
        raw = raw[:start] + text.encode('utf8') + raw[stop:]
    if sha256(raw).hexdigest() != _AFTER:
        raise ValueError('Daily Tower does not match the Android 1.8.9 UI')
    return raw


def _template(source, web):
    import json
    # Use the Chinese item names already shipped in this exact web release.
    # Keep the quantity binding, shopId guard and alternate routes intact.
    items = json.loads((web / 'js/libs/itemList.json').read_bytes())
    names = {row['itemCode']: row['name'] for row in items}
    labels = {str(i): names['EVENT_DAILYTOWER_%d_EXCHANGE_1' % i] for i in _TEXT_IDS}
    logo = '<img src="/magica/resource/image_web/event/dailytower/<%= eventId %>/logo.png" alt="">'
    title = """<% if(model.eventMaster.cnOfflineTextHeader){ %>
        <div class="cnOfflineEventTitle" style="max-width:310px;padding:14px 16px 28px;color:#694638;font-size:22px;line-height:30px;background:#fffd;border-radius:12px"><%- model.eventMaster.name %></div>
        <% }else{ %>""" + logo + '<% } %>'
    source = once(source, logo, title)
    image = '<img class="shopItemImg" src="/magica/resource/image_web/item/event/event_dailytower_<%= eventId %>_exchange_1.png">'
    coin = ('<% var coin715=' + json.dumps(labels, ensure_ascii=False) + '[eventId];'
            'if(coin715 && model.eventMaster.cnOfflineTextHeader){ %>'
            '<span class="shopItemImg c_gold" style="display:flex;align-items:center;justify-content:center;'
            'text-align:center;font-size:15px;line-height:19px"><%- coin715 %></span>'
            '<% }else{ %>' + image + '<% } %>')
    return once(source, image, coin)


def _menus(source):
    # A story strip has a different aspect ratio from a menu badge. Display
    # the same event portrait, name and countdown within the existing target.
    original = 'this.model.set({imagePath:a})},render:function(){this.$el.html(this.template({model:this.model.toJSON()}));'
    fallback = """var dailyId=Number(this.model.get('eventId'));
this.storyBadge715=this.eventType==='DAILYTOWER'&&this.model.get('cnOfflineTextHeader')!==false&&IDS715.includes(dailyId);
if(this.storyBadge715)a='/magica/resource/image_web/event/dailytower/'+dailyId+'/story_collection_title.png';
""".replace('IDS715', str(list(_TEXT_IDS)))
    style = """if(this.storyBadge715){
 var badge=this.el, img=badge.querySelector('img'), title=document.createElement('div');
 title.textContent=this.model.get('name')||this.model.get('shortName')||'剧情活动';
 title.style.cssText='padding:4px 6px;font-size:13px;line-height:16px;text-align:center;color:#684754';
 badge.style.cssText+=';height:150px;background:#fffcf3;border:2px solid #c6a672;border-radius:12px;box-shadow:0 2px 5px #4224';
 img.style.cssText='width:100%;height:54px;display:block;object-fit:cover;object-position:87% center;border-radius:10px 10px 0 0';
 badge.appendChild(title);
 badge.querySelector('.endAtText').style.bottom='4px';
 badge.setAttribute('aria-label',title.textContent);
}"""
    return once(source, original, fallback + original + style)


def _tabs(source):
    # CNOfflineCharaResultCompat.originalEventTabImages keeps six
    # edition-specific tabs even when those events use a text header.
    old = 'c.querySelector(".bg").style.background=b;'
    fallback = """if(d.eventType==="DAILYTOWER"&&d.cnOfflineTextHeader&&
 [1117,1127,1166,1183,1190,1191].indexOf(Number(d.eventId))<0){
 b="none";c.querySelector(".bg").textContent=d.name;
 c.querySelector(".bg").style.cssText="color:#fff;background-color:#926d93;padding:8px;font-size:16px;line-height:20px";
}else """
    return once(source, old, fallback + old)


def stage_dailytower715(web):
    web = Path(web)
    paths = {
        web / _SCRIPT: _script,
        web / 'template/event/dailytower/EventDailyTowerTop.html':
            lambda raw: _template(raw.decode(), web).encode(),
        web / 'js/view/user/GlobalMenuView.js': lambda raw: _menus(raw.decode()).encode(),
        web / 'js/quest/QuestUtil.js': lambda raw: _tabs(raw.decode()).encode(),
    }
    changes = {path: edit(path.read_bytes()) for path, edit in paths.items()}
    for path, data in changes.items():
        path.write_bytes(data)
