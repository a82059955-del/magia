# SPDX-License-Identifier: GPL-3.0-only
"""CN92 diagonal Blast target shape and optional cached disc label."""
from struct import pack_into, unpack_from

from cn_battle_v63 import SLOT
from cn_battle_v65 import adrp
from cn_layout66 import check_area
from cn_draws60 import BASE, _branch

CODE, LABEL, END = 0x35c0, 0x3600, 0x3640
SITE, FINISH = 0x1dc144, 0x1dc244
# QbLogicTarget::setCamp, getNormalAttackTarget, resolveAttackNormal,
# provoke path, ticket ownership, charId, grid and target eligibility.
REGIONS = (
    (0x235edc,0x236028,'c6f388f0be54d28c9ac5c5926198c5a5e2af75f655c55cd1701f2a0c60da77a6'),
    (0x9be948,0x9be9e0,'fbf70c93f88412681a5620b07bb1d8136eca925ef89268aeb55f76503d943d01'),
    (0x9c119c,0x9c1278,'049034deceafcf41f9fb42cc166f96c8a7c9d7d1a26257a2a55a5e034e87a3ca'),
    (0x1dae8c, 0x1dafb8, '7a92659537aa30cd73d9f80877fa9edd34dd8e597b80aec140ea75a2f38a632f'),
    (0x1dc0b8, 0x1dc274, '8f1570dbc420936a918b87d1401084116d6490f3d8ecf66d64dbcb6c624efdc7'),
    (0x2bc60c, 0x2bc744, '14404c4aec50620b5b28a6910cfec1a82e986865bf5d0f63485ec2c57ee2a370'),
    (0x2bcf1c, 0x2bcf60, '13378a0ca5275ebc3885e75779a188c1e2d6dbaf26110c248481681164422ae5'),
    (0x71c4c, 0x71cf8, 'cf2cfa09ffe7cd813aa180d0d3d989043d8e7cfc72fb43951923a2870917ec37'),
    (0xbc900, 0xbc908, '6f1929ee2376e6ada94db6d2aafe012dfc8382613e73b99aea0c7dea270fac13'),
    (0xbcec0, 0xbced0, '0a1de907725c876499271a4d207dca8127aebe0912756cb6470d056ad27da08a'),
    (0x239f44, 0x239fa4, '0c71fdddcc38126b121b2d7f2f0f7e3d155b808c5de563af23f3bf16b2c36874'),
)


def check_layout(image):
    check_area(image, CODE, END, REGIONS, 'diagonal targets')
    # CN92's two unit classes use identical grid getters.
    for table in (0xf67750, 0xf7f738):
        if unpack_from('<QQ', image, table+16+304) != (BASE+0xbcec0, BASE+0xbcec8):
            raise ValueError('Unexpected CN92 grid dispatch')


def apply(image):
    check_layout(image)
    # After setCamp: x19=logic, x20=resolved primary. The checked prologue
    # saved resolveAttackNormal's x20 (ticket) and return PC at sp+48/+72.
    # The saved LR is data for checking the caller; it is never rewritten.
    # The listener may decline. Restore the displaced comparison on that path.
    words = (
        adrp(CODE, SLOT, 16), 0xf9400210 | (SLOT & 4095)//8 << 10,
        0xb4000170,                       # cbz x16,0x35f4
        0xf9401be9, 0xf94027ea,           # ldr x9,[sp,48] / x10,[sp,72]
        0xa9be53f3, 0xa9012be9,           # push logic, primary, ticket, caller
        0x910003e0, 0x52800861, 0xd63f0200,  # dispatch(sp,67)
        0x910083ff, 0x34000040,           # pop 32; cbz w0,0x35f4
        _branch(CODE+48, FINISH),         # native vector count
        0x710006df, _branch(CODE+56, SITE+4),  # cmp w22,1; original branches
    )
    if CODE+4*len(words) > LABEL:
        raise ValueError('CN92 diagonal target adapter overflow')
    pack_into(f'<{len(words)}I', image, CODE, *words)
    pack_into('<I', image, SITE, _branch(SITE, CODE))

    # QbUiDisc::setDiscInfo keeps disc/owner in x20/x21 and the initialized
    # std::string at sp+8. No replacement outside this single caller.
    words = (
        adrp(LABEL, SLOT, 16), 0xf9400210 | (SLOT & 4095)//8 << 10,
        0xb4000110,                       # cbz x16,0x3628
        0x910023e0, 0xa9be57f4, 0xf9000be0,  # name, push disc/owner/name
        0x910003e0, 0x528008c1, 0xd63f0200,  # dispatch(sp,70)
        0x910083ff, 0x39c07fe8, _branch(0x362c, 0x235f98),
    )
    if LABEL+4*len(words) > END:
        raise ValueError('CN92 disc label adapter overflow')
    pack_into(f'<{len(words)}I', image, LABEL, *words)
    pack_into('<I', image, 0x235f94, _branch(0x235f94, LABEL))
