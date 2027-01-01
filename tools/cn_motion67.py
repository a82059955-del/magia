# SPDX-License-Identifier: GPL-3.0-only
"""CN92 diagonal Blast movement selection, completion observation and positioning."""
from struct import pack_into, unpack_from

from cn_battle_v63 import SLOT
from cn_battle_v65 import adrp
from cn_draws60 import _branch
from cn_layout66 import check_area

CODE, END, STRIDE = 0x2600, 0x2e00, 0x40
SITES = (0x1b503c, 0x1b5484, 0x1b4be4, 0x1b578c, 0x1c1138, 0x1c12e8)
GRID = (0x1c11a4, 0x1c1354)

# Both wait states, onSubAttackIn through SubAttackDone, position/camera,
# move-type selection, default names, playback and armature accessors.
REGIONS = (
    (0x1b4bdc, 0x1b4c44, '717bdb981723e69225d7715e97cd1d0a17ddf36964354dc1db5cacb9dd952507'),
    (0x1b4fb0, 0x1b5818, '9d36090495d0863f1bb89b17207f569e87ae76c584fc7db7fb81bd9ce5122ae4'),
    (0x1c10c8, 0x1c158c, 'a7a678d12f78f9dd7a2a59508694f4fa5bba001707cddc213d80184c2506356f'),
    (0x686cc, 0x686f0, '41065ace89e9863d9193a2fe8b558bcbbd26b7d9d32ad5fdad5dd6306921f0c7'),
    (0xe030db, 0xe0311e, 'd572a5cf95624c696cb54b431de5b135fd9c28976df06f40fbab934e1266c1c8'),
    (0x67008, 0x6753c, '7f5f148edab041a402ba32a476b76237be3bef6f304c913e4302dbc361bd3952'),
    (0xc132c, 0xc1640, '897fee1c5d9a1c8138b22d0903cfd98ee2b6984fa2812e89125698dd70f64c13'),
    (0x6de34, 0x6de3c, '158b883d28ae0c7536fdd09044c6867a91fd844bd6ac7ddeaeee4875b9b42a57'),
    (0x94c15c, 0x94c164, '409eb20644f9b8111cbb2032ed50822a4c3fca30f4c250cbd709722c833d1585'),
    (0x9a86c8, 0x9a86d0, 'd598436bff3a9dd6f386d52e9d196b4b622d920d9df2d4b374773cddd2c4c4b8'),
    (0xa10268, 0xa10288, '55fbb3643d018041b71d1dbe5dfe184f97d7e6ae3a11435137d4dffc52fb30e9'),
)


def apply(image):
    check_area(image, CODE, END, REGIONS, 'diagonal movement')
    for index, site in enumerate(SITES):
        phase, pc = 71+index, CODE+STRIDE*index
        displaced, = unpack_from('<I', image, site)
        call = [0x52800001 | phase << 5, 0xd63f0200]  # mov w1,phase / blr x16
        words = []
        if phase in (73, 74):
            # Observe only after CN consumed the entrance completion flag
            # or marked the strike complete. Neither observer can advance it.
            words.append(displaced)
        words.extend((adrp(pc+4*len(words), SLOT, 16), 0xf9400210 | (SLOT & 4095)//8 << 10))
        unbound = len(words)
        words.append(0xb4000010)  # cbz x16,resume
        if phase in (71, 72):
            # CN already chose a default name. Return the possibly replaced
            # pointer in the same register before the native callback setup.
            name = 20 if phase == 71 else 1
            words.extend((0xa9bf03f3 | name << 10,  # stp x19,name,[sp,#-16]!
                          0x910003e0, *call,        # mov x0,sp
                          0xf94007e0 | name, 0x910043ff))  # ldr name,[sp,8] / pop
        elif phase == 73:
            # onSubAttackInWait is a leaf. x0 and LR feed its tail call.
            words.extend((0xa9bf7be0, *call, 0xa8c17be0))
        elif phase == 74:
            words.extend((0xaa1303e0, *call))  # mov x0,x19
        else:
            # The native camp position lives at original sp+24. Supply only
            # the grid pair to the existing projection and side offsets.
            words.extend((0xa9bf7ff5, 0x910003e0, *call,  # push ticket / mov x0,sp
                          0x36000080,            # tbz w0,0,decline
                          0x294103f6,            # ldp w22,w0,[sp,8]
                          0x910043ff, _branch(pc+40, GRID[phase-75]),
                          0x910043ff))           # decline: pop, native grid
        words[unbound] |= (len(words)-unbound) << 5
        if phase not in (73, 74):
            words.append(displaced)
        words.append(_branch(pc+4*len(words), site+4))
        if pc+4*len(words) > min(pc+STRIDE, END):
            raise ValueError('CN92 diagonal movement adapter overflow')
        pack_into(f'<{len(words)}I', image, pc, *words)
        pack_into('<I', image, site, _branch(site, pc))
