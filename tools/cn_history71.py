# SPDX-License-Identifier: GPL-3.0-only
"""Use the same event windows as the shipped 1.8.9 home and selection pages."""
import json
from pathlib import Path
import re

from cn_web_v17 import once


def windows71(source):
    # A few archives live in service factories instead of the compact catalog.
    # Extract their small calendar rows without evaluating the engine or
    # copying the quest masters. Some events use two successive home banners.
    start = source.index("selectionWindows=[")
    rows = source[start:source.index("for(var swIdx=", start)]
    windows = {}
    for line in rows.splitlines():
        if not re.match(r"^\s*\[\d+,", line):
            continue
        event, _, _, link, _, _, first, stop = json.loads(line.strip().rstrip(","))
        if link.lstrip("#/") not in ("EventAccomplishTop", "EventSingleRaidTop", "EventTowerTop", "EventDailyTowerTop"):
            continue
        # For single raids the banner start may only be an announcement.
        kind = "SINGLERAID" if "SingleRaid" in link else "ACCOMPLISH" if "Accomplish" in link else ""
        value = [first, stop, kind]
        if windows.setdefault(event, value) != value:
            raise ValueError("V71 ambiguous selection interval for " + str(event))
    for start_at, banner, link in re.findall(
            r'preInfo=\["[^"]+","([^"]+)",(\d+),"[^"]+","([^"]+)"', source):
        if "SingleRaid" in link:
            event = next(json.loads(line.strip().rstrip(","))[0] for line in rows.splitlines()
                         if re.match(r"^\s*\[\d+," + banner + ",", line))
            windows[event][0] = max(start_at, windows[event][0])
    if sum(v[2] == "SINGLERAID" for v in windows.values()) != 16 or sum(
            v[2] == "ACCOMPLISH" for v in windows.values()) != 5:
        raise ValueError("V71 incomplete historical event catalog")
    # Some archives render a preview map before the first area opens.
    # Match the active phase in each 1.8.9 display handler, for both the
    # activity picker and the four quest pages. Leave MyPage previews alone.
    for event, hour in {1008: 17, 1015: 17, 1023: 16, 1061: 16, 1065: 16, 1072: 16,
                        1075: 16, 1101: 17, 1109: 17, 1122: 16}.items():
        first = windows[event][0]
        opening = first[:11] + str(hour) + ':00:00'
        if opening not in source:
            raise ValueError('missing raid opening for ' + str(event))
        windows[event][0] = max(first, opening)
    return windows


