# SPDX-License-Identifier: GPL-3.0-only
"""Complete CN92's native prologue once its bundled resources are ready."""
from hashlib import sha256
from struct import pack_into

UPDATE = 0x17f5f8
SITE = 0x17f6a0
REGIONS = (
    (UPDATE, 0x17faf4, '676b0164a691755738a0cf2fccae722b698ef7b2c8a3b8e1115e07bb582a1930'),
    (0x181758, 0x181784, 'd952f2da8fd649a7688d94ae2a9c5640debbf4150eb27d259ef4d15d4cfe8d0f'),
)


def apply_opening(image):
    for start, end, expected in REGIONS:
        if sha256(image[start:end]).hexdigest() != expected:
            raise ValueError(f'Unexpected CN92 prologue state machine at {start:#x}')
    # Offline boot already validated the local data. At this point only, the
    # task queue is exhausted, notifyJs("OP999") has run and layer 22 closed.
    # Replace mov x0,x19 / bl downloadMain with the same ready state written
    # by downloadMovie's completion. Next update sends "prologue" and pops
    # the scene itself. Leave download settings and movie/voice playback alone.
    pack_into('<II', image, SITE, 0x528000c8, 0xb9031a68)  # w8=6; [x19+0x318]=w8
