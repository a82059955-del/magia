#!/bin/bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
mkdir -p "$root/build"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
# FFmpeg n7.1.3, LGPL-only. No networking, external libraries or demuxers.
rev=f46e514491172d15bd74b4abb1814cd2f05a763e
curl -fsSL --retry 2 "https://codeload.github.com/FFmpeg/FFmpeg/tar.gz/$rev" -o ff.tar.gz
tar -xzf ff.tar.gz
cd "FFmpeg-$rev"
sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
flags="-target arm64-apple-ios16.0 -isysroot $sdk"
./configure --target-os=darwin --arch=aarch64 --enable-cross-compile --cc="$(xcrun -f clang)" \
 --sysroot="$sdk" --extra-cflags="$flags" --extra-ldflags="$flags" --disable-asm \
 --disable-autodetect --disable-everything --disable-programs --disable-doc --disable-network \
 --disable-debug --disable-avdevice --disable-avformat --disable-avfilter --disable-swscale \
 --disable-swresample --disable-postproc --disable-videotoolbox --disable-audiotoolbox \
 --disable-coreimage --enable-decoder=hca --enable-small || { tail -60 ffbuild/config.log; exit 1; }
grep -q '^#define CONFIG_HCA_DECODER 1' config_components.h
make -j4 libavcodec/libavcodec.a libavutil/libavutil.a
xcrun --sdk iphoneos clang -target arm64-apple-ios16.0 -isysroot "$sdk" -fobjc-arc -Os \
 -DMAGIA_AAC_PLAYER=1 "$root/original/ios/Main.m" -I. libavcodec/libavcodec.a libavutil/libavutil.a \
 -lz -framework UIKit -framework Foundation -framework WebKit -framework AVFoundation \
 -framework CoreAudio -framework AudioToolbox -framework CoreFoundation -o "$root/build/Magia"
python3 "$root/original/ios/cross/check_layout.py" "$root/build/Magia"

# Exercise the same codec and AVAudioFile writer using a macOS runner.
cd "$tmp"
mkdir smoke
tar -xzf ff.tar.gz -C smoke --strip-components=1
cd smoke
./configure --disable-asm --disable-autodetect --disable-everything --disable-programs \
 --disable-debug --disable-doc --disable-network --disable-avdevice --disable-avformat \
 --disable-avfilter --disable-swscale --disable-swresample --disable-postproc \
 --disable-videotoolbox --disable-audiotoolbox --disable-coreimage --enable-decoder=hca --enable-small
make -j4 libavcodec/libavcodec.a libavutil/libavutil.a
python3 "$root/original/audio/test_plain.py" --fixture
xcrun --sdk macosx clang -fobjc-arc -Os "$root/original/audio/test_writer.m" -I. \
 libavcodec/libavcodec.a libavutil/libavutil.a -framework Foundation -framework AVFoundation \
 -framework AudioToolbox -framework CoreAudio -framework CoreFoundation -o smoke-test
./smoke-test