def stage_history71(web):
    # Returning from an event reuses the home model. The first render has
    # already filtered storyIds into an array. Filter against the latest
    # history again without splitting an array or changing the saved IDs.
    home = Path(web) / 'js/user/MyPage.js'
    if home.is_file():
        page = home.read_text(encoding='utf8')
        page = once(page, 'b=b.storyIds.split(",");',
                    'b=Array.isArray(b.storyIds)?b.storyIds.slice():b.storyIds.split(",");')
        home.write_text(page, encoding='utf8')
    path = Path(web) / "engine.js"
    source = path.read_text(encoding="utf8")
    script = Path(__file__).with_name("cn_history71.js").read_text(encoding="utf8")
    script = once(script, "/* WINDOWS71 */{}", json.dumps(windows71(source), separators=(",", ":")))
    if source.count("await chooseHistory71(h,ask,catalog,p)") != 1 or "function activity71(" in source:
        raise ValueError("V71 needs the current unstaged launcher")
    # After 1027 has created rows, normal quest pages refresh shared lists.
    # A 1.8.9 full projection otherwise fails with missing_master_section_502703
    # or missing_master_questBattle_5027011. Expose only the owned row's static
    # display data. Do not attach a combat catalog or change admission or saves.
    marker = "function hydrate(key, value, catalog, archivedOwner, formationRead, homeRow, missionProfile) {"
    source = once(source, marker, """var displayTables714;
  function displayMaster714(master,id){
    if(!displayTables714){
      var empty={tables:{section:{},questBattle:{}}};
      var early=eventAccomplishSelection.story1027.bind(empty,false);
      displayTables714=threeAccomplish.bind(early,null).tables;
    }
    return displayTables714[master][id];
  }
  """ + marker)
    marker = "if (!definition) throw Error('missing_master_' + master + '_' + id);"
    source = once(source, marker, """if(!definition && archivedOwner && row.userId===archivedOwner &&
          (master==='questBattle'||master==='section') && Number.isSafeInteger(id))
        definition=displayMaster714(master,id);
      """ + marker)
    # A warm onceGet omits cached models. Historical raids then rebuild
    # sections/quests, and several maps overwrite them even on a cold load.
    # Supply the same owner as page() so archived rows can be hydrated
    # without trusting the row's own userId or expanding the battle catalog.
    source = once(source, 'if(!b[k])b[k]=hydrate(k,s[k]||[],c);',
                  'if(!b[k])b[k]=hydrate(k,s[k]||[],c,s.gameUser.userId);')
    for name, owner in (('map', 'saved.profile'), ('raid', 'saved.profile'),
                        ('branch', 'branchSaved')):
        call = f'hydrate(k,{name}Models[k],catalog'
        source = once(source, call + ');', call + f',{owner}.state.gameUser.userId);')
    source = once(source, 'hydrate(k,towerModels[k],catalog,undefined,',
                  'hydrate(k,towerModels[k],catalog,saved.profile.state.gameUser.userId,')
    marker = "async function run(){"
    path.write_text(once(source, marker, script + "\n" + marker), encoding="utf8")


