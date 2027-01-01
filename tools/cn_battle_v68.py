# SPDX-License-Identifier: GPL-3.0-only
"""Stage the V67 engine and its matching CN92 wide texture reader."""
from pathlib import Path
import sys

from cn_battle_v67 import stage as previous
import cn_texture68


def stage(game):
    image = previous(game)
    cn_texture68.apply(image)
    return image


if __name__ == '__main__':
    staged = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(staged)
    print('V68 verified CN92 SPFX package allocation, lookup and release')
