"""CN 2.2.1 build 92 only. Apply to the same input as V49.4."""
import hashlib
from pathlib import Path
import struct
import sys

from cn_battle_v494 import stage as stage_ui

REGIONS = (
    (0x94af08, 0x94b90c, 'be033ee800c880059c2288349a07e91b1801c05e4533bc9972ff4487b3cc9820'),
    (0x9a3ba4, 0x9a3bf4, 'c7dd607a4b0419fc0ab0d672c9a2bffa09e5088dd037c341d14572e9784dd431'),
    (0x9adda4, 0x9afc94, '5172ba946db6cf14e8e2efc172265ba2e52e13c1472cecf41a7d016fee00d6bf'),
    (0x9b4818, 0x9b58e4, '6939b5af1b990e894d576a1bf821f8d8c5e9618aa9e591473fe57ebe3e13a3b0'),
    (0x9d9254, 0x9d92ec, '0a06529048d737ec42ef76121ab9e7686fbb9e167885eccdf9c720f03fbda642'),
)

# allocMemory, initIndices, both GL setup paths and private UVs.
# Shared atlas UVs and copies must still cover exactly totalParticles.
PRIVATE = (0x9b4a1c, 0x9b4abc, 0x9b4b80, 0x9b4c14, 0x9b4c94, 0x9b4cc8, 0x9b4dc4)


def stage(game):
    for start, end, digest in REGIONS:
        if hashlib.sha256(game[start:end]).hexdigest() != digest:
            raise ValueError(f'Unexpected CN engine at {start:#x}')
    if game[0xe271ac:0xe271ad] != b'\0':
        raise ValueError('Unexpected root bone parent constant')
    out = stage_ui(game)

    def word(pc):
        return struct.unpack_from('<I', game, pc)[0]

    def put(pc, opcode):
        struct.pack_into('<I', out, pc, opcode)

    def branch(pc, target, opcode=0x14000000, bits=26, shift=0):
        delta = target - pc
        if delta % 4 or not -(2 << bits) <= delta < (2 << bits):
            raise ValueError(hex(pc))
        put(pc, opcode | (((delta // 4) & ((1 << bits) - 1)) << shift))

    def cbz(pc, target, reg=0):
        branch(pc, target, 0xb4000000 | reg, 19, 5)

    for pc in PRIVATE:
        # LDR W / LDRSW both use a four-byte scaled immediate.
        put(pc, word(pc) - ((1216 - 1064) // 4 << 10))

    # create() deletes on false at 9b4864. Do not release self inside
    # either initializer. Both failure returns already hold zero.
    branch(0x9afc14, 0x9afc80, 0x36000000, 14, 5)
    branch(0x9b48d0, 0x9b4900, 0x36000000, 14, 5)
    # Reuse the dead release block for three non-calling instructions.
    # DisplayFactory sends null through DecorativeDisplay::setDisplay,
    # which handles null and releases the previous display normally.
    branch(0x9d9284, 0x9b48f4)
    put(0x9b48f4, word(0x9d9284))
    cbz(0x9b48f8, 0x9d92cc)
    branch(0x9b48fc, 0x9d9288)

    # createBone has duplicate root / child construction. Root already
    # owns an empty parent string at sp+24. Share the child path, keeping
    # the native calls, exception landing pads and string cleanup intact.
    branch(0x94b7dc, 0x94b860)
    cbz(0x94b860, 0x94b8bc)  # missing metadata, x19 is still null
    put(0x94b864, word(0x94b7dc))
    branch(0x94b868, 0x94b7e0)
    cbz(0x94b800, 0x94b83c, 8)
    branch(0x94b810, 0x94b838)
    cbz(0x94b838, 0x94b8ac)  # recursive parent failed
    put(0x94b83c, word(0x94b810))
    branch(0x94b840, 0x94b814)
    branch(0x94b818, 0x94b844)
    put(0x94b844, word(0x94b818))
    cbz(0x94b848, 0x94b8ac)
    branch(0x94b84c, 0x94b81c)

    # Armature::init. Missing top-level data returns false to create().
    # A missing bone or empty movement list has no initial frame to apply.
    # The original x20 = &movements was only used by the empty-vector throw.
    cbz(0x94b400, 0x94b72c)
    branch(0x94b498, 0x94b86c)
    cbz(0x94b86c, 0x94b72c)
    put(0x94b870, word(0x94b498))
    branch(0x94b874, 0x94b49c)
    cbz(0x94b4bc, 0x94b72c)
    put(0x94b4c0, word(0x94b4bc))
    put(0x94b4c4, word(0x94b4c0))
    cbz(0x94b4c8, 0x94b570, 24)
    branch(0x94b4d8, 0x94b850)
    cbz(0x94b850, 0x94b568)
    put(0x94b854, word(0x94b4d8))
    branch(0x94b858, 0x94b4dc)
    branch(0x94b4e0, 0x94b568, 0x54000000, 19, 5)
    return out


if __name__ == '__main__':
    data = stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V49.5 CN skill UI, private particle capacity and armature ownership')