def verify_flow71(ipa, prefix):
    """Verify the actual files in the IPA, including incremental builds."""
    checks = {
        "engine.js": (
            "function launchTitle7119(", "await launchTitle7119(", "async canRestore7119(",
            "function calendar7111(", "live2dId:q.kind.live2dId,",
            "function activityDates7112(", "function archiveTab7111(", "function missionLinks717(", "function displayMaster714(", '"mgPageEcho716"',
            "function showEditor711(", "function validateEditor711(", "function playGlass712(",
            "function projectRaid713(", "if(committedRestart && pending.native?.scenario?.questType==='SINGLERAID'){", "function bindRaid713(", "function tutorial68(",
             "function register68(", "function editProfile69(",
            "function supportMenu69(", "window.__mgSupport69=await h.support()",
            "localQuestSupportPeers:local69.peers", "function survival70(",
            "function activity71(", "function chooseHistory71(", "await chooseHistory71(h,ask,catalog,p)",
        ),
        "launcher7119/app.css": ("#dialog{width:890rem;",),
        "launcher7119/index.html": ('id="more7119"', 'id="enter"'),
        "launcher7119/app.js": ("['more7119','more']",),
        "launcher7119/calendar.json": ('"formatVersion":1,',),
        "entry.js": ("function eventMap70(", "function leaveMaps70(", "viewport-fit=cover", "function caption7113(",
                      "function mgFrame7113(", "function mgPosition7113(", "function mgPlace7113(", "target50[4]=",
                      "function directCaption(", "function lookupCaption(", "function sectionVoice(",
                      "function clearPortrait7114("),
        "talk/lines.js": ("window.mgNativeGroups7114=", "window.mgCaptionOnly7114=",
                          '"vo_char_1104_00_03":"', '"vo_char_1502_00_04":"', '"vo_char_2202_00_05":"'),
        "css/quest/scene0/SideStorySelect.css": (".scrollInner .listWrapSec:first-child{margin-top:0}",),
        "css/quest/scene0/StorySelectBeforeFilm1.css": (".scene0QuestListSecWrap:first-child{margin-top:0}",),
        "js/view/memoria/UserMemoriaListPartsView.js": ("observer7113.observe(icon)", "observer7113.unobserve(e.icon)"),
        "js/gacha/GachaProbability.js": ("window.mgProbabilityRow7113(row)",),
        "js/_common/base.js": ("/* viewport7113 */",),
        "collection.js": ("function mgFrame7113(", "function mgParams7113(", "const next=await mgLoad44("),
        "js/libs/jquery-3.7.1.min.js": ("function displayLabels7113(", "displayLabels7113(o,p);"),
        "template/collection/CharaCollectionDetail.html": ('data-voice="15">剧情等级提升<',),
        "template/collection/StoryCollection.html": ('aria-label="第一部片尾动画（北美版）"',),
        "template/event/EventArenaRankMatch/Result.html": ("/image_web/event/arenaRankMatch/common/result/bg_lose.png",),
        "js/_common/commonEvent.js": ("touchStart717.get(", "touchStart717.set("),
        "js/_common/nativeCommand.js": ("return this.sendCommand(b.SCENE_PUSH_STORY+",),
        "js/_common/backboneCommon.js": ("a.checkEventStory717=", "function opening716(", "a.onScreen716=function(", "function fitAnnounce7112(",
                                         "a.groupGuide7116=function(", "a.groupGuideButton7116=function("),
        "js/regularEvent/groupBattle/view/BossPageView.js": ("b.groupGuide7116(id).then(",),
        "js/regularEvent/groupBattle/RegularEventGroupBattleTop.js": ("a.groupGuideButton7116(",),
        "js/regularEvent/groupBattle/RegularEventGroupBattleSelectUnion.js": ("b.groupGuideButton7116(",),
        "js/formation/DeckFormation.js": ("a.groupGuideButton7116(",),
        "js/_common/router.js": ("a.leaveOpening716()",),
        "js/_common/eventRoutes.js": ('b.onScreen716("EventTrainingCharaSelect",serial716)',),
        "js/_common/routes.js": ('c.onScreen716("PuellaHistoriaTop",serial716)',),
        "js/quest/QuestUtil.js": ("var archive7111=",),
        "js/quest/puellaHistoria/Top.js": ('opening716:"PuellaHistoriaTop"',),
        "js/user/MyPage.js": ("announcePopup:function(b){if(f!==this||", "function home716()", "b=Array.isArray(b.storyIds)?b.storyIds.slice()", "nativeCallback.login715"),
        "js/event/tower/EventTowerTop.js": ("nativeCallback.tower715",),
        "js/event/dailytower/EventDailyTowerTop.js": ("function bindEventItem7118(", "actorKey717(d,z)", "showDialogue717(f.section,cnAtom)", "d.cnOfflineNaviList?d.cnOfflineNaviList.slice():", 'opening716:"EventDailyTowerTop"'),
        "template/event/dailytower/EventDailyTowerTop.html": ('class="cnOfflineEventTitle"', 'model.cnMissionEvents717.indexOf(', '魔法少女史记'),
        "js/view/present/GachaHistoryPartsView.js": ("function historyArt7110(", "art7110:historyArt7110(_model)"),
        "template/present/GachaHistory.html": ("if(art7110)",),
        "js/gacha/GachaAnimation.js": ("function presentation7111(",),
        "js/view/gacha/GachaTopView2.js": ("function pickupArtwork7112(",),
        "js/gacha/GachaResult.js": ("c.enable!==false&&d.enable!==false&&b.playedGachaPrm",),
        "js/view/gacha/GachaBtnView.js": ("c.enable!==false&&!this.drawFlg",),
        "css/gacha/GachaTop.css": ("@-webkit-keyframes portrait7111",),
        "template/gacha/GachaTop.html": ('var specialty7111 = pickupArtwork7112(model)', 'class="lineup7111"', "var promo210 =", "var promo216 =", "banner/announce/banner_0194_m.png"),
        "js/view/user/GlobalMenuView.js": ("this.storyBadge715=",),
        "js/event/singleraid/EventSingleRaidTop.js": ("function bindPan715(", "function consumeBack(event)", "function bindRaidMap715(", "function raidTouch719(", "[data-area715][role=button]", "removeEventListener('touchend', raidTouch719"),
        "js/event/accomplish/EventAccomplishTop.js": ("function rewardPopup715(", "function restoreAccomplish7118("),
        "js/view/shop/ShopTopView.js": ("function shopIcon7118(",),
        "css/quest/QuestResult.css": ("#QuestResult #retryWrap{bottom:18px;background:none}", "top:var(--panel7119);bottom:auto"),
        "template/quest/QuestResult.html": ('class="resultHead7118"', 'class="resultReward7119"'),
        "js/top/TopPage.js": ("function startTutorial68(", "331_begin_", "331_saved_"),
        "css/chara/CharaCommon.css": ("#CharaTop #btnArea.top{", "#charaListWrap #charaList #charaListScrollWrap{left:18px;width:800px;"),
        "js/util/TutorialUtil.js": ("function saveStep68(",),
        "js/formation/FormationQuest.js": ("window.__mgFormation70?.(",),
        "js/formation/DeckFormationUtil.js": ("window.__mgFormation70?.(",),
        "js/quest/secondPartLast/Router.js": ("function route712(",),
        "js/collection/StoryCollection.js": ("window.iosGame.glass712(true,h)", "var readable717=",
                                              "nativeCallback.review717", "saveDataCallback.bookmark717",
                                              "archiveMovie7113", "nativeCallback.movie7113"),
        "js/quest/puellaHistoria/MirrorPartsView.js": ("open70:function(",),
        "template/quest/puellaHistoria/MirrorParts.html": ("mgMirror70",),
    }
    for name in ('PatrolResult', 'PatrolLumpResult'):
        checks['js/patrol/' + name + '.js'] = ('function patrolCutin71122(', 'this.cutin71122=patrolCutin71122(',
                                              'this.cutin71122.read(b)', '71122_patrol_')
        checks['css/patrol/' + name + '.css'] = ('#PatrolCutin.open71122 .curtainWrap{',
                                                '@-webkit-keyframes patrolResult_curtain{')
    for name in ('patrol/PatrolResult', 'patrol/PatrolLumpResult', 'quest/QuestResult',
                 'event/dungeon/EventDungeonClearAnimation'):
        css = ipa.read(prefix + 'css/' + name + '.css').decode('utf8')
        if 'itemEffectEffect' in css or css.count('@-webkit-keyframes itemGlitterEffect{') != 1:
            raise ValueError('Missing chest glitter effect in ' + name)
    for raid in ("quest/puellaHistoria/lastBattle/", "event/EventWalpurgis/"):
        checks["js/" + raid + "parts/GroupRaid/NativeMain.js"] = (" .mgRaid70",)
        checks["template/" + raid + "GroupRaidNativeParts.html"] = ('data-action="boss"', 'data-action="normal"')
    for path, markers in checks.items():
        content = ipa.read(prefix + path).decode("utf8")
        if "/* WINDOWS71 */" in content or any(content.count(m) != 1 for m in markers):
            raise ValueError("Missing or duplicated V71 patch in " + path)
    raid = ipa.read(prefix + "js/event/singleraid/EventSingleRaidTop.js").decode("utf8")
    if raid.count("function receive7111(") != 2 or raid.count("function probe7111(") != 2:
        raise ValueError("Missing Rumors player in packaged IPA")
    deck = ipa.read(prefix + "template/event/accomplish/EventAccomplishDeck.html").decode("utf8")
    gauge = deck.split('id="gaugeTemp"', 1)[-1].split('</script>', 1)[0]
    if deck.count('id="gaugeTemp"') != 1 or "cardModel" in gauge or gauge.count("model.composeAttribute.composed.HP") != 4:
        raise ValueError("Unexpected Accomplish roster gauge in packaged IPA")
    from cn_editor711 import verify_editor711
    verify_editor711(ipa, prefix)
    opening = prefix.split("offline-web/")[0] + "resource/image_native/scene/quest/prologueBattle3.json"
    if opening in ipa.NameToInfo:
        from cn_tutorial68 import repair_opening68
        data = ipa.read(opening)
        if repair_opening68(data) != data:
            raise ValueError("Uncorrected opening battle in packaged IPA")
