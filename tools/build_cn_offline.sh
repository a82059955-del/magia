#!/bin/bash
# Run from the checkout: bash tools/build_cn_offline.sh extracted MagiaCN.patched9 MagiaCN-V51
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="${1:?expected extracted directory under build/cn-offline}"
GAME="${2:?expected prepared main executable under build/cn-offline}"
OUT="${3:-MagiaCN-V51}"
REV=$(git rev-parse --short=12 HEAD 2>/dev/null || echo local)
case "${MG_DIAGNOSTICS56-0}" in
  0) profile56=standard ;;
  1) profile56=diagnostic ;;
  *) echo 'MG_DIAGNOSTICS56 must be 0 or 1' >&2; exit 2 ;;
esac
export MG_DIAGNOSTICS56="${MG_DIAGNOSTICS56-0}"
BUILD="boot-diag-71.17-$REV-$profile56-$(date -u +%Y%m%d%H%M%S)"
PY="${PYTHON:-python3}"
AUDIT="${MG_RESOURCE_AUDIT24:-0}"
[[ "$AUDIT" == 1 || "$AUDIT" == 0 ]] || exit 2
export MG_RESOURCE_AUDIT24="$AUDIT"
# Argument four is relative to the checkout unless absolute. An index avoids
# rereading the complete 15-pack data set on each release build.
mode="${MG_PACKAGE51:-slim}"
if [[ "$mode" == full && -z "${3:-}" ]]; then OUT="MagiaCN-V51-Full"; fi
if [[ "${MG_VERIFY51:-0}" != 0 && "${MG_VERIFY51:-0}" != 1 ]]; then
  echo 'MG_VERIFY51 must be 0 or 1' >&2; exit 2
fi
if [[ "${MG_CACHE51:-1}" != 0 && "${MG_CACHE51:-1}" != 1 ]]; then
  echo 'MG_CACHE51 must be 0 or 1' >&2; exit 2
fi
if [[ "${MG_CODE_ONLY51:-0}" != 0 && "${MG_CODE_ONLY51:-0}" != 1 ]]; then
  echo 'MG_CODE_ONLY51 must be 0 or 1' >&2; exit 2
