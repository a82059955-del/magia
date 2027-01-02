# SPDX-License-Identifier: GPL-3.0-only
"""Mobile WebKit: python tools/test_cn_raid719.py <staged www/magica> [webkit-or-chromium]."""
import json
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import sync_playwright


def check_drag(page, event, rows=False):
    # Feed a stationary tap target the whole gesture, as WebKit does. A
    # swipe that ends back on a pin must not become a selection.
    box = page.locator('.rows715' if rows else '.raid715 #mapWrap')
    if event in ('1075', '1122'):
        box.wait_for()
    if not box.is_visible():
        assert event not in ('1075', '1122'), event
        return
    result = box.evaluate("""el=>{
      const target=el.querySelector('[data-area715]')||el;
      const left=el.scrollLeft,top=el.scrollTop,rect=el.getBoundingClientRect();
      const dx=left>80?48:-48,dy=top>80?36:-36;
      const moved=(type,x,y)=>{
        const e=new Event(type,{bubbles:true,cancelable:true});
        const point={identifier:7,clientX:300+x,clientY:300+y};
        e.changedTouches=[point]; e.touches=type==='touchend'?[]:[point];
        target.dispatchEvent(e);
        return e.defaultPrevented;
      };
      moved('touchstart',0,0);
      moved('touchmove',dx,dy);
      const sx=el.clientWidth/rect.width,sy=el.clientHeight/rect.height;
      const x=el.scrollWidth===el.clientWidth||Math.abs(el.scrollLeft-left+dx*sx)<2;
      const y=el.scrollHeight===el.clientHeight||Math.abs(el.scrollTop-top+dy*sy)<2;
      const changed=el.scrollLeft!==left||el.scrollTop!==top;
      moved('touchmove',0,0);
      const ended=moved('touchend',0,0);
      return {x,y,changed,ended,restored:el.scrollTop===top&&el.scrollLeft===left};
    }""")
    assert all(result.values()), (event, rows, result)
    assert box.is_visible() and not page.locator('#EventSingleRaidSelect:visible').count(), event


