# SPDX-License-Identifier: GPL-3.0-only
"""Bind CN92's optional story model provider and stage the ADV adapters."""
from hashlib import sha256
from pathlib import Path
from struct import pack_into, unpack_from
import json
import sys

from cn_battle_v68 import stage as previous
from cn_draws60 import BASE, _branch
from cn_layout66 import check_area
from cn_story_cues7117 import STOP_SLOT, apply_story_cues

SITE, SPRITE = 0x224ad8, 0x9b7ea0
CODE, END, SLOT = 0x2300, 0x2318, 0x1203060
REGIONS = (
    (0xb069c, 0xb0eec, '025a9397b677b047763edbff496ef8a1e26bfe45d5f971bf3e0f3d9c23d49333'),
    (0x12f704, 0x12f76c, '10049e9198b8dbaa01b1b12986af421126b026698638f46255f7b9e820836444'),
    (0x151bd0, 0x151e9c, '4b64ec695a9ff544c2071f6edd391666ee19159ae7b384a418bf33b514fc85b0'),
    (0x2249c8, 0x225bf8, '7dc2d28998a06614379d25e2bba359a461b16dd162aeb14b7f8173972ebf293f'),
    (0xf9a0a8, 0xf9a1c8, '08671b820f189e105f71e5fd82b4277ec878bee224545d5c2c514ae0a20c9f11'),
    (0x55e0, 0x55f0, 'be469a29dca338fada903f5ef84fb68ed9e01eb6139779a8dcbd18ff2e0f6f4f'),
    (0x93f59c, 0x93fc88, '480083837f3f6b184468d1a3b4b99f85c8205184c27796f37a124e396d7d78a7'),
    (0x9513d4, 0x951444, 'abe40d2c45755ed05f94226d45f20e9ec2344ef6d089b0a2676070425aba0c4a'),
    (0x9607a4, 0x9607e8, '0378304ac969c3d43a89393699e439a6883f14d477af9d9bc3616fdfeade14a1'),
    (0x960a2c, 0x960b3c, '4534b1d12a4b94091edae17694e4d1b4ccf577fd8894a1f48ee11c505b1188f7'),
    (0x9accf4, 0x9ad194, '239c101a27ab2ae52a790060568a38adba60b7661a0fa7b879bcecd2d39ee5a9'),
    (0x9b7d60, 0x9b7f34, 'd8f56bc50c0aa4af1e12960e188272b36822ef0042d1ea92792ff6d429ccb4b3'),
    (0x9b8b94, 0x9b8b9c, '0492b94e361dae076df9ad0a4a38f94bf328817a62bd062e34255a9227b08e7c'),
    (0x9ba990, 0x9ba9b0, 'ae3b4c2b775d332f0ffb935256bf1dcf773d961b0bbf0caa1430cdcc0f09825f'),
    (0x9d10f0, 0x9d1100, 'b547049d03297bb7217f8813b4c17d3a19b3fb00189e74c7e4a0ed19e7d4e244'),
    (0x9dec4c, 0x9dec64, '5dd8f8b8dd39617b94cc7e973b37006113e77a787c3e01bee5900a239ec270b1'),
    (0x9dffc8, 0x9e0038, 'a1aaaba94738da80f6cc7f5029294d5f0664b1562fd508e68d5c06dddaa77ab9'),
)


def apply(image):
    check_area(image, CODE, END, REGIONS, 'story model')
    count = unpack_from('<I', image, 16)[0]
    off, slot = 32, False
    for _ in range(count):
        cmd, size = unpack_from('<II', image, off)
        if cmd == 25:
            name, vm, length, _, disk, _, prot = unpack_from('<16s4Q2I', image, off+8)
            # Both optional callbacks must be in unoccupied zero-fill space.
            if name.rstrip(b'\0') == b'__DATA' and prot == 3 and vm+disk <= BASE+SLOT < BASE+STOP_SLOT <= vm+length-8:
                slot = True
            for p in range(off+72, off+size, 80):
                address, span = unpack_from('<QQ', image, p+32)
                if address < BASE+STOP_SLOT+8 and address+span > BASE+SLOT:
                    raise ValueError('Occupied story callback slot')
        off += size
    if not slot or unpack_from('<I', image, SITE)[0] != _branch(SITE, SPRITE, True):
        raise ValueError('Unexpected story model provider layout')
    # The original model.json branch and every normal Sprite::create call stay
    # intact. Here x0 is the fallback path and x19 the StoryCharaLive2DSprite.
    pages = (SLOT >> 12) - (CODE >> 12)
    pack_into('<6I', image, CODE,
              0x90000010 | (pages & 3) << 29 | (pages >> 2) << 5,
              0xf9400210 | ((SLOT & 4095) // 8) << 10,  # provider(path, actor)
              0xb4000070,                              # cbz x16, original
              0xaa1303e1, 0xd61f0200,                # mov x1,x19 / br x16
              _branch(CODE+20, SPRITE))
    pack_into('<I', image, SITE, _branch(SITE, CODE, True))


def stage(game):
    image = previous(game)
    from cn_viewport7113 import apply_frame
    from cn_story_text7114 import apply_story_text
    from cn_story_items7116 import apply_story_items
    from cn_opening7117 import apply_opening
    from cn_image_read7119 import apply_image_read
    from cn_startup7119 import apply_startup
    from cn_charge7120 import apply_charge_combo
    apply(image)
    apply_frame(image)
    apply_story_text(image)
    apply_story_items(image)
    apply_story_cues(image)
    apply_opening(image)
    apply_image_read(image)
    apply_startup(image)
    apply_charge_combo(image)
    return image


def header():
    root = Path(__file__).resolve().parents[1]
    paths = {'Sampler': root / 'original/cn-offline/MagiaStoryModel719.js',
             'Core': root / 'Vendor/core.js'}
    for name, path in paths.items():
        raw = path.read_text(encoding='utf8')
        if name == 'Core' and sha256(path.read_bytes()).hexdigest() != '25ae938cb4fe282ce189b357bcc97e603d1e1f7ec78bf04150d401c23cdc792f':
            raise ValueError('Unexpected Cubism runtime')
        yield 'static const char mgStory' + name + '[] = ' + json.dumps(raw, ensure_ascii=False).replace('?', r'\?') + ';\n'


if __name__ == '__main__':
    image = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[3]).open('x', encoding='utf8') as target:
        target.writelines(header())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(image)
    print('V71.9 verified CN92 story model provider and embedded Cubism runtime')
