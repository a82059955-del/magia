#!/bin/bash
# Offline developer regression suite. Both paths refer to extracted directories.
set -euo pipefail
export MAGIA_WEB="$(cd "${1:?expected staged www/magica}" && pwd)"
source_root="$(cd "${2:?expected extracted v1.8.9 source}" && pwd)"
here="$(cd "$(dirname "$0")" && pwd)"
master="$MAGIA_WEB/master.bin"
node "$here/entries.cjs" "$MAGIA_WEB" "$source_root"
run_upstream() {
    local test_name=$1
    shift
    node -r "$here/staged.cjs" "$source_root/offline/tests/$test_name.js" "$@"
}
for name in part2-hard-initial part2-hard historical-raids last-magia-shop last-magia pillar-missions; do
    run_upstream "$name.integration" "$master"
done
for name in hina-shop historical-five-shops orange190-shop shop-gaps67; do
    run_upstream "$name.integration" "$source_root" "$master"
done
run_upstream historical-event-login.integration real "$source_root" "$master"
for name in raid-retained-at observed-rank-recovery patrol-claim-replay; do
    run_upstream "$name.test"
done