def rumors_menu(page, web, fixtures):
    # Use CN's real button, direct back handler and delegated menu handler.
    # The template starts disabled, then is made interactive after init.
    common = (web / 'js/_common/backboneCommon.js').read_text('utf8')
    handlers = common[common.index('a.addBackHandler=function'):common.index('var M={GachaTop:')]
    view = (web / 'js/view/user/GlobalMenuView.js').read_text('utf8')
    delegate = view[view.index('backLinkHandler:function'):view.index(',apPopup:function')]
    template = (web / 'template/base/GlobalMenu.html').read_text('utf8')
    button = template[template.index('<span id="globalBackBtn"'):template.index('<div id="status">')]
    page.evaluate('''button=>{
      const a=app,l=$,y={startSe:id=>sounds.push(id)};
      ''' + handlers + '''
      const menu=$('<div id="globalMenuContainer"><div id="globalMenu"></div></div>').appendTo(document.body);
      app.backLinkHandler=()=>{throw Error('duplicate back')};
      menu.on(a.cgti,'.backLinkBtn',({''' + delegate + '''}).backLinkHandler);
      app.setGlobalView=()=>menu.find('#globalMenu').html('<div class="user">'+button+'</div>');
      app.tapBlock=value=>{window.blocked=value};
    }''', button)
    home = (web / 'css/user/MyPage.css').read_text('utf8')
    quest = ''.join((web / 'css/quest' / name).read_text('utf8')
                    for name in ('MainQuest.css', 'QuestCommon.css'))
    for event in ('1075', '1122'):
        for prefix, prior in (('#', home), ('#/', quest)):
            page.evaluate("css=>{app.setStyle(css);app.setGlobalView()}", prior)
            assert page.locator('#globalBackBtn').is_hidden() == (prior == home)
            page.evaluate("""([p,prefix])=>{
              location.hash=prefix+'EventSingleRaidTop';
              window.model=p;window.rumors=p.offlineRumorsFirst||p.offlineRumorsReplay;
              delete rumors.localSequence;
              window.posts=[];window.isBrowser=false;
              app.questBattleModel=null;app.routeSerial716++;
              raid.init();
            }""", [fixtures[event], prefix])
            assert page.locator('#globalBackBtn.off').count() == 1
            assert not page.locator('.home715:visible,.rback:visible').count()
            page.evaluate("document.querySelector('#globalBackBtn').classList.remove('off')")
            assert page.locator('#globalBackBtn').is_visible(), event
            page.evaluate("document.querySelector('#content').style.cssText='width:1024px;height:576px;transform:scale(.75)'")
            check_drag(page, event)
            page.evaluate("document.querySelector('#content').style.cssText=''")
            page.locator('.pin715:visible,.group715:visible [data-area715]').first.tap()
            page.locator('#EventSingleRaidSelect').wait_for()
            page.evaluate("app.setGlobalView()")
            assert not page.locator('.home715:visible,.rback:visible').count()
            page.evaluate("sounds.length=0")
            page.locator('#globalBackBtn').tap()
            page.locator('.raid715:visible').wait_for()
            assert page.evaluate('sounds') == [1003]
            assert page.evaluate('location.hash') == prefix + 'EventSingleRaidTop'
            page.locator('#archiveBtn').tap()
            assert page.evaluate('location.hash') == '#/StoryCollection/' + event
            assert page.evaluate('!posts.length')
            page.evaluate('raid.remove(()=>{})')
            page.evaluate("""prefix=>{
              location.hash=prefix+'EventSingleRaidTop';
              app.routeSerial716++;raid.init();
              document.querySelector('#globalBackBtn').classList.remove('off');
            }""", prefix)
            page.locator('#globalBackBtn').tap()
            assert page.evaluate('location.hash') == '#/MyPage'
            page.evaluate("raid.remove(()=>{})")
            assert page.evaluate('!app.eventBackHandler')