fi
base51="${4:-${MG_BASE51:-}}"
if [[ -n "$base51" && "$base51" != /* ]]; then base51="$PWD/$base51"; fi
if [[ -n "${MG_PREVIOUS51:-}" && "$MG_PREVIOUS51" != /* ]]; then export MG_PREVIOUS51="$PWD/$MG_PREVIOUS51"; fi
if [[ -n "${MG_EDITOR711_SOURCE:-}" && "$MG_EDITOR711_SOURCE" != /* ]]; then export MG_EDITOR711_SOURCE="$PWD/$MG_EDITOR711_SOURCE"; fi
if [[ -n "${MG_CN_UPDATE715:-}" && "$MG_CN_UPDATE715" != /* ]]; then export MG_CN_UPDATE715="$PWD/$MG_CN_UPDATE715"; fi
cd build/cn-offline
case "$mode" in
  full) ;;
  slim)
    if [[ -z "$base51" ]]; then
      for path in "$PWD"/{base51.json,madomagi-merged,madomagi} "$HOME/Downloads/madomagi-merged"; do
        if [[ -e "$path" ]]; then base51="$path"; break; fi
      done
      if [[ -z "$base51" && -e "$HOME/Downloads/cn_base_00_db.zip" ]]; then base51="$HOME/Downloads"; fi
    fi
    if [[ ! -e "$base51" ]]; then
      echo 'V51 需要 15 包合并目录、15 个 ZIP 所在目录或已生成的索引。请使用第 4 个参数指定路径。完整包可用 MG_PACKAGE51=full。' >&2
      exit 1
    fi
    echo "15-pack source: $base51" ;;
  *) echo 'MG_PACKAGE51 must be slim or full' >&2; exit 2 ;;
esac
sources=( ../../original/cn-offline/MagiaTlsServer.m ../../original/cn-offline/MagiaDevCert.c ../../original/cn-offline/MagiaWebIndex.m )
for name in MagiaOffline.m MagiaEngine.m MagiaInterceptor.m MagiaURLProtocol.m \
  MagiaSdkReplies.m MagiaConnectObserve.m MagiaRedirect.m MagiaRebind.c \
  MagiaH2Server.m MagiaLog.m MagiaSlots.mm MagiaSpy.mm MagiaSdkLogin.m MagiaStage.m \
  MagiaStartupTrace.mm MagiaReplay60.mm MagiaFrames63.mm MagiaStory719.mm MagiaAudio64.mm MagiaWebHost.m MagiaWebHTTP.c MagiaPackBridge.m MagiaInventory.m; do
  sources+=("../../original/cn-offline/$name")
done
# MagiaResScan only installs a file observer and performs diagnostic scans.
# The real import, resource lookup, integrity and indexing paths are always built.
if [[ "$MG_DIAGNOSTICS56" == 1 ]]; then sources+=(../../original/cn-offline/MagiaResScan.m); fi
for path in ../../original/cn-offline/Magia{Diagnostics56.h,StoryFrame719.hpp,StoryVoices7117.hpp,Meshes719.hpp,Samples56.hpp,ReplayTape60.hpp,Mirror60.hpp,Draws60.hpp,Win61.hpp,ReplayDialog62.hpp,ReplayWindow62.hpp,ReplayLabel62.hpp,Attack63.hpp,Visibility63.hpp,Movie63.hpp,Frames63.hpp,Timing65.hpp,ActiveSkills.hpp,BattleEffects.hpp,HitSkills.hpp,Resume532.hpp,Stats66.hpp,Auto66.hpp,Diagonal66.hpp,Lines66.hpp,Direction67.hpp,Motion67.hpp,Icons67.hpp,Audio64.hpp,AudioBinding64.hpp} ../../original/cn-offline/MagiaSlots.js ../../original/cn-offline/MagiaSlotZip.hpp ../../original/cn-offline/MagiaProbe49.hpp ../../original/cn-offline/Magia{Character38,Quest52}.js ../../original/cn-offline/{MagiaResources,MagiaExternal55,MagiaSplit51,MagiaVerify57,MagiaReadiness51,MagiaUpdates43,MagiaPack51,MagiaPaths221,MagiaNative22,MagiaStoryAtlas718,MagiaVoice23,MagiaMedia24,MagiaSPFX251,MagiaParticle621,MagiaFlipbook68,MagiaTexture68,MagiaStretch68,MagiaRamp68,MagiaReferences68,MagiaAlias261,MagiaSplit261,MagiaETC261,MagiaEffects251,MagiaEffectCache494,MagiaQuestEffects521,MagiaEffectSource54,MagiaBattleForms54,MagiaMovieFrames54,MagiaAudit24,MagiaAuditRun24,MagiaPackIO,MagiaVisibility,MagiaWebHTTP,MagiaMaintenance,MagiaHostRoute,MagiaTlsServer,MagiaTransport,MagiaH2Wire}.h ../../original/cn-offline/MagiaWebBoot.js "${sources[@]}" "$GAME" nghttp2-1.72.0/lib/.libs/libnghttp2.a \
    offline-web/www/magica/{index.html,engine.js,entry.js,master.bin}; do
  [[ -s "$path" ]] || { echo "Missing or empty: $path" >&2; exit 1; }
done
[[ -d "$BIN/Payload" ]] || { echo "Missing $BIN/Payload" >&2; exit 1; }
echo "Building $BUILD"
tmp=$(mktemp -d "$PWD"/v51-build.XXXXXX)
trap 'rm -rf "$tmp"' EXIT
lib="$tmp/MagiaOffline.dylib"
"$PY" ../../tools/cn_story719.py "$GAME" "$tmp/MagiaCN53" "$tmp/MagiaStorySource719.h"
"$PY" - ../../original/cn-offline/MagiaWebBoot.js "$tmp/MagiaBootSource.h" <<'PYBOOT'
import json, os, pathlib, sys
script = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
flag = 'const diagnostics56=/* MG_DIAGNOSTICS56 */false;'
if script.count(flag) != 1:
    sys.exit("Missing V56 diagnostics selector")
script = script.replace(flag, "const diagnostics56=" + ("true" if os.environ["MG_DIAGNOSTICS56"]=="1" else "false") + ";")
pathlib.Path(sys.argv[2]).write_text(
    "static const char magiaWebBootSource[] = " + json.dumps(script, ensure_ascii=False).replace("?", r"\?") + ";\n")
PYBOOT
[[ -s "$tmp/MagiaBootSource.h" ]] || { echo "Boot header generation failed" >&2; exit 1; }
objects=()
for source in "${sources[@]}"; do
  object="$tmp/${source##*/}.o"
  flags=(-fblocks)
  case "$source" in
    *.mm) flags+=(-fobjc-arc -std=c++17) ;;
    *.m) flags+=(-fobjc-arc) ;;
  esac
  xcrun -sdk iphoneos clang -arch arm64 -mios-version-min=12.0 "${flags[@]}" \
    -I "$tmp" -I nghttp2-1.72.0/lib/includes "-DMG_RESOURCE_AUDIT24=$AUDIT" "-DMG_DIAGNOSTICS56=$MG_DIAGNOSTICS56" \
    "-DMAGIA_BUILD_ID=\"$BUILD\"" -c "$source" -o "$object"
  objects+=("$object")
