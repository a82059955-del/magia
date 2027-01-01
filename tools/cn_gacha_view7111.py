# SPDX-License-Identifier: GPL-3.0-only
"""Bind presentation to the art family, independently of the lottery type."""
from pathlib import Path
from cn_web_v17 import once

# GachaTemp and GachaFooterTemp are compiled twice by the original page.
def inner(js):
    return r"""<%='<%""" + ('' if js.startswith('=') else ' ') + js + r""" %\>'%>"""


# Android tools/swimsuit-solo-2022.js inherits RARE, then assigns a full
# composition to imageChara. It does not provide viewParameterMap.IMAGE_DETAIL.
# Do not invent a file name, set that key, or change the bean, group or odds.
STEP = '''function swimsuit7111(m){
  var base=m.id>=1063 && m.id<=1067 ? 1063 : m.id>=1072 && m.id<=1076 ? 1072 : 0;
  return base && m.gachaType==="RARE" && m.imageChara==="gacha_"+base+"_card" &&
    m.gachaGroupId===1600000000+base && m.offlineSimulation &&
    m.offlineSimulation.contractPolicy==="jp-swimsuit-solo-2022-v1" ? m.id-base+1 : 0;
}'''

# The old selection posters include probability or end-date claims that
# do not match the offline catalog. Use only the composition and title slot.
FLAGS = '''
var chosen7111 = this.selectableCardId || this.selectablePieceIdList;
var select7111 = /^SELECTABLE_(MEMORIA_)?PICKUP$/.test(model.gachaType);
var poster7111 = select7111 && model.offlineMissingOriginalBanner &&
  [1569,1570,1571,1572,1583,1614,1804,1836].indexOf(model.id)!==-1;
var group7111 = poster7111 && model.id<=1572 && !chosen7111;
var specialty7111 = model.gachaType==="RARE" && model.id!==210 && !model.offlineMissingOriginalChara &&
  model.imageChara && model.imageChara!=="gacha_001_card" && /^gacha_[0-9]+_card$/.test(model.imageChara);
var paid7111 = swimsuit7111(model);
'''

DETAIL = '''
<div class="paidSteps7111">
  <div>付费限定 · 五阶十连</div>
  <div>''' + inner('_.each([30,50,100,200,200],function(cost,i){') + '''
    <span class="''' + inner('= i+1===paid7111 ? "c_pink" : "c_white"') + '''">''' + inner('= cost') + '''</span>
  ''' + inner('})') + ''' 魔法石</div>
  <div>每阶赠调整屋币 ×10</div>
  <div>第 3～5 阶各赠日常币 ×10</div>
  <div>第 4、5 阶各赠彩虹宝珠 ×1</div>
  <div>第 5 阶必得随机★4魔法少女一位</div>
</div>'''

TITLE = '''<div class="name7111">''' + inner('= _.escape(model.displayTitle || "")') + '''</div>'''

# Use the actual five featured cards from this schedule, in catalog order.
# The 27 eligible choices still come from selectableCharaList in the CN view.
GROUP = '''<div class="lineup7111">''' + inner('_.each(model.displayCardList,function(v){') + '''
<img alt="" src="/magica/resource/image_native/card/image/card_''' + inner('= Number(v.cardId)') + '''_m.png">
''' + inner('})') + '''</div>'''


def paid_labels7111(src):
    # The same schedule label is also printed in the confirmation dialog.
    # Keep line breaks and the STEP number supplied by the active schedule.
    value = '(model.displayTitle || "").replace(/有[償偿]/g, "付费")'
    src = once(src, inner('= model.displayTitle'), inner('= ' + value))
    return once(src, 'var displayTitle = model.displayTitle.replace(',
                'var displayTitle = ' + value + '.replace(')


