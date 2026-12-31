"""Build 92: original two-slot UI and single ownership on SPFX load failure."""
from pathlib import Path
import hashlib
import struct
import sys

from cn_battle_v495 import stage as stage495


def stage(game):
    if (hashlib.sha256(game[0x1ec110:0x1ec484]).hexdigest() !=
            '5741cd7d7acd4936135ca51f722a21b7c17744295b2b48e1e31ef5740566ad9e'
            or game[0xf8fd18:0xf8fd20] != struct.pack('<Q', 0x1001ec450)
            or game[0xf8f828:0xf8f830] != struct.pack('<Q', 0x1001ec43c)):
        raise ValueError('Unexpected CN SPFXNode factory, init or deleting destructor')
    out = stage495(game)
    # stage495 checks both original UI regions. Keep its independent
    # cooldown update, restore the entire QbUiFace::setup from the input.
    out[0x55fe0:0x56540] = game[0x55fe0:0x56540]

    # SPFXNode::init calls Ref::autorelease at 1ec470 on success.
    # On load failure return nullptr and leave deletion to the pool.
    # Init failure has no pool entry: use the verified deleting destructor
    # with the original x0=x19 at 1ec1a0. Successful loads still jump to
    # 1ec1ac and return the original node.
    struct.pack_into('<I', out, 0x1ec184, 0x340000e0)  # cbz w0, 1ec1a0
    struct.pack_into('<I', out, 0x1ec198, 0x14000004)  # b 1ec1a8
    struct.pack_into('<I', out, 0x1ec1a4, 0x940000a6)  # bl 1ec43c
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V49.6 CN native two-slot layout and SPFX factory ownership')
