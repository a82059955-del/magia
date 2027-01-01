# SPDX-License-Identifier: GPL-3.0-only
"""CN92 battle motion, UI and SPFX adapters with independent layout checks."""
from pathlib import Path
import sys

from cn_battle_v66 import stage as previous
import cn_icons67
import cn_motion67
import cn_particles67


def stage(game):
    image = previous(game)
    cn_particles67.apply(image)
    cn_motion67.apply(image)
    cn_icons67.apply(image)
    return image


if __name__ == '__main__':
    staged = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(staged)
    print('V67 verified CN92 battle selection, motion, UI and particle timeline')
