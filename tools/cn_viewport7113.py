# SPDX-License-Identifier: GPL-3.0-only
"""Keep CN92's EAGL view, its WKWebView child and Cocos touches on one stage."""
from hashlib import sha256

LOAD_VIEW = (0x264f8c, 0x2653c0)
FRAME = 0x26504c


def apply_frame(image):
    # -[RootViewController loadView] computes the landscape game rect before
    # creating the side decorations, GL view or any child web view. Reuse its
    # existing zero-inset case. Do not resize those views independently later.
    start, end = LOAD_VIEW
    if (sha256(image[start:end]).hexdigest() != '95ff8626edd71df1297d9e1d68872438123a071f5c73f0fcec2fd183491e3142'
            or image[FRAME:FRAME+12] != bytes.fromhex('481ca24e 02000014 e803679e')):
        raise ValueError('Unexpected CN92 root view layout')
    image[FRAME:FRAME+4] = image[FRAME+8:FRAME+12]  # fmov d8,xzr


def stage_viewport7113(web):
    base = web / 'js/_common/base.js'
    code = base.read_text(encoding='utf8')
    start = 'b.ua.ios&&.53>d&&('
    end = 'b.ua.isIphoneXOrMore=!0);g.getFontData()'
    if code.count(start) != 1 or code.count(end) != 1:
        raise ValueError('Unexpected CN long-screen bootstrap')
    left, patch = code.split(start)
    patch, right = patch.split(end)
    if any(anchor not in patch for anchor in ('b.displayWidth=1280', '(c-36)/c', 'baseContainer', '1.25*window.innerHeight')):
        raise ValueError('Unknown CN viewport transform')
    # The hardware screen can be 19.5:9 but the web view has already been
    # constrained by the game to 16:9 (or narrower on iPad). Keep the regular
    # 1024px branch and derive page dimensions from the actual viewport.
    base.write_text(left + '/* viewport7113 */g.getFontData()' + right, encoding='utf8')
    entry = web / 'entry.js'
    code = entry.read_text(encoding='utf8')
    old = 'width=1024, user-scalable=no'
    if code.count(old) != 1:
        raise ValueError('Unexpected CN client viewport')
    entry.write_text(code.replace(old, old + ', viewport-fit=cover'), encoding='utf8')
    stage_thumbnails7113(web)
    from cn_panels7114 import stage_panels7114
    stage_panels7114(web)


def stage_thumbnails7113(web):
    """Preserve the shipped eight-image window. Recheck it on actual visibility changes."""
    from cn_web_v17 import once
    path = web / 'js/view/memoria/UserMemoriaListPartsView.js'
    code = path.read_text(encoding='utf8')
    # iScroll moves a transformed child. A scroll listener misses those moves.
    # IntersectionObserver is only a wakeup; the original test still owns
    # visibility, clipping and release of old listeners before reusing a slot.
    code = once(code, '    function schedule(delay) {', '''    var observer7113 = typeof IntersectionObserver === 'function' ?
        new IntersectionObserver(function () { schedule(0); }) : null;
    function schedule(delay) {
        if (!delay && timer !== null) { clearTimeout(timer); timer = null; }''')
    code = once(code, "            node.removeAttribute('data-cn-memoria-web-src');",
                """            node.removeAttribute('data-cn-memoria-web-src');
            node.decoding = 'async';
            if (observer7113) observer7113.observe(icon);""")
    code = once(code, 'if (!connected(e.node)) { release(e); continue; }',
                '''if (!connected(e.node)) {
                if (observer7113) observer7113.unobserve(e.icon);
                release(e); continue;
            }''')
    # CSS visibility and detached/reinserted panels don't always signal an
    # intersection transition. Keep a slower sweep for these cases.
    code = once(code, 'if (entries.length) schedule(120);',
                'if (entries.length) schedule(observer7113 ? 500 : 120);')
    path.write_text(code, encoding='utf8')
