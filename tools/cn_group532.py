"""Keep the native group rate table when Force Superior is active."""
import struct


def apply(out):
    # Android QbModel::getAlignmentRateByMasterTable tests the same
    # favorable condition as the ordinary table (a779d0 -> a779f4).
    # The V53 shared setup left the group predicate in NZCV. Neither SUB
    # nor CBNZ changes it. A normal target passes unchanged to its table.
    expected = (0x540000e1, 0x71414c5f, 0x540000c1, 0x52800021, 0x52800062,
                0x14000003, 0xd503201f, 0x17fb9897, 0x17fb9859)
    if struct.unpack_from('<9I', out, 0x23b914) != expected:
        raise ValueError('Unexpected CN92 group alignment lookup')
    struct.pack_into('<7I', out, 0x23b914,
                     0x52800a69,  # mov w9, 0x53
                     0x4b093049,  # sub w9, w2, w9, lsl 12
                     0x35000069,  # cbnz w9, 23b928
                     0x52800021,  # mov w1, 1
                     0x52800062,  # mov w2, 3
                     0x54000041,  # b.ne 23b930 (group)
                     0x14000002)  # b 23b934 (ordinary)
