# SPDX-License-Identifier: GPL-3.0-only
"""Keep announcements on the requesting home visit and fit the original popup."""
from pathlib import Path
from cn_web_v17 import once


def stage_announce7112(web):
    web = Path(web)
    path = web / 'js/_common/backboneCommon.js'
    src = path.read_text(encoding='utf8')
    helper = Path(__file__).with_suffix('.js').read_text(encoding='utf8')
    start = 'a.PopupClass=function(b,c,d,e){'
    src = once(src, start, '\n' + helper + '\n' + start)
    append = 'l("#popupArea").append(this.popupView.render().el);'
    src = once(src, append, append + 'if(this.popupModel.get("announce"))fitAnnounce7112(this);')
    remove = 'a.PopupClass.prototype.remove=function(){'
    src = once(src, remove, remove + 'this.releaseAnnounce7112?.();')
    path.write_text(src, encoding='utf8')

    # The initial list and the second AMD request resolve independently.
    # A late reply may otherwise replace the next screen's live popup.
    path = web / 'js/user/MyPage.js'
    src = path.read_text(encoding='utf8')
    marker = 'announcePopup:function(b){'
    src = once(src, marker, marker + 'if(f!==this||!a.onScreen716("MyPage",this.visit716))return;')
    marker = 'function(c,e,h,n){new a.PopupClass({title:"公告"'
    src = once(src, marker, 'function(c,e,h,n){if(f!==d||!a.onScreen716("MyPage",d.visit716))return;'
               'new a.PopupClass({title:"公告"')
    path.write_text(src, encoding='utf8')
