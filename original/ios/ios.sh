#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
app=build/Payload/Magia.app
test -s "$app/www/magica/master.bin"
xcrun --sdk iphoneos clang -target arm64-apple-ios16.0 -isysroot "$(xcrun --sdk iphoneos --show-sdk-path)" -fobjc-arc -Os Main.m -framework UIKit -framework Foundation -framework WebKit -o "$app/Magia"
python3 package_ios.py
