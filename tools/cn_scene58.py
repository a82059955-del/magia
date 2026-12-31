# SPDX-License-Identifier: GPL-3.0-only
"""Use the shipped Scene 0 DAY list on CN builds without scenario pages 1020–1024."""
from cn_web_v17 import once


def stage_scene58(web):
    root = web / 'js/quest/scene0'
    page = root / 'StorySelectAfterFilm1.js'
    buttons = root / 'parts/BtnListAfterFilm1.js'
    source = page.read_text(encoding='utf8')
    rows = buttons.read_text(encoding='utf8')
    # The native selector captures all touches, owns #commandDiv and removes
    # the back handler even when the CN engine cannot create its film layer.
    # Leave the global browser flag, normal ticket popup and story player alone.
    source = once(source, ' js/quest/scene0/parts/NativeAfterFilm1 ', ' ')
    source = once(source, 'h,k,l,u,m,n,p,q)', 'h,k,l,u,m,p,q)')
    source = once(source, 'a.NativeAfterFilm1=new n({pageModel:this.pageModel,_views:a});'
                  '$("#mainSec").append(a.NativeAfterFilm1.render().el);', '')
    source = once(source, 'window.isBrowser&&(a.BtnListAfterFilm1=new p({pageModel:this.pageModel,_views:a}));',
                  'a.BtnListAfterFilm1=new p({pageModel:this.pageModel,_views:a});')
    source = once(source, '"Scene0Top","StorySelectAfterFilm1"', '"Scene0Top","Scene0StorySelectAfterFilm1"')
    source = once(source, 'a.removeView&&a.removeView()});b()', 'a.removeView&&a.removeView()});a={};b()')

    # Film numbers diverge from Web section IDs after Film 12. Use the
    # catalog label, retaining the original web ID for selection and progress.
    rows = once(rows, 'listTitle:"フィルム"+a.id',
                '''listTitle:(function(){
                  var title=a.sectionInfo.section.title;
                  return /^film[0-9]+(-[0-9]+)?$/i.test(title)?
                    title.replace(/^film/i,"Film "):"Film "+a.nativeFilmNo
                })()''')
    # Each DAY needs its own view reference so leaving the page unbinds all
    # buttons, even for sparse days and multiple versions of the same film.
    if rows.count('e["BtnView"+f]') != 2:
        raise ValueError('Scene 0 DAY view anchor changed')
    rows = rows.replace('e["BtnView"+f]', 'e["BtnView"+f+"_"+c]')
    rows = once(rows, 'console.log("BtnViewModel",b.viewModel);', 'q.startSe(1002);')
    rows = once(rows, 'd.scrollSet("scrollWrap","scrollInner")',
                'd.scrollSet("scrollWrap","scrollInner");'
                'var count58=$("#BtnListAfterFilm1Sec .storyBtn").length;'
                'window.__mgStory18?.(count58?"loaded":"failed","271_scene0_days58",count58)')
    # Avoid retaining the previous profile's quest data in the AMD module.
    rows = once(rows, 'this.remove()}});var n=',
                'if(k===this.pageModel)k=e=null;this.remove()}});var n=')
    page.write_text(source, encoding='utf8')
    buttons.write_text(rows, encoding='utf8')