done
xcrun -sdk iphoneos clang++ -dynamiclib -arch arm64 -mios-version-min=12.0 -fobjc-arc \
  -weak_framework UniformTypeIdentifiers -framework UIKit -framework CoreFoundation -framework QuartzCore -framework OpenGLES -framework ImageIO -framework CoreGraphics -framework Foundation -framework JavaScriptCore -framework WebKit -framework Network -framework Security -lcompression -lz -lsqlite3 \
  -Wl,-install_name,@executable_path/MagiaOffline.dylib \
  "${objects[@]}" nghttp2-1.72.0/lib/.libs/libnghttp2.a -o "$lib"
codesign -f -s - "$lib"
args51=("$BIN" "$tmp/MagiaCN53" "$lib" "$tmp/new.ipa" offline-web --web-v31)
if [[ "$mode" == slim ]]; then
  args51+=(--slim51 "$base51")
  if [[ "${MG_CACHE51:-1}" == 1 ]]; then
    args51+=(--cache53 "$PWD/.magia-split53.zip" --defer-cache53)
    if [[ "${MG_CODE_ONLY51:-0}" == 1 && "${MG_VERIFY51:-0}" != 1 ]]; then
      args51+=(--published55 "$OUT.mgpack")
    fi
  fi
fi
"$PY" ../../tools/repack_cn_ipa.py "${args51[@]}"
if [[ "$mode" == slim && "${MG_VERIFY51:-0}" == 1 ]]; then
  # Use the very same signed dylib and prepared binary for both builds.
  "$PY" ../../tools/repack_cn_ipa.py "$BIN" "$tmp/MagiaCN53" "$lib" "$tmp/full.ipa" offline-web --web-v31
  "$PY" ../../tools/verify_cn_split51.py "$tmp/full.ipa" "$tmp/new.ipa" "$base51" "$tmp/MagiaDelta51.mgpack"
  wc -c "$tmp/full.ipa" "$tmp/new.ipa" "$tmp/MagiaDelta51.mgpack"
