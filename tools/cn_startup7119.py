# SPDX-License-Identifier: GPL-3.0-only
"""Restore the animation completion check before CN92 starts layer 4."""
from hashlib import sha256
from struct import pack

WAIT = 0x1fdde4
REGIONS = (
    # Constructor, update entry and existing single layer transition.
    (0x1fdd10, WAIT, 'd8fd1942df891de53bca4e43459878f681ba4228b173d128e3777d9842d7fc25'),
    (WAIT+16, 0x1fde6c, '7ec8f3577d0280ade3f31d3f10deb0924736db2c46345fb77bab3a7037661c70'),
    # initAnimation, isAnimationFinish, playAnimation, getSequence and touches.
    (0x1fde80, 0x1fe500, '46181a9a949d50870e0513544e1961b172db9813d20141e43dadd5f99300c430'),
    (0x1fe5e8, 0x1fe6b4, '1820924b734ef2ae1054a7e90c9eff26f6f901b2daae1d286e77a4c2fa5d5c74'),
    (0xd09e3d, 0xd09e41, 'ecfe9b7c989ea2ce6286e1f8cff4d61a2615a7ba2844eefd72e475cc3492b9f0'),
    (0xe049a4, 0xe049f5, 'ae51f6d54f8dc5e0088f8772fbca03d2e8efdec9c32eb830fe2b86c9eebc413a'),
)


def apply_startup(image):
    for lo, hi, digest in REGIONS:
        if sha256(image[lo:hi]).hexdigest() != digest:
            raise ValueError(f'Unexpected CN92 startup code or assets at {lo:#x}')
    # The offline input replaced four instructions with NOPs. Mirror the
    # exact state predicate in StartUpSceneLayer::isAnimationFinish. Reuse
    # the existing return at 0x1fde60 while logos are playing. No timer,
    # SDK change or extra transition on touch.
    restored = pack('<4I', 0xb942e408, 0x7100011f, 0x7a451904, 0x54000381)
    if image[WAIT:WAIT+16] not in (pack('<I', 0xd503201f)*4, restored):
        raise ValueError('Unexpected CN92 startup animation check')
    image[WAIT:WAIT+16] = restored


def verify_startup(ipa, app):
    """The CN title must be available before loading any local save."""
    paths = ['package/startup/logo0%d.png' % i for i in range(1, 4)]
    paths += ['resource/image_native/scene/top/toppage_bg_02' + suffix
              for suffix in ('.ExportJson', '0.png', '1.png', '0.plist', '1.plist')]
    for name in paths:
        if app + name not in ipa.NameToInfo or not ipa.getinfo(app + name).file_size:
            raise ValueError('Missing CN startup resource: ' + name)
