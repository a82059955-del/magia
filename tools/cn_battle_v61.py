"""Validate the CN92 Battle Clear tap, animation and voice paths on V60."""
from hashlib import sha256
from pathlib import Path
import sys

from cn_battle_v60 import stage as previous

# V60 already covers the sequence table and onWinCutin. Also check the
# director tap, wait, completion callback, armature, scheduler and UI layout.
REGIONS = (
    (0x557c, 0x558c, 'bf619e31854edffc079045d6b8ff490d8fdba2d89f5e7891b77ca4443c02c80f'),
    (0x55e0, 0x55f0, 'be469a29dca338fada903f5ef84fb68ed9e01eb6139779a8dcbd18ff2e0f6f4f'),
    (0x5f78c, 0x5f7b8, '912243cbbed391a055e9e07e0556a3daea734e9abfc522c46fd90c6cc8029cfb'),
    (0x62f78, 0x62fb8, '9fa4df4fa63a9756a719c75efb189b862d2fae978fc8e7e9581a3ed488e746eb'),
    (0x63010, 0x63018, '367156650b5cfa7fc82c84e28091427332992c4536a807c2dda78f084f077c1b'),
    (0x635b0, 0x635f0, '59cfd232cbd2675bb954decfbc9ae452a8bb0b48a037a571c7360c1166e5ee90'),
    (0x15d028, 0x15d038, '88138b8429f7e7a060200e86841c97fd6ffce12e1d573a9ba66760f1d26acf38'),
    (0x2529cc, 0x252aa4, '58aadb55cc1acd4e7ee7c4901f9a98d73e9c676eb19b63764c7ce04a79de1014'),
    (0x253bb4, 0x253bbc, '20c3cf3b61eb3d69a1f0bdcc870fb1ff285f3f542948523ae405f8f151895ec9'),
    (0x27ec58, 0x27ed1c, 'bd4a23a3810ea5327d47270d969288c59a2cc4755f849d1362ce4505b72543a6'),
    (0x282d00, 0x283030, '69dfdbb3cfc6192e2819f522299092622c130b7cfade1c40cd7009317f76728f'),
    (0x93eb88, 0x93ed50, 'c244e06eb6f59b3deb72b5001964157498bb06fac676c927330d473ac034e35b'),
    (0x94c15c, 0x94c164, '409eb20644f9b8111cbb2032ed50822a4c3fca30f4c250cbd709722c833d1585'),
    (0x962688, 0x9626ac, '204c811a47022455b2760d9e30e84bf14d311f97a371286f92dd3c87c717167e'),
    (0x9a7f24, 0x9a83a0, '662f992c3dc4491c6070435a860e3c57bc7127acc3913133daa34a3f527c56a4'),
    (0xfa3e60, 0xfa3ee0, '441c0c57f53cee9041c49e81519950b8f454625c48c992911749791c7eca895f'),
    (0xfc81d8, 0xfc8770, '3cef7a7bdf9ed1106283abd2c57dc9bc52ceae3daa28b7f2f4e83197357c22c6'),
    (0xfd5130, 0xfd51b0, '1b51e0582d23bbd79ef7ebdcc0b907fc5790ea20619a46304597cb3406ec37c7'),
)


def stage(game):
    out = previous(game)
    for start, end, expected in REGIONS:
        if sha256(out[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 Battle Clear layout at {start:#x}')
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V61 verified CN92 Battle Clear, V60 Mirrors and battle layout')
