# SPDX-License-Identifier: GPL-3.0-only
"""CN92 QbUnit::resetParameter. Keep per-reset bonuses outside the ordinary cap."""
from struct import pack_into

from cn_battle_v63 import SLOT
from cn_battle_v65 import adrp, CODE as END
from cn_layout66 import check_area
from cn_draws60 import _branch

CODE = 0x3760
CALC = 0x23ad80
CALLS = (0x23a9b4, 0x23aaa4, 0x23ab98)  # passive, formation, current status
REGIONS = (
    (0xa89a0, 0xa8b80, '84e3180f203e6a3e749fd1a9df8dc1110e3d9105848d07dad0620b4e1f42dbea'),
    (0xcef6c0, 0xcef750, '30a7ac199f3c8b009b8d3acfbe678f61e614edf0918376cfdf1d03865c7668ff'),
    (0xbc9c0, 0xbca00, '4794ec554173ff3f4a808bbe1aa79bd89d431543d858c461ecc3382a588695bf'),
    (0x23a8ac, 0x23ad80, '8a938828a7b57f34b828a82862fd51fdb60ec84b35090d7dd5090645fefeb26b'),
    (0x23ad80, 0x23af20, '972befd972074460c68a32df65ed80c21309d27ced4da88630ac15e11a238981'),
    (0x11dcb4, 0x11dcc4, 'e8bbec77c26a45fc1c2ded1c3f3f91531c428fde6d76e07f1bec58b34cf46b96'),
    (0x11dea8, 0x11ded0, '914e026a425645104604f103eb043ba525b12db198a2c06262a7929b101af9ed'),
    (0x239e70, 0x239ed8, 'f0a6b09c7df9eac4723f8db83fb784fc7543bd386a9da99db149e5079267c16b'),
    (0xcef840, 0xcef900, '8c902497a8d6a6ae44bb1ba9090d4876a91491e55c10742e6b51b9abe7c78cce'),
)


def check_layout(image):
    check_area(image, CODE, END, REGIONS, 'stats')


def apply(image):
    check_layout(image)
    # x28 is saved and restored on both paths and unused throughout this
    # exact resetParameter. Its two halves are local to this invocation.
    # The typed listener can claim a bonus by invoking CALC exactly once.
    # Unbound or declined calls tail-call the untouched CN function.
    words = (
        0xaa0103f4, 0xaa1f03fc, _branch(0x3768, 0x23a8d0),   # x20=x1, x28=0
        adrp(0x376c, SLOT, 16), 0xf9400210 | (SLOT & 4095)//8 << 10,
        0xb4000150,                       # cbz x16,0x379c
        0xa9be07e0, 0xa9017bfc,           # push unit, art, totals, lr
        0x910003e0, 0x52800841, 0xd63f0200,  # dispatch(sp,66)
        0x2a0003e9, 0xa9417bfc, 0xa8c207e0,  # w9=handled, pop all
        0x35000049, _branch(0x379c, CALC), 0xd65f03c0,
        # The original clamp, +1000, float division, fcvtas and status
        # icon handling remain native. No expanded QbUnit or save layout.
        0xb942de68, 0x0b1c0108, _branch(0x37ac, 0x23ac30),  # add w8,w8,w28
        0xb942e268, 0x8b5c8108, _branch(0x37b8, 0x23aca4),  # add x8,x8,x28,lsr #32
    )
    if CODE+4*len(words) > END:
        raise ValueError('CN92 stat adapter overflow')
    pack_into(f'<{len(words)}I', image, CODE, *words)
    for site in CALLS:
        pack_into('<I', image, site, _branch(site, 0x376c, True))
    for site, target in ((0x23a8cc,CODE), (0x23ac2c,0x37a4), (0x23aca0,0x37b0)):
        pack_into('<I', image, site, _branch(site, target))

    # QbCamp::applyChain selects the Charge table with the same three
    # flags as Android. Change only ordinary Charge disc power, never
    # the accumulated Charge count, combo bonus or discharge multipliers.
    for index in (0, 1, 4, 5):
        pack_into('<f', image, 0xcef700+4*index, 1.0)
