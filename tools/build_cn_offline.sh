#!/bin/bash
# 国服 iOS 离线 dylib 编译与 IPA 打包脚本（build-diag-05a 及之后）
# 用法: ./build_cn_offline.sh <二进制基底> <输出名> [dylib输出]
#   例: ./build_cn_offline.sh extracted MagiaCN.patched9 cn-madoka-offline-boot-diag-05a
set -euo pipefail
cd "$(dirname "$0")/.."

BIN="${1:?缺二进制基底目录名(build/cn-offline/下)}"
GAME="${2:?缺已补丁游戏二进制名}"
OUT="${3:-cn-madoka-offline-test}"
cd "build/cn-offline"

# 1) 同步源码
for f in MagiaOffline MagiaEngine MagiaInterceptor MagiaURLProtocol MagiaSdkReplies \
         MagiaConnectObserve MagiaRedirect MagiaRebind MagiaH2Server MagiaLog \
         MagiaSpy MagiaSdkLogin MagiaStage MagiaResScan; do
  cp "../../original/cn-offline/$f.m" . 2>/dev/null || cp "../../original/cn-offline/$f.mm" . 2>/dev/null
  cp "../../original/cn-offline/$f.c" . 2>/dev/null || true
done

# 2) 编译 dylib（iOS arm64，nghttp2 静态库，sqlite3）
xcrun -sdk iphoneos clang -dynamiclib -arch arm64 -fobjc-arc -mios-version-min=12.0 -fblocks \
  -framework UIKit -framework Foundation -framework JavaScriptCore -framework WebKit -lsqlite3 \
  -I nghttp2-1.72.0/lib/includes \
  MagiaOffline.m MagiaEngine.m MagiaInterceptor.m MagiaURLProtocol.m MagiaSdkReplies.m \
  MagiaConnectObserve.m MagiaRedirect.m MagiaRebind.c MagiaH2Server.m MagiaLog.m \
  MagiaSpy.mm MagiaSdkLogin.m MagiaStage.m MagiaResScan.m \
  nghttp2-1.72.0/lib/.libs/libnghttp2.a \
  -o MagiaOffline.dylib

# 3) 签名（ad-hoc，Sideloadly 重签前占位）
codesign -s - MagiaOffline.dylib

# 4) 打包
PY="/Applications/DeepSeek Harness.app/Contents/Resources/runtime/primary-runtime/dependencies/python/bin/python3"
"$PY" ../../tools/repack_cn_ipa.py "$BIN" "$GAME" MagiaOffline.dylib "$OUT.ipa" offline-web

# 5) 摘要
shasum -a 256 "$OUT.ipa" MagiaOffline.dylib