fi
"$PY" - "$tmp/new.ipa" "$lib" "$BUILD" "$tmp/MagiaCN53" <<'PY'
import sys, zipfile, pathlib, re, os
import plistlib
ipa, library, build, staged = sys.argv[1:]
data = pathlib.Path(library).read_bytes()
with zipfile.ZipFile(ipa) as z:
    paths = [p for p in z.namelist() if re.fullmatch(r'Payload/[^/]+\.app/MagiaOffline\.dylib', p)]
    if len(paths) != 1 or z.read(paths[0]) != data:
        sys.exit("Packaged dylib differs from the freshly signed library")
    app = paths[0].rsplit("/",1)[0]
    name = plistlib.loads(z.read(app+"/Info.plist"))["CFBundleExecutable"]
    if z.read(app+"/"+name) != pathlib.Path(staged).read_bytes():
        sys.exit("Packaged main executable differs from the staged CN build")
    prefix = app + "/offline-web/www/magica/"
    entry = z.read(prefix+"entry.js")
    if (entry.count(b"const mgQuest52=")!=1 or entry.count(b"mgQuest52.open(")!=1 or
        b"/* MG52_POSES */" in entry or b"311_quest52_" not in entry):
        sys.exit("Missing V52 quest model selection or unstaged native pose index")
    if entry.count(b"const mgPending521=")!=1 or b"getRetireUrlByBattle" not in data:
        sys.exit("Missing V52.1 Live2D ownership or CN result notification")
    for marker in ("noReceiver53", "superior53"):
        if marker.encode() not in data and marker.encode("utf-16le") not in data:
            sys.exit("Missing V53 battle marker " + marker)
    if not z.getinfo(prefix.split("/offline-web/")[0]+"/resource/image_native/bg/web/web_0002.jpg").file_size:
        sys.exit("Missing native background")
    if (entry.count(b"/* MG16_BACKGROUND */") != 1 or b"   ready('4').then(" in entry or
        b"window.__mg16storage" not in z.read(prefix+"engine.js") or
        not z.getinfo(prefix+"resource/image_native/bg/web/web_0002.jpg").file_size):
        sys.exit("V16 staged web validation failed")
    if (b"__mgTrace17('reward'" not in z.read(prefix+"js/user/MyPage.js") or
        b"MG17_HOME_CALLBACK" not in z.read(prefix+"engine.js") or
        b"__mgTrace17('popup'" not in z.read(prefix+"js/_common/ajaxControl.js")):
        sys.exit("Missing V17 home callback or popup trace")
    sys.path.insert(0, str(pathlib.Path("../../tools").resolve()))
    from cn_replay_assets62 import verify_replay_assets62
    verify_replay_assets62(z, app+"/")
    from cn_story31 import verify_story
    # repack_cn_ipa verifies the staged resources, manifest and pack together.
    try:
        verify_story(z, prefix)
    except ValueError as exc:
        sys.exit(str(exc))
    if (b"MG19_CN_AUDIO" not in entry or b'class="pics"' in entry or b'class="next"' in entry or
        b"__mgSound19" not in z.read(prefix+"talk/voice.js") or
        b"__mgSound19" not in z.read(prefix+"music/player.js") or b"marker window shown" in data):
        sys.exit("V19 native audio / UI check failed")
    if (b"MG20_DISPLAY" not in entry or b"caption();paint(items)" in entry or
        b"mgReward20" in entry or b"MG31_DISPLAY_SLOT" in entry):
        sys.exit("V20 scene / resource check failed")
    from cn_offline50 import verify50
    verify50(z, prefix)
    engine=z.read(prefix+"engine.js")
    from cn_web_v22 import verify_native482
    verify_native482(entry.decode("utf8"),engine.decode("utf8"))
    if (b"function recoveryMenu32(" not in entry or b"offline_arena_unavailable" not in engine or
        b"function tabGroup32(" not in z.read(prefix+"js/_common/router.js")):
        sys.exit("Missing recovery, arena guard or navigation changes")
    if (b"271_scene0_days58" not in z.read(prefix+"js/quest/scene0/parts/BtnListAfterFilm1.js") or
        b"NativeAfterFilm1" in z.read(prefix+"js/quest/scene0/StorySelectAfterFilm1.js") or
        b"function arenaTicket59(" not in engine or b"function arena59(" not in engine or
        b"__mgEventResult50" not in z.read(prefix+"js/arena/ArenaResult.js") or
        b"__mgShown47" not in z.read(prefix+"js/view/arena/ArenaResultView.js")):
        sys.exit("Missing Scene 0 DAY list or Mirrors entry and results")
    if (b"async function saveReplay60(" not in engine or b"async function loadReplay60(" not in engine or
        b"__mgSaveReplay60" not in z.read(prefix+"js/view/arena/ArenaResultView.js") or
        b"__mgPlayReplay60" not in z.read(prefix+"js/view/arena/ArenaHistoryView.js") or
        any(m not in data for m in (b"__mgSaveReplay60", b"__mgPlayReplay60", b"menu62"))):
        sys.exit("Missing V60 Mirrors replay storage, controls or native bridge")
    import json
    sys.path.insert(0,"../../tools")
    from cn_mirror_assets64 import verify_images64
    resource_manifest = app + "/offline-web/resources51.json"
    verify_images64(z,prefix,json.loads(z.read(resource_manifest)) if resource_manifest in z.NameToInfo else None)
    if (b"mission64" not in z.read(prefix+"template/arena/ArenaTop.html") or
        b"__mgShown47" not in z.read(prefix+"js/event/arenaMission/EventArenaMissionResult.js") or
        b"__mgShown47" not in z.read(prefix+"js/event/arenaranking/view/EventArenaResultView.js") or
        any(m not in data for m in (b"audio_bind64",b"audio_pressure64",b"audio_cast64",b"audio_id64")) or
        any(m not in engine for m in (b"function rank64(",b"function mission64(",b"function chooseMirror64(",
                                      b"store:activityStore64(",b"readMission64(profile",b"readRank64(profile"))):
        sys.exit("Missing V64 audio diagnostics or offline Mirrors activities")
    if any(m not in data for m in (b"heal65", b"camera65")):
        sys.exit("Missing V65 healing or camera diagnostics")
    if any(m not in data for m in (b"auto66", b"battle66", b"spfx_pending66")):
        sys.exit("Missing V66 skill or particle diagnostics")
    if any(m not in data for m in (b"motion67", b"direction67", b"icon67", b"quest_diagonal67.plist", b"spfx_dynamic67")):
        sys.exit("Missing V67 diagonal motion, icons or dynamic emission")
    if any(m not in data for m in (b"spfx_fallback68", b"spfx_flip68")):
        sys.exit("Missing V68 battle effect diagnostics")
    from cn_history71 import verify_flow71
    verify_flow71(z, prefix)
    if any(m not in data for m in (b"frame_bind63", b"frame_events63", b"battle_movie63")):
        sys.exit("Missing V63 battle frame handlers or movie playback")
    if (b"mgBattleText61" not in z.read(prefix+"js/libs/jquery-3.7.1.min.js") or
        b"mgBattleText61" not in data or b"win_tap61" not in data):
        sys.exit("Missing V61 native battle text or Battle Clear tap")
    ui62=z.read(prefix+"js/libs/jquery-3.7.1.min.js")
    if (b"__mgMotion62" not in ui62 or b"localizeFields62" not in ui62 or
        b"mgCostume62" not in entry or b"__mgReady62" not in z.read(prefix+"js/_common/backboneCommon.js") or
        b"afterResult62" not in z.read(prefix+"js/view/quest/QuestResultView.js") or
        b"afterResult62" not in z.read(prefix+"js/regularEvent/groupBattle/view/ResultPageView.js") or
        b"__mgArenaExit62" not in z.read(prefix+"js/view/arena/ArenaResultView.js") or
        b"fastForward62" not in z.read(prefix+"js/view/arena/ArenaResultView.js") or
        b"cast_fx621" not in data or b"spfx_sibling621" not in data or
        b"#touchScreen.cover62" not in z.read(prefix+"css/arena/ArenaResult.css") or
        b"__mgArenaExit62" not in data or b"questShown62" not in data or
        b"ui_replaybattle.ExportJson" not in data or b"replaytxt" not in data or
        "结束回放".encode() not in data or "回放中　长按结束".encode() not in data):
        sys.exit("Missing V62 result transitions, native menu or localized labels")
    if os.environ["MG_RESOURCE_AUDIT24"]=="1" and not z.read(prefix.split("www/magica/")[0]+"required24.tsv"):
        sys.exit("Missing V31 reference index")
    if (b"mgSpeech30" in entry or b"patrolSerial29" not in entry or b"MG28_NATIVE" not in entry or b"portrait99" in entry or b"caption27" in entry or b"sectionVoice28(" in entry or b"voiceCallback261" not in entry or b"MG26_NATIVE" not in entry or b"section25(" in entry or b"shopCommand(" in entry or b"mountMini25" in entry or b"MG25_DISPLAY" not in entry or b"MG24_DISPLAY" not in entry or b"MG22_RECOVERY" not in entry or b"MG33_SLOTS" not in engine or b"drawTime21" in engine or b"ios-probe-menu" in engine or
        b"styleHomeTools" in entry or b"MG22_MEDIA" not in entry or
        b"movieNeedPack" in z.read(prefix+"js/quest/scene0/Top.js") or
        b"key22" not in z.read(prefix+"talk/talk.js") or
        b"mg22_draw" not in z.read(prefix+"js/gacha/GachaAnimation.js")):
        sys.exit("V31 staged web validation failed")
    print("Verified V31 iOS web and media")
    index = z.read(prefix + "index.html").decode("utf-8")
    scripts = re.findall(r"""<script\b[^>]*?\bsrc=["']([^"']+)["']""",index,re.I)
    second = {"js/system/replacement.js","js/libs/jquery-3.7.1.min.js",
              "js/libs/require.js","js/_common/baseConfig.js","js/_common/base.js",
              "js/_common/router.js","js/user/MyPage.js","template/user/MyPage.html",
              "css/user/MyPage.css"}
    for asset in {"engine.js","entry.js","master.bin",*scripts} | second:
        name = re.sub(r"^/magica/", "", asset.split("?")[0])
        if z.getinfo(prefix + name).file_size == 0:
            sys.exit("Empty web asset: " + name)
    print("Verified web entry and",len(scripts),"scripts")
