# SPDX-License-Identifier: GPL-3.0-only
"""Restore the CN section-reward popup in historical Accomplish views."""
import json
from pathlib import Path
import re

from cn_web_v17 import once


def stage_rewards715(web):
    web = Path(web)
    # The 1042/1085/1106 selection-only header omits dates even though its
    # own 1.8.9 metadata() provides them. GlobalMenuView.getBadgeText needs
    # the full endAt before any controls (including rewards) can be used.
    engine = web / "engine.js"
    code = engine.read_text(encoding="utf8")
    header = "var header={eventId:ev.id,eventType:'ACCOMPLISH',name:ev.title,"
    code = once(code, header, header + "startAt:ev.startMinute+':00',endAt:ev.endMinute+':59',")
    name = "event/accomplish/EventAccomplishTop"
    path = web / "js" / (name + ".js")
    source = path.read_text(encoding="utf8")
    html = (web / "template" / (name + ".html")).read_text(encoding="utf8")
    button, = re.findall(r"""<div id=['"]schedulePopBtn['"][^>]*>\s*</div>""", html)
    schedule, = re.findall(r'<script [^>]*id="ScheduleTemp">.*?</script>', html, re.S)
    if schedule.count("<%= eventId %>") != 2 or "reward_list.png" not in schedule:
        raise ValueError("V71.5 unexpected Accomplish schedule markup")

    # In 1.8.9 only the 1027 edition calls the absent preloadImage and
    # PopupClass.init. Keep the embedded Chinese translation of its schedule.
    legacy, = re.findall(r"rewardPopup:function\(e\)\{[^\n]*?\}(?=,modelSend:function)", source)
    if "preloadImage(" not in legacy or ".init(" not in legacy:
        raise ValueError("V71.5 unexpected 1027 schedule handler")
    source = once(source, legacy, "rewardPopup:function(e){rewardPopup715(e,eventMaster.eventId)}")
    stock = re.findall(r"rewardPopup: function\(a\).*?(?=,\s*modelSend: function)", source, re.S)
    if len(stock) != 2 or stock[0] != stock[1] or "reward_list.png" not in stock[0]:
        raise ValueError("V71.5 unexpected Accomplish handlers")
    source = source.replace(stock[0], "rewardPopup: function(a){rewardPopup715(a,c.eventId)}")

    # The three later editions still bind #schedulePopBtn but omitted its
    # markup. Share the original button, popup template and stylesheet.
    marker = ";tri=(function(g, D, b, r, f, E, F, u, G, B, H, I)"
    prefix = "function historicalThree(){if(!tri){var a=args.slice();a[5]="
    start = source.index(prefix) + len(prefix)
    encoded = source[start:source.index(marker, start)]
    template = json.loads(encoded)
    logo = '<div id="eventLogo">'
    template = once(template, logo, button + logo) + schedule
    source = once(source, encoded, json.dumps(template, ensure_ascii=False))

    # 1019 has its own read-only view and two recorded challenge limits.
    howa = button + schedule.replace("<%= eventId %>", "1019")
    host = "host=common.doc.createElement('div');host.appendChild(node);"
    source = once(source, host, "node.insertAdjacentHTML('beforeend'," +
                  json.dumps(howa, ensure_ascii=False) + ");" +
                  "node.querySelector('#schedulePopBtn').addEventListener(common.cgti,"
                  "function(e){rewardPopup715(e,1019);});" + host)

    # Keep the original 12 positional arguments for the historical wrappers.
    # Use the same item component as the Daily Tower schedule.
    dep = 'QuestUtil".split(" "), function(){'
    source = once(source, dep, 'QuestUtil js/view/item/ItemImgPartsView".split(" "), function(){')
    helper = Path(__file__).with_name("cn_rewards715.js").read_text(encoding="utf8")
    marker = "var args=Array.prototype.slice.call(arguments),ajax=args[3],stock="
    split = "var ItemImgParts715=arguments[12],args=Array.prototype.slice.call(arguments,0,12),ajax=args[3],stock="
    path.write_text(once(source, marker, helper + "\n " + split), encoding="utf8")
    engine.write_text(code, encoding="utf8")