def stage_view7111(web):
    # Keep the costume attached to the kind when handing its animation to CN.
    # The four original paths use three distinct variable names. The fourth
    # (event-specific) path and the Christmas override already supply their ID.
    engine = web / 'engine.js'
    src = engine.read_text('utf8')
    for start, kind in [('gachaAnimation:{', 'kind'), ('var animation={', 'kind'), ('var animation={', 'q.kind')]:
        needle = start + 'live2dDetail:' + kind + '.live2dDetail,'
        src = once(src, needle, needle + 'live2dId:' + kind + '.live2dId,')
    engine.write_text(src, 'utf8')

    template = web / 'template/gacha/GachaTop.html'
    src = template.read_text('utf8')
    src = once(src, 'var promo210 =', ' '.join((STEP + FLAGS).split()) + ' var promo210 =')
    src = once(src, 'var isStepup = (gachaModelJson.viewParameterMap',
               ' '.join(STEP.split()) + ' var isStepup = swimsuit7111(gachaModelJson) || (gachaModelJson.viewParameterMap')
    src = once(src, inner('if(isStepup) {'), inner('if(paid7111) {') + DETAIL + inner('} else if(isStepup) {'))
    src = once(src, 'if(!isStepup)', 'if(!isStepup && !paid7111)')
    src = once(src, 'if(model.gachaType.indexOf("RARE")',
               'if(!specialty7111 && model.gachaType.indexOf("RARE")')
    src = once(src, inner('if(!promo210 && !promo216 && !model.offlineMissingOriginalChara) {'),
               inner('if(group7111) {') + '<div id="gachaPickUpWrap"><img alt="" src="' +
               '/magica/resource/image_web/gacha/gacha_' + inner('= model.id') + '_card.png"></div>' +
               inner('} else if(!promo210 && !promo216 && !model.offlineMissingOriginalChara) {'))
    src = once(src, inner('} else if(!promo216 && !model.offlineMissingOriginalBanner) {'),
               inner('} else if(poster7111 && chosen7111) {') + TITLE +
               inner('} else if(!promo216 && !model.offlineMissingOriginalBanner) {'))
    large = inner('if(!model.offlineMissingOriginalBanner) {')
    src = once(src, large, inner('if(poster7111) {') + TITLE + inner('} else if(!model.offlineMissingOriginalBanner) {'))
    src = once(src, 'src="/magica/resource/image_web/banner/announce/banner_0200_m.png" alt="">',
               'src="/magica/resource/image_web/banner/announce/banner_0200_m.png" alt="">' + GROUP)
    src = once(src, 'top:122px;bottom:auto;', 'top:60px;bottom:auto;')
    title = inner('if(promo216) {') + '\n                <img'
    src = once(src, title, inner('if(poster7111) {') + TITLE + inner('} else if(promo216) {') + '\n                <img')
    # Give WebKit a URL as it parses the image, even on a cached native key.
    # Retain data-src and data-nativeimgkey so the shared L/M retry still runs.
    for token in ('this.selectableCardId', 'card.cardId', 'pieceId'):
        needle = 'data-src='
        line, = [line for line in src.splitlines() if needle in line and token+' ' in line
                 and ('displayCard' in line or '_c.png' in line)]
        value = line.split(needle, 1)[1].rsplit('>', 1)[0]
        src = once(src, line, line.replace(needle, 'src='+value[0]+'/magica/'+value[1:]+' '+needle))
    template.write_text(paid_labels7111(src), 'utf8')

    js = web / 'js/view/gacha/GachaTopView2.js'
    src = js.read_text('utf8')
    src = once(src, 'var u=n.Model.extend', STEP + '\nvar u=n.Model.extend')
    src = once(src, 'a=a+b.gachaType;', '''a=a+b.gachaType;
        if(swimsuit7111(b))a="STEPUP paid7111";
        else if(b.gachaType==="RARE" && b.id!==210 && !b.offlineMissingOriginalChara &&
          b.imageChara!=="gacha_001_card" && /^gacha_[0-9]+_card$/.test(b.imageChara))a="PICKUP";
        if(b.offlineMissingOriginalBanner && /^SELECTABLE_/.test(b.gachaType))a+=" poster7111";
        ''')
    src = once(src, '0>=this.gachaView.dispCharaDataList.length||', 'swimsuit7111(a)||0>=this.gachaView.dispCharaDataList.length||')
    src = once(src, '$(b.doc.querySelector("#charaData")).html();',
               'if(swimsuit7111(a))return;$(b.doc.querySelector("#charaData")).html();')
    # Use the CN pickup rotation for pools which have a composite poster,
    # including the two-character pickups. No animationend on a missing card.
    src = once(src, 'if("PICKUP"===this.gachaModel.toJSON().gachaType||',
               'if(this.gachaView.el.classList.contains("PICKUP")||')
    js.write_text(src, 'utf8')
    style = web / 'css/gacha/GachaTop.css'
    extra = Path(__file__).with_name('cn_gacha_view7111.css').read_text('utf8')
    style.write_text(style.read_text('utf8') + '\n' + extra, 'utf8')