if os.environ["MG_RESOURCE_AUDIT24"]=="1" and b"audit24_done" not in data:
    sys.exit("Missing V31 audit support")
def present56(marker):
    return marker.encode() in data or marker.encode("utf-16le") in data

diagnostic = os.environ["MG_DIAGNOSTICS56"]=="1"
for marker in ("summary49", "previous_fault49", "layer_tree", "[MagiaSample]", "shallow_scan",
               "scene_snapshot", "native_snapshot", "endpoint_scheme=%@", "recovery_sample", "superior_path53"):
    if present56(marker) != diagnostic:
        sys.exit("Incorrect diagnostic configuration for " + marker)
for marker in ("mode=diagnostic", "const diagnostics56=true;") if diagnostic else ("mode=standard", "const diagnostics56=false;"):
    if not present56(marker):
        sys.exit("Missing V56 mode marker " + marker)
for marker in [build, "story_model719", "mgStoryMeshes719", "monitor56", "close30", "memory_warning46", "resources51", "lifetime497", "inventory_cache497", "fallback=lazy497", "index_built", "story_probe31", "mini40", "spfx_stage261", "voiceShow261", "spfx_probe251", "spfx_file251", "background23", "path221_install", "path221_lookup", "native_art22", "movie22", "check_observer", "stream_closed", "receiver_verified", "connect_result", "routes_ready", "client_preface", "binding_verified", "dns=D%u host=", "cn_game", "client_port=", "V31 session", "tls_setup", "alpn_config", "tls_handshake_failed", "alpn_selected", "h2_session_ready", "write_failed", "settings_received", "api_response", "engine_wait", "backend=network", "first_api", "maintenance_response", "/maintenance/magica/config", "resourceLocation", "index_snapshot", "web_listener", "web_asset", "web_navigation", "web_js_state", "127.0.0.1:8982", "mgWebVisibility15", "web_visibility", "web_boot_modules", "web_boot_errors", "web_bridges", "__mg15", "pack_bridge", "pack_lookup", "web_v16", "web_api", "ajax_popup", "inventory_done", "mgTrace17", "web_story", "__mgStory18", "cn_audio", "__mgSound19", "image_missing", "cn_display", "__mgDisplay20"]:
    if not present56(marker):
        sys.exit("Missing package marker " + marker)
