# SPDX-License-Identifier: GPL-3.0-only
"""Translate text baked into the verified 1164 / 1075 help pages and raid HUD.

Keep the supplied illustrations, original carousel, arrows and callbacks.
Coordinates are local to the 1024 x 498 TutorialNavi slide, never the screen.
"""
from html import escape
from pathlib import Path

from cn_web_v17 import once


# x, y, w, h, translation. Each label covers only its original callout.
_TOWER = [
    [(111, 23, 676, 52, '参加「丽与秘密与送别会」活动关卡！'),
     (149, 116, 332, 81, '消耗 AP 挑战活动关卡，\n收集「回忆留言」。'),
     (638, 113, 278, 66, '在限定商店用「回忆留言」\n兑换道具。'),
     (375, 233, 170, 36, '回忆留言')],
    [(111, 23, 676, 52, '挑战三种活动关卡！'),
     (156, 104, 526, 31, '剧情关卡'), (386, 145, 216, 58, '剧情分为前后两篇，\n分阶段开放。'),
     (435, 226, 310, 55, '完成全部剧情关卡，\n获得限定记忆结晶！'),
     (157, 299, 307, 30, '挑战关卡'), (597, 299, 305, 30, 'EX 挑战关卡'),
     (145, 397, 339, 57, '通关高难度关卡，\n获得更多「回忆留言」！'),
     (580, 397, 295, 57, '组建最强队伍，\n挑战超高难度关卡！')],
    [(111, 23, 676, 52, '收集「回忆留言」，兑换丰厚奖励！'),
     (129, 149, 171, 37, '回忆留言'),
     (292, 389, 609, 65, '继续收集「回忆留言」，完成限时任务，\n还可获得魔法石和命运之瓶！')],
    [(111, 23, 676, 52, '挑战特别关卡！'), (379, 84, 270, 32, '原活动于 7 月 4 日追加'),
     (380, 121, 265, 37, '百祸挑战关卡'),
     (188, 165, 653, 34, '敌人波次更多，合理编队是通关的关键！'),
     (137, 385, 349, 63, '要在连续战斗中取胜，\n拥有回复能力的魔法少女很重要！'),
     (535, 352, 84, 26, '战斗记录'),
     (529, 386, 383, 63, '可以查看以往的回合数和编队。\n试着用更少的回合通关吧！')],
    [(111, 23, 676, 52, '属性特殊强化！'),
     (110, 90, 707, 40, '指定魔法少女在活动关卡中可获得特殊强化。'),
     (286, 234, 109, 36, '可以切换'),
     (562, 134, 344, 115, '觉醒、限界突破和等级达到上限，\n并获得潜在能力和潜在技能。'),
     (613, 289, 245, 30, '本次特殊强化对象'),
     (635, 329, 188, 51, '有爱丽'),
     (152, 404, 720, 37, '特殊强化期间，魔法少女使用各关卡指定的记忆结晶。')],
]
_RAID = [
    [(111, 13, 590, 49, '探索地图，推进剧情！'),
     (91, 70, 585, 45, '选择区域，完成活动关卡！'),
     (398, 347, 551, 68, '完成任意一场战斗即可前往下一区域。\n后半区域于 11 月 6 日 16 时开放。'),
     (137, 421, 116, 31, '此外……'),
     (195, 441, 630, 36, '推进剧情，还会出现高难度挑战区域！')],
    [(111, 13, 590, 49, '挑战区域任务！'),
     (91, 70, 665, 45, '活动关卡是有回合限制的特殊战斗。'),
     (90, 375, 624, 60, '可反复挑战以完成区域任务。\n完成一定数量的区域任务，就会出现首领区域！'),
     (590, 441, 358, 38, '击败首领是最后的关键……？')],
    [(111, 13, 590, 49, '赢取丰厚奖励！'),
     (85, 81, 211, 35, '开膛手小姐的传说'), (528, 81, 164, 35, '区域旗帜'),
     (66, 373, 448, 55, '在活动关卡收集「开膛手小姐的传说」，\n兑换丰厚奖励！'),
     (524, 373, 465, 55, '完成区域任务获得「区域旗帜」，\n兑换感情碎片等珍贵素材！'),
     (197, 430, 595, 58, '活动后半开始时，商店还会追加新商品！')],
]


