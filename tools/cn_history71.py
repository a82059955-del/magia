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
    return windows


def stage_history71(web):
    path = Path(web) / "engine.js"
    source = path.read_text(encoding="utf8")
    script = Path(__file__).with_name("cn_history71.js").read_text(encoding="utf8")
    script = once(script, "/* WINDOWS71 */{}", json.dumps(windows71(source), separators=(",", ":")))
    if source.count("await chooseHistory71(h,ask,catalog,p)") != 1 or "function activity71(" in source:
        raise ValueError("V71 needs the current unstaged launcher")
    marker = "async function run(){"
    path.write_text(once(source, marker, script + "\n" + marker), encoding="utf8")


def verify_flow71(ipa, prefix):
    """Verify the actual files in the IPA, including incremental builds."""
    checks = {
        "engine.js": (
            "function tutorial68(", "function register68(", "function editProfile69(",
            "function supportMenu69(", "window.__mgSupport69=await h.support()",
            "localQuestSupportPeers:local69.peers", "function survival70(",
            "function activity71(", "function chooseHistory71(", "await chooseHistory71(h,ask,catalog,p)",
        ),
        "entry.js": ("function eventMap70(", "function leaveMaps70("),
        "js/top/TopPage.js": ("function startTutorial68(",),
        "js/util/TutorialUtil.js": ("function saveStep68(",),
        "js/formation/FormationQuest.js": ("window.__mgFormation70?.(",),
        "js/formation/DeckFormationUtil.js": ("window.__mgFormation70?.(",),
        "js/quest/secondPartLast/Router.js": ("当前国服引擎缺少前置镜战场景",),
        "js/collection/StoryCollection.js": ("当前国服引擎缺少前置镜战场景",),
        "js/quest/puellaHistoria/MirrorPartsView.js": ("open70:function(",),
        "template/quest/puellaHistoria/MirrorParts.html": ("mgMirror70",),
    }
    for raid in ("quest/puellaHistoria/lastBattle/", "event/EventWalpurgis/"):
        checks["js/" + raid + "parts/GroupRaid/NativeMain.js"] = (" .mgRaid70",)
        checks["template/" + raid + "GroupRaidNativeParts.html"] = ('data-action="boss"', 'data-action="normal"')
    for path, markers in checks.items():
        content = ipa.read(prefix + path).decode("utf8")
        if "/* WINDOWS71 */" in content or any(content.count(m) != 1 for m in markers):
            raise ValueError("Missing or duplicated V71 patch in " + path)
    opening = prefix.split("offline-web/")[0] + "resource/image_native/scene/quest/prologueBattle3.json"
    if opening in ipa.NameToInfo:
        from cn_tutorial68 import repair_opening68
        data = ipa.read(opening)
        if repair_opening68(data) != data:
            raise ValueError("Uncorrected opening battle in packaged IPA")
