#!/bin/bash
# Run from the checkout: bash tools/build_cn_offline.sh extracted MagiaCN.patched9 MagiaCN-V13
set -euo pipefail
cd "$(dirname "$0")/.."
BIN="${1:?expected extracted directory under build/cn-offline}"
GAME="${2:?expected prepared main executable under build/cn-offline}"
OUT="${3:-MagiaCN-V13}"
REV=$(git rev-parse --short=12 HEAD 2>/dev/null || echo local)
BUILD="boot-diag-13a-$REV-$(date -u +%Y%m%d%H%M%S)"
PY="${PYTHON:-python3}"
cd build/cn-offline
sources=( ../../original/cn-offline/MagiaTlsServer.m ../../original/cn-offline/MagiaDevCert.c )
for name in MagiaOffline.m MagiaEngine.m MagiaInterceptor.m MagiaURLProtocol.m \
  MagiaSdkReplies.m MagiaConnectObserve.m MagiaRedirect.m MagiaRebind.c \
  MagiaH2Server.m MagiaLog.m MagiaSpy.mm MagiaSdkLogin.m MagiaStage.m \
  MagiaResScan.m MagiaStartupTrace.mm; do
  sources+=("../../original/cn-offline/$name")
done
for path in ../../original/cn-offline/{MagiaMaintenance,MagiaHostRoute,MagiaTlsServer,MagiaTransport,MagiaH2Wire}.h "${sources[@]}" "$GAME" nghttp2-1.72.0/lib/.libs/libnghttp2.a \
    offline-web/engine.js offline-web/master.bin offline-web/www/magica/index.html; do
  [[ -s "$path" ]] || { echo "Missing or empty: $path" >&2; exit 1; }
done
[[ -d "$BIN/Payload" ]] || { echo "Missing $BIN/Payload" >&2; exit 1; }
echo "Building $BUILD"
tmp=$(mktemp -d ./v13-build.XXXXXX)
trap 'rm -rf "$tmp"' EXIT
lib="$tmp/MagiaOffline.dylib"
xcrun -sdk iphoneos clang -dynamiclib -arch arm64 -fobjc-arc -mios-version-min=12.0 -fblocks \
  -framework UIKit -framework Foundation -framework JavaScriptCore -framework WebKit -framework Network -framework Security -lsqlite3 -lc++ \
  -I nghttp2-1.72.0/lib/includes "-DMAGIA_BUILD_ID=\"$BUILD\"" \
  -Wl,-install_name,@executable_path/MagiaOffline.dylib \
  "${sources[@]}" nghttp2-1.72.0/lib/.libs/libnghttp2.a -o "$lib"
codesign -f -s - "$lib"
"$PY" ../../tools/repack_cn_ipa.py "$BIN" "$GAME" "$lib" "$tmp/new.ipa" offline-web
"$PY" - "$tmp/new.ipa" "$lib" "$BUILD" <<'PY'
import sys, zipfile, pathlib, re
ipa, library, build = sys.argv[1:]
data = pathlib.Path(library).read_bytes()
with zipfile.ZipFile(ipa) as z:
    paths = [p for p in z.namelist() if re.fullmatch(r'Payload/[^/]+\.app/MagiaOffline\.dylib', p)]
    if len(paths) != 1 or z.read(paths[0]) != data:
        sys.exit("Packaged dylib differs from the freshly signed library")
for marker in [build, "scene_snapshot", "check_observer", "stream_closed", "receiver_verified", "native_snapshot", "connect_result", "routes_ready", "endpoint_scheme=%@", "client_preface", "binding_verified", "recovery_sample", "dns=D%u host=", "cn_game", "client_port=", "V13 session", "tls_setup", "alpn_config", "tls_handshake_failed", "alpn_selected", "h2_session_ready", "write_failed", "settings_received", "api_response", "engine_wait", "backend=network", "first_api", "maintenance_response", "/maintenance/magica/config", "resourceLocation", "index_snapshot"]:
    if marker.encode() not in data and marker.encode("utf-16le") not in data:
        sys.exit("Missing V13 marker: " + marker)
PY
mv "$lib" MagiaOffline.dylib
mv "$tmp/new.ipa" "$OUT.ipa"
echo "Verified $BUILD (before external signing)"
shasum -a 256 "$OUT.ipa" MagiaOffline.dylib
