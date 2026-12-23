#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
app=build/Payload/Magia.app
test -f "$app/www/magica/entry.js"
cp ../collection/collection.{js,css} "$app/www/magica/"
python3 art.py
python3 index90.py
python3 index91.py
python3 scenarios.py
python3 install_stage.py
sdk=$(xcrun --sdk iphoneos --show-sdk-path)
xcrun --sdk iphoneos clang -target arm64-apple-ios16.0 -isysroot "$sdk" -fobjc-arc -fblocks -Os -framework Foundation -framework UIKit -framework WebKit -Wl,-no_adhoc_codesign Main.m -o "$app/Magia"
python3 package_ios.py
