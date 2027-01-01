#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-only
# Run from the repo root. Keep the staged image and host binaries private.
set -euo pipefail
if [[ $# -lt 3 || ! -f tools/cn_battle_v68.py || ! -f $1 || ! -f $2 || ! -f $3 ||
      $2 != *.apk || $3 != *.zip ]]; then
  echo 'usage: bash tools/test_cn_suite66.sh CN92 Android185.apk cn_js_update_v2.zip [character folders ...]' >&2
  exit 2
fi
cn=$1 apk=$2 update=$3
shift 3
tmp=$(mktemp -d "${TMPDIR:-/tmp}/cn66.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
export PYTHONDONTWRITEBYTECODE=1
unset PYTHONOPTIMIZE
python3 tools/cn_battle_v68.py "$cn" "$tmp/game"
passed=0
check66() {
  echo "Checking $1"
  shift
  "$@"
  passed=$((passed+1))
}
for t in engine532 motion67 icons67 ai66 auto66 diagonal66 stats66 resume532 round532 condition532 alignment53 timing531 movie63 visibility63; do
  check66 "$t" python3 "tools/test_cn_$t.py" "$cn" "$apk"
done
for t in audio_layout64 cast621 draws60 frames63 layout65 mirror_layout60; do
  check66 "$t" python3 "tools/test_cn_$t.py" "$cn"
done
check66 attack63 python3 tools/test_cn_attack63.py "$cn" "$apk" "$@"
check66 particles67 python3 tools/test_cn_particles67.py "$cn" "$apk" "$update" "$@"
check66 disc_assets67 python3 tools/test_cn_disc_assets67.py "$apk"
check66 audio_report64 python3 tools/test_cn_audio_report64.py
check66 boot node tools/test_cn_boot.js
check66 catalog66 python3 tools/test_cn_tables532.py "$cn" "$apk" --android185
check66 checkpoint node tools/test_cn_checkpoint532.cjs
check66 spfx python3 tools/test_cn_spfx54.py "$apk"
check66 effects68 python3 tools/test_cn_effects68.py "$cn" "$apk"
check66 texture68 python3 tools/test_cn_texture68.py "$cn" "$apk"
check66 flipbook68 python3 tools/test_cn_flipbook68.py
check66 ramp68 python3 tools/test_cn_ramp68.py
check66 quest python3 tools/test_cn_quest_effects521.py "$apk" "$update"
check66 particle python3 tools/test_cn_particle621.py "$apk" "$update" "$@"

flags=(-std=c++17 -O1 -g -pthread)
if [[ ${SANITIZE66:-0} == 1 ]]; then
  flags+=(-fsanitize=address,undefined -fno-sanitize-recover=all)
  if [[ $(uname -s) == Linux ]]; then flags+=(-no-pie); fi
fi
# The draws, frames and movie hosts are already run by their Python tests.
for t in icons67 active531 active_native531 audio64 auto66 bad532 battle_effects diagonal66 hit531 lines66 mirror60 reflect531 replay_tape60 resume532 stats66 superior36 timing65; do
  "${CXX:-c++}" "${flags[@]}" "tools/test_cn_$t.cpp" -lz -o "$tmp/$t"
  check66 "$t.cpp" "$tmp/$t" < "$tmp/game"
done
echo "V68 passed $passed checks"