def check(web, executable=None):
    fixtures = json.loads(subprocess.check_output(
        ['node', str(Path(__file__).with_suffix('.cjs')), str(web), '--pages']))
    assert len(fixtures) == 16
    with sync_playwright() as pw:
        engine = pw.chromium if executable and 'chrom' in Path(executable).name.lower() else pw.webkit
        browser = engine.launch(executable_path=executable)
        page = browser.new_page(viewport={'width': 1024, 'height': 576}, is_mobile=True, has_touch=True)
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.set_content('<style id="headStyle"></style><body style="margin:0"><div id="commandDiv"></div><div id="content"></div></body>')
        for lib in ['jquery-3.7.1.min', 'underscore-min', 'backbone-min']:
            page.add_script_tag(path=web / ('js/libs/' + lib + '.js'))
        page.add_style_tag(path=web / 'css/_common/common.css')
        # Use the shipped delegated touch and sound handlers. A click-only
        # simulation misses the preventDefault() that causes this regression.
        page.evaluate("""assets => {
          const app = window.app = {
            doc:document, content:$('#content'), cgti:'touchend', tapEffectStop:true,
            location:'EventSingleRaidTop', routeSerial716:1,
            isScrolled:()=>false, isDoubleTouch:()=>false, tapBlock(value){window.blocked=value},
            ready:{hide(){}},
            addClass:(el,c)=>el.classList.add(c), removeClass:(el,c)=>el.classList.remove(c),
            setGlobalView(){}, addBackHandler(){}, removeBackHandler(){},
            itemSet:itemCode=>({itemCode,chestColor:'gold'}), storage:{userQuestAdventureList:new Backbone.Collection()},
            linkList:{userQuestAdventureRegist:'test/adventure'}
          };
          window.sounds = [];
          window.iosGame = {notice:s=>window.notices.push(s)};
          // Exercise devices where the WebView does not issue a compatibility
          // click for touchend. The archive owns the handlers on these nodes.
          document.addEventListener('touchend',e=>{
            if(e.target.closest('[data-area715],.quest[data-quest]'))e.preventDefault();
          },{passive:false});
          const command = new Proxy({
            startSe:id=>sounds.push(id),
            setWebView(shown){window.hidden7111=!shown},
            startStory(storyId){
              if(window.rumors){
                window.playing=storyId;
                if(window.bridgeFailed)return false;
                $('#commandDiv').trigger('nativeCallback',[{mgPageEcho716:true}]);
                $('#commandDiv').trigger('nativeCallback',[{storyId:'other'}]);
              }else setTimeout(()=>$('#commandDiv').trigger('nativeCallback',[{storyId}]),0);
            }
          }, {get:(target,k)=>target[k] || function(){}});
          const ajax = {
            getPageJson:()=>window.model,
            ajaxPost(url,args,done){
              if(args.offlineRumorsTicket){
                window.posts.push(args);
                return done({resultCode:'success',offlineRumorsPlayed:args.adventureId,offlineRumorsReady:true});
              }
              const prefix = args.offlineNanohaStoryTicket ? 'offlineNanohaStory' :
                             args.offlineDazeMemoryTicket ? 'offlineDazeMemory' : null;
              if(!prefix) throw Error('unexpected request '+url);
              done({[prefix+(args[prefix+'Action']==='prepare'?'Prepared':'Played')]:true});
            }
          };
          window.define = (deps,factory) => {
            const mod = factory(_,Backbone,app,ajax,command,...assets,{},{});
            if(mod) window.raid = mod;
          };
        }""", [(web / f).read_text('utf8') for f in [
            'template/event/singleraid/EventSingleRaidTop.html',
            'template/event/singleraid/EventSingleRaidSelect.html',
            'css/event/singleraid/EventSingleRaidTop.css',
            'css/quest/QuestCommon.css']])
        common = (web / 'js/_common/backboneCommon.js').read_text('utf8')
        # Include the original page stylesheet replacement and document
        # gesture blocker. Without these, a desktop overflow box appears OK.
        gestures = common[common.index('a.setStyle=function'):common.index('a.cgti=!a.ua.ios')]
        page.evaluate('()=>{const a=app;' + gestures + '}')
        guard = common[common.index('a.onScreen716=function'):common.index('a.leaveOpening716=')]
        page.evaluate('''()=>{
          const a=app, packs={postMessage({id}){globalThis.probed=id;return !globalThis.probeFailed}};
          const window={__mgQuestWK:true,webkit:{messageHandlers:{magiaPacks:packs}}};
        ''' + guard + '}')
        support = (web / 'js/quest/SupportSelect.js').read_text('utf8')
        start = support.index('fetch:function')
        request = support[start:support.index(',init:function', start)]
        page.evaluate('''()=>{
          const b=app,q={pageModelGet(_models,_unused,args){globalThis.supportRequest=args}};
          const window={__MAGIA_OFFLINE_DOCUMENT__:true};let C;
          globalThis.supportPage={''' + request + '};}')
        page.add_script_tag(path=web / 'js/_common/commonEvent.js')
        page.add_script_tag(path=web / 'js/event/singleraid/EventSingleRaidTop.js')
        for event, data in fixtures.items():
            page.evaluate("""p=>{
              location.hash=p.offlineRumorsFirst?'#EventSingleRaidTop':'#/EventSingleRaidTop';
              window.model=window.mgTranslatePage40(p);
              window.rumors=p.offlineRumorsFirst||p.offlineRumorsReplay;
              window.isBrowser=!p.offlineNanohaRerun&&!window.rumors;
              window.notices=[];window.posts=[];window.playing=null;
              window.probeFailed=false;window.bridgeFailed=false;window.hidden7111=false;
              raid.init();
            }""", data)
            rumors = data.get('offlineRumorsFirst') or data.get('offlineRumorsReplay')
            if rumors:
                seq = rumors['localSequence']
                assert page.evaluate('probed') == page.evaluate('playing') == seq['story'], event
                assert page.evaluate('!posts.length && blocked && hidden7111'), event
                page.evaluate("""()=>{for(let i=0;i<2;i++)$('#commandDiv').trigger('nativeCallback',[{storyId:playing}])}""")
                assert page.evaluate('posts') == [{'adventureId': seq['story'], 'offlineRumorsTicket': seq['ticket']}]
                assert page.evaluate('!blocked && !hidden7111'), event
            check_drag(page, event)
            page.locator('.pin715:visible,.group715:visible [data-area715]').first.tap()
            toggle = page.locator('#EventSingleRaidSelect .missionBtn')
            toggle.wait_for()
            page.evaluate("sounds.length=0")
            for side in ('second', 'first', 'second', 'first'):
                toggle.tap()
                assert page.locator('#questLinkList').get_attribute('class') == side, event
            assert page.evaluate('sounds') == [1008]*4, event
            if rumors:
                page.locator('#questLinkList .quest .touchObj').first.tap()
                assert page.evaluate('location.hash') == '#/SupportSelect', event
                assert page.evaluate('app.questBattleModel.questBattle') == rumors['firstFormationQuest'], event
                page.evaluate('supportPage.fetch()')
                assert page.evaluate('supportRequest._offlineSupportQuestId') == rumors['firstFormationQuest']['questBattleId']
                page.evaluate("""()=>{raid.remove(()=>{});location.hash='#/EventSingleRaidTop';
                  window.posts=[];window.probeFailed=true;raid.init();}""")
                assert page.evaluate('!blocked && !hidden7111 && notices.length===1'), event
                page.locator('.pin715:visible,.group715:visible [data-area715]').first.tap()
                row = page.locator('#questLinkList .quest .touchObj').first
                page.evaluate('window.probeFailed=false;window.bridgeFailed=true')
                row.tap()
                assert page.evaluate('!blocked && !hidden7111 && notices.length===2 && !posts.length'), event
                page.evaluate('window.bridgeFailed=false')
                row.tap()
                assert page.evaluate('blocked && hidden7111'), event
                page.evaluate("""()=>{$('#commandDiv').trigger('nativeCallback',[{cancelled:true}])}""")
                assert page.evaluate('!blocked && !hidden7111 && !posts.length'), event
                row.tap()
                page.evaluate("""()=>{app.routeSerial716++;$('#commandDiv').trigger('nativeCallback',[{storyId:playing}])}""")
                assert page.evaluate('!blocked && !hidden7111 && !posts.length'), event
                page.evaluate("""()=>{raid.remove(()=>{});delete rumors.localSequence;delete rumors.firstFormationQuest;
                  rumors.lock7111='仅供回顾';raid.init();}""")
                page.locator('.pin715:visible,.group715:visible [data-area715]').first.tap()
                row.tap()
                assert page.evaluate('notices[2]==="仅供回顾" && !blocked && !hidden7111 && !posts.length'), event
            page.locator('.rback:visible,.dbReturn:visible,.foot button:visible').first.tap()
            if rumors and not page.locator('.list715').is_visible():
                page.locator('#helpBtn').tap()
            preview = page.locator('.preview7112' if rumors else '#archiveBtn')
            for label in ('返回存档', '预览关区' if rumors else '回看关区'):
                preview.tap()
                assert preview.text_content() == label, event
                if rumors and label == '返回存档':
                    check_drag(page, event, rows=True)
            page.evaluate('raid.remove(()=>{})')
            assert not page.locator('.raid715').count() and not errors, (event, errors)
            print(event, 'mission, sound, return and review passed', flush=True)
        rumors_menu(page, web, fixtures)
        assert not errors, errors
        print('Rumors native menu replacement, both entrances, single back and story links passed')
        browser.close()


if __name__ == '__main__':
    check(Path(sys.argv[1]).resolve(), sys.argv[2] if len(sys.argv) > 2 else None)