def _slides(kind, number, slides):
    blocks = []
    for index, labels in enumerate(slides, 1):
        blocks.append('<% if(img==="navi_' + str(index).zfill(2) + '"){ %>')
        for k, (x, y, w, h, text) in enumerate(labels):
            lines = text.splitlines()
            size = min(26 if not k else 21, int((w-6)/max(map(len, lines))), int((h-3)/len(lines)/1.18))
            assert size >= 14 and x+w <= 1024 and y+h <= 498
            style = f'left:{x}px;top:{y}px;width:{w}px;height:{h}px;font-size:{size}px'
            # Reuse the colours of the original section banners.
            stripe = {
                '剧情关卡': '#ed6070,#f78587', '挑战关卡': '#0077db,#03abf3',
                'EX 挑战关卡': '#f08a24,#f9af37', '百祸挑战关卡': '#8029ef,#5c84fb',
                '可以切换': '#009c59,#009c59', '本次特殊强化对象': '#008f5c,#00945c',
                '有爱丽': '#60bda2,#68c6aa', '回忆留言': '#b368dc,#a450cc',
                '开膛手小姐的传说': '#fd6e24,#ff9234', '区域旗帜': '#fd6e24,#ff9234',
            }.get(text)
            if not k:
                stripe = '#b676dc,#d895dc' if kind == 'dailytower' else '#244831,#69a957'
            if stripe:
                style += ';background:linear-gradient(90deg,' + stripe + ');color:white;border-radius:0'
            blocks.append('<span class="cnGuide7111" style="' + style + '">' +
                          '<br>'.join(map(escape, lines)) + '</span>')
        blocks.append('<% } %>')
    if kind == 'dailytower':
        blocks.append('<span class="cnGuide7111" style="left:834px;top:6px;width:140px;'
                      'height:91px;font-size:18px">丽与秘密<br>与送别会</span>')
    return ('<% if(model.eventType==="' + kind + '"&&Number(model.eventId)===' + str(number) +
            '){ %>' + ''.join(blocks) + '<% } %>')


def stage_event_labels7111(web):
    web = Path(web)
    path = web / 'template/tutorial/TutorialNavi.html'
    raw = path.read_text('utf8')
    end = "/<%= model.eventId %>/<%= img %>.png' alt=''></div>"
    event = "src='/magica/resource/image_web/event/<%= model.eventType %>" + end
    labels = _slides('dailytower', 1164, _TOWER) + _slides('singleraid', 1075, _RAID)
    path.write_text(once(raw, event, event.removesuffix('</div>') + labels + '</div>'), 'utf8')
    css = web / 'css/_common/common.css'
    with css.open('a', encoding='utf8') as f:
        f.write("""
#naviCarousel .imgWrap .elm .cnGuide7111 {
 position:absolute;display:flex;align-items:center;justify-content:center;
 pointer-events:none;text-align:center;line-height:1.18;font-weight:bold;
 background:#fff;color:#714588;border-radius:6px;text-shadow:none;
}
""")
    # Use these two text slots even on older archive maps. The adjacent
    # star art, DOM counters and clear animations retain their original IDs.
    css = web / 'css/event/singleraid/EventSingleRaidTop.css'
    with css.open('a', encoding='utf8') as f:
        f.write("""
#EventSingleRaidTop #areaCompleteNum::before,
#EventSingleRaidSelect #areaMissionWrap .missionState::after {
 position:absolute;pointer-events:none;text-align:center;color:white;
 background:#403468;font-weight:bold;font-size:16px;line-height:22px;
 text-shadow:0 1px 3px #9a64ff;
}
#EventSingleRaidTop #areaCompleteNum::before {
 content:"区域任务\\A完成数";white-space:pre;left:74px;top:0;width:100px;height:44px;
}
#EventSingleRaidSelect #areaMissionWrap .missionState::after {
 content:"区域任务";left:106px;top:15px;width:127px;height:23px;
}
""")
