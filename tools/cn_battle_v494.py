"""CN 2.2.1 build 92, arm64. Stage a separate game binary for the IPA."""
import hashlib
from pathlib import Path
import struct
import sys

# Fingerprint the entire icon implementation and face setup, not just the
# changed instructions. Different layouts need their own compatibility review.
REGIONS = (
    (0x414c8, 0x4318c, "6ce0f6ffd5a5ebae4cd3c0d153c1d2a09b44f1a2301b17ff775b6a850ba69423"),
    (0x55fe0, 0x56540, "e83031c1b0a071820fc2ad82a6f5f3e53bee7cfb4b18525494982db277dafd38"),
)

# QbUiFace::setup. After the portrait and friend badge are constructed,
# sp+80..103 are dead until return. Build the three Vec2s here, in reverse
# consumption order. The global two-entry table is followed by FACE_MOVE_BIAS
# and must never be indexed at 2. Keep the CN origin, scale and hit testing.
FACE = (
    0xd0008d08,  # adrp x8, UI_FACE_SKILL_POS@page
    0xfd464509,  # ldr d9,[x8,#3208]
    0xf9411a9b,  # ldr x27,[x20,#560]  begin
    0xf9411e9c,  # ldr x28,[x20,#568]  end
    0xb00064c8,  # adrp x8, CN face constants@page
    0xbd447508,  # ldr s8,[x8,#1140]   0.9
    0x3dc2c500,  # ldr q0,[x8,#2832]   (83,-48), (0,-48)
    0xd2e83809,  # movz x9,#0x41c0,lsl #48
    0xf2a84489,  # movk x9,#0x4224,lsl #16  (41,24)
    0xf9002be9,  # str x9,[sp,#80]
    0x3c8583e0,  # stur q0,[sp,#88]
    0x910143f9,  # add x25,sp,#80
    0x910b227a,  # add x26,x19,#712
    0x52800076,  # mov w22,#3
    0x1400000e,  # b 0x56160: existing begin/end check before dereference
)

# QbUiSkillIcon::checkRemainTurn. The ctor clears gray, setGray and
# onEnabledIcon maintain it. Skip only the redundant program creation and
# assignment, not the number update, hint visibility, fade or ready path.
GRAY = (
    0x394c6268,  # ldrb w8,[x19,#792]
    0x350001c8,  # cbnz w8,0x41920
    0x52800028,  # mov w8,#1
    0x390c6268,  # strb w8,[x19,#792]
    0x90008928,  # adrp x8, vertex source@page
    0xf9471500,  # ldr x0,[x8,#3624]
    0x90008928,  # adrp x8, fragment source@page
    0xf9471901,  # ldr x1,[x8,#3632]
)

def stage(game):
    if game[:8] != bytes.fromhex('cffaedfe0c000001'):
        raise ValueError('Expected a thin CN arm64 executable')
    for start, end, expected in REGIONS:
        if hashlib.sha256(game[start:end]).hexdigest() != expected:
            raise ValueError(f'CN skill UI differs at {start:#x}, refusing incompatible layout')
    if (game[0xcef474:0xcef478] != struct.pack('<f', .9) or
            game[0xcefb10:0xcefb20] != struct.pack('<4f',83,-48,0,-48)):
        raise ValueError('Unexpected CN face constants')
    out=bytearray(game)
    struct.pack_into('<15I',out,0x560f0,*FACE)
    struct.pack_into('<8I',out,0x418e4,*GRAY)
    return out

if __name__=='__main__':
    data=stage(Path(sys.argv[1]).read_bytes())
    with Path(sys.argv[2]).open('xb') as target:
        target.write(data)
    print('V49.4 CN skill UI: three slots, reuse unchanged cooldown state')
