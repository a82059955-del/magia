"""Run with the supplied CN build 92 executable as the only argument."""
from pathlib import Path
import struct
import sys
from cn_battle_v494 import stage

source = Path(sys.argv[1]).read_bytes()
game = stage(source)
assert len(game) == len(source)
assert game[:0x418e4] == source[:0x418e4]
assert game[0x41904:0x560f0] == source[0x41904:0x560f0]
assert game[0x5612c:] == source[0x5612c:]

def word(offset):
    return struct.unpack_from('<I', game, offset)[0]

def conditional(offset):
    return offset + ((word(offset) >> 5) & 0x7ffff) * 4

assert word(0x56124) == 0x52800076
assert word(0x56128) & 0xfc000000 == 0x14000000
assert 0x56128 + (word(0x56128) & 0x3ffffff) * 4 == 0x56160
assert conditional(0x56164) == 0x562a8  # empty list skips old two-slot reset
assert word(0x418e8) & 0xff00001f == 0x35000008
assert conditional(0x418e8) == 0x41920
assert word(0x418e4) >> 10 & 4095 == word(0x418f0) >> 10 & 4095 == 792
third = struct.pack('<II', *((word(i) >> 5 & 65535) << 16 for i in (0x56110,0x5610c)))
assert struct.unpack('<ff',third) == (41,24)
for offset in (0, 0x418e4, 0x56160, 0xcefb10):
    bad = bytearray(source)
    bad[offset] ^= 1
    try:
        stage(bad)
    except ValueError:
        continue
    raise AssertionError(hex(offset))
print('CN build 92 skill UI layout, branch targets and incompatible input checks passed')
