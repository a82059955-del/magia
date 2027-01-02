# SPDX-License-Identifier: GPL-3.0-only
"""Keep the character controls inside the 1024-wide game stage."""
from cn_web_v17 import once


def stage_character7116(web):
    # CharaCommon is installed by the character screens only. The global
    # stylesheet also serves teams, training and patrol, so leave it alone.
    path = web / 'css/chara/CharaCommon.css'
    css = path.read_text(encoding='utf8')
    if ('#btnArea.top ul li.composeAttribute{width:100px;height:152px;top:269px;right:119px}' not in css
            or '#btnArea.charaDetail li.composeAttribute{top:340px;right:-4px}' not in css):
        raise ValueError('Unexpected character button geometry')

    # The intro animates transform with fill-mode:forwards. Keep the scale
    # through that animation as well as the base-container fade. Only the
    # top screen moves the status card and the two buttons immediately below.
    css = once(css, '@-webkit-keyframes chara_data_slide_in{0%{opacity:.3;-webkit-transform:translate(-252px)}'
               'to{opacity:1;-webkit-transform:translate(0,0)}}',
               '@-webkit-keyframes chara_data_slide_in{0%{opacity:.3;-webkit-transform:translate(-252px) scale(var(--statusScale,1))}'
               'to{opacity:1;-webkit-transform:translate(0,0) scale(var(--statusScale,1))}}')
    # The six top buttons extend beyond the authored wrapper (-22 to +421).
    # Scale the cluster, preserving the clipped diamonds, labels and touches.
    # Keep the native mini-character and its animation hotspot unchanged.
    css += """
#charaData.top{--statusScale:.95;left:10px;transform-origin:top left;transform:scale(var(--statusScale))}
#CharaTop #leaderChangeBtn{top:374px;left:54px;transform:scale(.95)}
#CharaTop #poseChangeBtn{top:354px;left:229px;transform:scale(.95)}
#CharaTop #btnArea.top{top:calc(50% - 210px);transform-origin:center top;transform:scale(.86)}
#btnArea.charaDetail{top:60px;right:10px;transform-origin:right top;transform:scale(.95)}
"""
    # scrollSetX adds unscaled clientX deltas to the list transform. Resize
    # the frame and ten 80px slots in layout units and scale each icon, never
    # the moving list or its viewport. Fit the complete 1038x115 frame image.
    css += """
#charaListWrap{width:1000px;right:12px;bottom:8px}
#charaListWrap #charaList{left:0;width:100%;height:100%;background-size:100% 100%}
#charaListWrap #charaList #charaListScrollWrap{left:18px;width:800px;padding-top:15px}
#charaListWrap #charaList .list li.userCharaIcon{margin-right:2px;transform:scale(.95)}
#charaListWrap #sortBtn,#charaListWrap #sortPopup{right:12px;transform-origin:right center;transform:scale(.95)}
#charaListWrap #sortBtn{top:9px}
#charaListWrap #sortPopup{bottom:9px}
#charaListWrap .orderBtn{top:5px;right:14px;bottom:auto;transform-origin:right top;transform:scale(.90)}
body.ios #charaListWrap .orderBtn.touch{transform:scale(.86)}
"""
    path.write_text(css, encoding='utf8')