PY
mv "$lib" MagiaOffline.dylib
if [[ "$mode" == slim ]]; then
  if [[ ! -f "$tmp/reuse55.json" ]]; then mv "$tmp/MagiaDelta51.mgpack" "$OUT.mgpack"; fi
  if [[ "${MG_CACHE51:-1}" == 1 ]]; then
    "$PY" ../../tools/cn_incremental55.py .magia-split53.zip "$OUT.mgpack" "$tmp/reuse55.json"
  else
    shasum -a 256 "$OUT.mgpack"
  fi
  mv "$tmp/resources51.json" "$OUT.resources51.json"
  if [[ -s "$tmp/MagiaUpgrade51.mgpack" ]]; then
    mv "$tmp/MagiaUpgrade51.mgpack" "$OUT.upgrade.mgpack"
    shasum -a 256 "$OUT.upgrade.mgpack"
  fi
  shasum -a 256 "$OUT.resources51.json"
fi
mv "$tmp/new.ipa" "$OUT.ipa"
if [[ -s "$tmp/split53.pending" ]]; then
  mv -f "$tmp/split53.pending" .magia-split53.zip || echo 'V53 cache could not be saved' >&2
fi
echo "Verified $BUILD (before external signing)"
shasum -a 256 "$OUT.ipa" MagiaOffline.dylib
if [[ "$mode" == slim ]]; then
  wc -c "$OUT.ipa" "$OUT.mgpack" "$OUT.resources51.json"
else
  wc -c "$OUT.ipa"
fi
