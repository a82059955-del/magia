#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
test -s index.html
mkdir -p build/Payload/Magia.app
app=build/Payload/Magia.app
if [[ "$(uname -s)" == Darwin ]]; then
  xcrun --sdk iphoneos clang -target arm64-apple-ios16.0 -isysroot "$(xcrun --sdk iphoneos --show-sdk-path)" -fobjc-arc -Os Main.m -framework UIKit -framework Foundation -framework WebKit -o "$app/Magia"
else
  zig="${ZIG:-zig}"
  "$zig" cc -target aarch64-ios.16.0 -Oz -fobjc-arc -c Main.m -o build/Main.o
  "$zig" build-exe build/Main.o -target aarch64-ios.16.0 -femit-bin="$app/Magia" -O ReleaseSmall -lc -Lstubs -lobjc -lUIKit -lFoundation -lWebKit -lCoreFoundation
fi
if [[ "$(git log -1 --format=%s)" == "Build private iOS voice compatibility test 086" ]]; then
  MAGIA_ADX_TEST=accepted-2.31.01 bash original/audio/build.sh
fi
python3 package_ios.py
