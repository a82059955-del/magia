# SPDX-License-Identifier: GPL-3.0-only
"""Keep CN92's same-actor Charge Combo compatible with both SP rig layouts."""
from struct import pack_into

from cn_battle_v63 import SLOT
from cn_battle_v65 import adrp
from cn_draws60 import _branch
from cn_layout66 import check_area

START, RIG, DISPLAY, NUMBER, END = 0x2800, 0x2820, 0x2840, 0x2850, 0x2878
REGIONS = (
    (0x1782e8, 0x1783b0, 'e83f8561c9bdc3565a1dfb90433783c92df53d18ca7f975439eb6067822fef89'),
    (0x178a90, 0x178cf4, 'a541a0ec539c4f0e226213a964c29c786622cee6108d73ad4dc668efdc1c5ca6'),
    (0x178fc4, 0x179000, 'df2c37e2e0c2a2aabc5f91fdace581bf75b8c1262ce7d905dd7ecfa7f997c4f5'),
    (0x1533b8, 0x1533c4, 'd5b6ada78e9a3799d4ccfde970824e912431ebcdb5d4cb8f3579fcfdfaf0afc2'),
    (0x9ac4b8, 0x9ac4c0, '1abcacd7f19f5883e5e6306404f0acb0a34790f3dd755cc2016507dd174d3865'),
    (0xe0238f, 0xe0239f, '16f6957779a98b59c712f478125cacdf3439ab16ce4e4b981b735867a7c57305'),
)


def apply_charge_combo(image):
    check_area(image, START, END, REGIONS, 'SP Charge combo')
    # Two observations per same-actor triple, never per frame. x23 holds
    # the scene on entry and the optional number bone after getBone.
    def observe(pc, point):
        return (adrp(pc, SLOT, 16), 0xf9400210 | (SLOT & 4095)//8 << 10,
                0xb4000090, 0xaa1703e0, 0x52800001 | point << 5, 0xd63f0200)

    pack_into('<8I', image, START, *observe(START, 92),
              adrp(START+24, 0xe02000, 3), _branch(START+28, 0x1782ec))
    pack_into('<I', image, 0x1782e8, _branch(0x1782e8, START))

    # setAnimation can return an effect whose Armature::create failed.
    # Mark just that empty effect done for normal manager cleanup and
    # rejoin the existing no-effect path (including all three cut-ins).
    pack_into('<6I', image, RIG,
              0xb4000075, 0xf94002a8, _branch(RIG+8, 0x178350),  # cbz x21 / ldr x8,[x21]
              0xaa1803e0, _branch(RIG+16, 0x1533b8, True), _branch(RIG+20, 0x178fc4))
    pack_into('<I', image, 0x17834c, _branch(0x17834c, RIG))

    # The SP disc layers check their bones, but sp_chara_%02d and the
    # count label did not. Tail call Bone::addDisplay only for a valid pair.
    pack_into('<4I', image, DISPLAY,
              0xb4000060, 0xb4000041, _branch(DISPLAY+8, 0x9ac4b8), 0xd65f03c0)
    for pc in (0x178aac, 0x178c88):
        pack_into('<I', image, pc, _branch(pc, DISPLAY, True))

    # Legacy sp_charge_combo has the bonus in its atlas without an
    # sp_charge_combo_nm00 attachment. After the lookup string is destroyed,
    # skip only the optional label in that case. Restore effect AND scene
    # before setVisible. Leave the native setChargeCount listener installed.
    pack_into('<10I', image, NUMBER, *observe(NUMBER, 93),
              0xb4000077, adrp(NUMBER+28, 0xf4b000, 24), _branch(NUMBER+32, 0x178b4c),
              _branch(NUMBER+36, 0x178cdc))
    pack_into('<I', image, 0x178b48, _branch(0x178b48, NUMBER))
