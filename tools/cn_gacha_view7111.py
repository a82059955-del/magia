# SPDX-License-Identifier: GPL-3.0-only
"""Bind presentation to the art family, independently of the lottery type."""
from pathlib import Path
from cn_web_v17 import once

# GachaTemp and GachaFooterTemp are compiled twice by the original page.
def inner(js):
    return r"""<%='<%""" + ('' if js.startswith('=') else ' ') + js + r""" %\>'%>"""


# The two 2022 swimsuit ladders inherit RARE on Android and have no
# IMAGE_DETAIL. Keep the original RARE portrait, SD, footer and label.
# Restrict the alternate composition to the other historical posters.
PICKUP = '''function pickupArtwork7112(m){
  return m.gachaType==="RARE" && m.id!==210 && !m.offlineMissingOriginalChara &&
    !(m.offlineSimulation && m.offlineSimulation.contractPolicy==="jp-swimsuit-solo-2022-v1") &&
    m.imageChara && m.imageChara!=="gacha_001_card" && /^gacha_[0-9]+_card$/.test(m.imageChara);
}'''

# The old selection posters include probability or end-date claims that
# do not match the offline catalog. Use only the composition and title slot.
FLAGS = '''
var chosen7111 = this.selectableCardId || this.selectablePieceIdList;
var select7111 = /^SELECTABLE_(MEMORIA_)?PICKUP$/.test(model.gachaType);
var poster7111 = select7111 && model.offlineMissingOriginalBanner &&
  [1569,1570,1571,1572,1583,1614,1804,1836].indexOf(model.id)!==-1;
var group7111 = poster7111 && model.id<=1572 && !chosen7111;
var specialty7111 = pickupArtwork7112(model);
'''

TITLE = '''<div class="name7111">''' + inner('= _.escape(model.displayTitle || "")') + '''</div>'''

# Use the actual five featured cards from this schedule, in catalog order.
# The 27 eligible choices still come from selectableCharaList in the CN view.
GROUP = '''<div class="lineup7111">''' + inner('_.each(model.displayCardList,function(v){') + '''
<img alt="" src="/magica/resource/image_native/card/image/card_''' + inner('= Number(v.cardId)') + '''_m.png">
''' + inner('})') + '''</div>'''


def guard_redraw7112(web):
    # The last step is still present in the refreshed list with enable=false.
    # GachaResult normally matches only the bean and id, then binds GachaBtnView
    # directly to #onceMore, outside GachaTop's disabled-button CSS.
    result = web / 'js/gacha/GachaResult.js'
    src = result.read_text('utf8')
    match = 'if(b.playedGachaPrm.gachaBeanKind==d.beanKind)'
    src = once(src, match, 'if(c.enable!==false&&d.enable!==false&&b.playedGachaPrm.gachaBeanKind==d.beanKind)')
    result.write_text(src, 'utf8')
    button = web / 'js/view/gacha/GachaBtnView.js'
    src = button.read_text('utf8')
    src = once(src, 'a=this.model.toJSON();if(!(this.checkCapacity()',
               'a=this.model.toJSON();if(a.enable===false)return;if(!(this.checkCapacity()')
    src = once(src, 'gachaStart:function(a){var c=this.model.toJSON();if(!this.drawFlg)',
               'gachaStart:function(a){var c=this.model.toJSON();if(c.enable!==false&&!this.drawFlg)')
    button.write_text(src, 'utf8')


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
    src = once(src, 'var promo210 =', ' '.join((PICKUP + FLAGS).split()) + ' var promo210 =')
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
    template.write_text(src, 'utf8')
    guard_redraw7112(web)

    js = web / 'js/view/gacha/GachaTopView2.js'
    src = js.read_text('utf8')
    src = once(src, 'var u=n.Model.extend', PICKUP + '\nvar u=n.Model.extend')
    src = once(src, 'a=a+b.gachaType;', '''a=a+b.gachaType;
        if(pickupArtwork7112(b))a="PICKUP";
        if(b.offlineMissingOriginalBanner && /^SELECTABLE_/.test(b.gachaType))a+=" poster7111";
        ''')
    # Use the CN pickup rotation for pools which have a composite poster,
    # including the two-character pickups. No animationend on a missing card.
    src = once(src, 'if("PICKUP"===this.gachaModel.toJSON().gachaType||',
               'if(this.gachaView.el.classList.contains("PICKUP")||')
    js.write_text(src, 'utf8')
    style = web / 'css/gacha/GachaTop.css'
    extra = Path(__file__).with_name('cn_gacha_view7111.css').read_text('utf8')
    style.write_text(style.read_text('utf8') + '\n' + extra, 'utf8')
