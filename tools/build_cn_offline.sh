#!/bin/bash
# Run from the checkout: bash tools/build_cn_offline.sh extracted MagiaCN.patched9 MagiaCN-V31
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="${1:?expected extracted directory under build/cn-offline}"
GAME="${2:?expected prepared main executable under build/cn-offline}"
OUT="${3:-MagiaCN-V31}"
REV=$(git rev-parse --short=12 HEAD 2>/dev/null || echo local)
BUILD="boot-diag-49.7-$REV-$(date -u +%Y%m%d%H%M%S)"
PY="${PYTHON:-python3}"
AUDIT="${MG_RESOURCE_AUDIT24:-0}"
[[ "$AUDIT" == 1 || "$AUDIT" == 0 ]] || exit 2
export MG_RESOURCE_AUDIT24="$AUDIT"
cd build/cn-offline
sources=( ../../original/cn-offline/MagiaTlsServer.m ../../original/cn-offline/MagiaDevCert.c ../../original/cn-offline/MagiaWebIndex.m )
for name in MagiaOffline.m MagiaEngine.m MagiaInterceptor.m MagiaURLProtocol.m \
  MagiaSdkReplies.m MagiaConnectObserve.m MagiaRedirect.m MagiaRebind.c \
  MagiaH2Server.m MagiaLog.m MagiaSlots.mm MagiaSpy.mm MagiaSdkLogin.m MagiaStage.m \
  MagiaResScan.m MagiaStartupTrace.mm MagiaWebHost.m MagiaWebHTTP.c MagiaPackBridge.m MagiaInventory.m; do
  sources+=("../../original/cn-offline/$name")
done
for path in ../../original/cn-offline/MagiaSlots.js ../../original/cn-offline/MagiaSlotZip.hpp ../../original/cn-offline/MagiaProbe49.hpp ../../original/cn-offline/{MagiaResources,MagiaPaths221,MagiaNative22,MagiaVoice23,MagiaMedia24,MagiaSPFX251,MagiaAlias261,MagiaSplit261,MagiaETC261,MagiaEffects251,MagiaEffectCache494,MagiaAudit24,MagiaAuditRun24,MagiaPackIO,MagiaVisibility,MagiaWebHTTP,MagiaMaintenance,MagiaHostRoute,MagiaTlsServer,MagiaTransport,MagiaH2Wire}.h ../../original/cn-offline/MagiaWebBoot.js "${sources[@]}" "$GAME" nghttp2-1.72.0/lib/.libs/libnghttp2.a \
    offline-web/engine.js offline-web/master.bin offline-web/www/magica/{index.html,engine.js,entry.js,master.bin}; do
  [[ -s "$path" ]] || { echo "Missing or empty: $path" >&2; exit 1; }
done
[[ -d "$BIN/Payload" ]] || { echo "Missing $BIN/Payload" >&2; exit 1; }
echo "Building $BUILD"
tmp=$(mktemp -d "$PWD"/v31-build.XXXXXX)
trap 'rm -rf "$tmp"' EXIT
lib="$tmp/MagiaOffline.dylib"
"$PY" ../../tools/cn_battle_v497.py "$GAME" "$tmp/MagiaCN497"
"$PY" - ../../original/cn-offline/MagiaWebBoot.js "$tmp/MagiaBootSource.h" <<'PYBOOT'
import json, pathlib, sys
script = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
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
    -I "$tmp" -I nghttp2-1.72.0/lib/includes "-DMG_RESOURCE_AUDIT24=$AUDIT" \
    "-DMAGIA_BUILD_ID=\"$BUILD\"" -c "$source" -o "$object"
  objects+=("$object")
done
xcrun -sdk iphoneos clang++ -dynamiclib -arch arm64 -mios-version-min=12.0 -fobjc-arc \
  -weak_framework UniformTypeIdentifiers -framework UIKit -framework ImageIO -framework CoreGraphics -framework Foundation -framework JavaScriptCore -framework WebKit -framework Network -framework Security -lcompression -lz -lsqlite3 \
  -Wl,-install_name,@executable_path/MagiaOffline.dylib \
  "${objects[@]}" nghttp2-1.72.0/lib/.libs/libnghttp2.a -o "$lib"
codesign -f -s - "$lib"
"$PY" ../../tools/repack_cn_ipa.py "$BIN" "$tmp/MagiaCN497" "$lib" "$tmp/new.ipa" offline-web --web-v31
"$PY" - "$tmp/new.ipa" "$lib" "$BUILD" "$tmp/MagiaCN497" <<'PY'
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
    from cn_story31 import verify_story
    from cn_resources43 import verify43
    verify43(z, prefix)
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
    with z.open(prefix+"master.bin") as packaged, open("offline-web/www/magica/master.bin","rb") as source:
        while True:
            chunk=source.read(1048576)
            if packaged.read(1048576)!=chunk:
                sys.exit("V31 must preserve the original iOS master.bin")
            if not chunk:
                break
    engine=z.read(prefix+"engine.js")
    from cn_web_v22 import verify_native482
    verify_native482(entry.decode("utf8"),engine.decode("utf8"))
    if (b"function recoveryMenu32(" not in entry or b"offline_arena_unavailable" not in engine or
        b"function tabGroup32(" not in z.read(prefix+"js/_common/router.js")):
        sys.exit("Missing recovery, arena guard or navigation changes")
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
for marker in [build, "lifetime497", "inventory_cache497", "fallback=lazy497", "index_built", "story_probe31", "mini40", "spfx_stage261", "voiceShow261", "spfx_probe251", "spfx_file251", "background23", "path221_install", "path221_lookup", "native_art22", "movie22", "scene_snapshot", "check_observer", "stream_closed", "receiver_verified", "native_snapshot", "connect_result", "routes_ready", "endpoint_scheme=%@", "client_preface", "binding_verified", "recovery_sample", "dns=D%u host=", "cn_game", "client_port=", "V31 session", "tls_setup", "alpn_config", "tls_handshake_failed", "alpn_selected", "h2_session_ready", "write_failed", "settings_received", "api_response", "engine_wait", "backend=network", "first_api", "maintenance_response", "/maintenance/magica/config", "resourceLocation", "index_snapshot", "web_listener", "web_asset", "web_navigation", "web_js_state", "127.0.0.1:8982", "mgWebVisibility15", "web_visibility", "web_boot_modules", "web_boot_errors", "web_bridges", "__mg15", "pack_bridge", "pack_lookup", "web_v16", "web_api", "ajax_popup", "inventory_done", "mgTrace17", "web_story", "__mgStory18", "cn_audio", "__mgSound19", "image_missing", "cn_display", "__mgDisplay20"]:
    if marker.encode() not in data and marker.encode("utf-16le") not in data:
        sys.exit("Missing V31 marker: " + marker)
PY
mv "$lib" MagiaOffline.dylib
mv "$tmp/new.ipa" "$OUT.ipa"
echo "Verified $BUILD (before external signing)"
shasum -a 256 "$OUT.ipa" MagiaOffline.dylib
