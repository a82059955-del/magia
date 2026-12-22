#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p build/Payload/Magia.app
app=build/Payload/Magia.app
if [[ "$(uname -s)" == Darwin ]]; then
  xcrun --sdk iphoneos clang -target arm64-apple-ios16.0 -isysroot "$(xcrun --sdk iphoneos --show-sdk-path)" -fobjc-arc -Os Main.m -framework UIKit -framework Foundation -framework WebKit -o "$app/Magia"
else
  zig="${ZIG:-zig}"
  "$zig" cc -target aarch64-ios.16.0 -isystem "$(dirname "$zig")/lib/libc/include/any-macos-any" -Oz -fobjc-arc -c Main.m -o build/Main.o
  "$zig" build-exe build/Main.o -target aarch64-ios.16.0 -femit-bin="$app/Magia" -O ReleaseSmall -lc -Lstubs -lobjc -lUIKit -lFoundation -lWebKit -lCoreFoundation
fi
test -f package_ios.py && python3 package_ios.py
