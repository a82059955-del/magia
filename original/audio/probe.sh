#!/bin/bash
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
app="$(cd "$here/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
if [ -n "${ADX_LE_ZIP:-}" ]; then
 cp "$ADX_LE_ZIP" sdk.zip
elif [ "${MAGIA_ADX_TEST:-}" = "accepted-2.31.01" ]; then
 curl -fsSL --max-time 150 --retry 1 'https://game.criware.jp/download/12936/?tmstv=1790575443' -o sdk.zip
else
 echo 'Supply the absolute path of your licensed SDK in ADX_LE_ZIP.' >&2
 exit 1
fi
echo 'a8996d1096ecab760c1fedd5a32a7bcb5013c1894bd555d19c6b33f765ccc5b4  sdk.zip' | shasum -a 256 -c -
unzip -q sdk.zip 'cri/ios/*' 'cri/macosx/*' 'cri/pc/samples/criatom/data/Public/*'
common=(-framework AudioToolbox -framework CoreAudio -framework AVFoundation -framework Foundation -framework CoreFoundation -framework Accelerate -lc++)
ios=(xcrun --sdk iphoneos clang -target arm64-apple-ios16.0 -isysroot "$(xcrun --sdk iphoneos --show-sdk-path)")
"${ios[@]}" -c "$here/probe.c" -Icri/ios/include -o probe.o
"${ios[@]}" -fobjc-arc -Os "$app/Main.m" probe.o cri/ios/libs/libcri_ware_ios_LE.a "${common[@]}" -framework UIKit -framework WebKit -o probe-ios
echo 'MAGIA_ATOM arm64 iOS link OK'
xcrun --sdk macosx clang "$here/probe.c" -Icri/macosx/include cri/macosx/libs/libcri_ware_macosx_LE.a "${common[@]}" -framework AudioUnit -framework CoreServices -o probe-mac
echo 'MAGIA_ATOM macOS link OK'
exe="$PWD/probe-mac"
cd cri/pc/samples/criatom/data/Public
"$exe"
