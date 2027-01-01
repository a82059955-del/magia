# SPDX-License-Identifier: GPL-3.0-only
"""Bridge Android SPFX timeline counts to the CN92 ValueParameter evaluator."""
from struct import pack_into

from cn_draws60 import _branch
from cn_layout66 import check_area

START, END = 0x2000, 0x2260
REGIONS = (
    # DataAllocator::Alloc, Emitter dry run and load, ValueParameter incl. nested
    # curve/easing/loop readers, UpdateGenerateTimeline and distance injection.
    (0x44facc, 0x44fb24, 'b79bb532804816c3ad242c58db2ca12d8beeaf816a5872731d379a837d117b6e'),
    (0x495a30, 0x4972e4, '922243c05c6bc7402e2b4ad055ce7396d2598ef4a26ab6b54a4511677910a848'),
    (0x475468, 0x4764b4, '5e3557e51fb339b04333f602eb1d5abed2043ebd580afa1ba0097e3376f10de4'),
    (0x47bfcc, 0x47dd94, '0c5920d147fa9f6b5e83abd868db46910b7c3ce1b45f7e00b69192ca64bc77fc'),
    (0x46cf8c, 0x46d0e4, '34d9cea672c5ef6e6766e2ffab5f61617d7b6fd06b774852588bd2c356dacee1'),
    (0x466de4, 0x466ef4, '6764f91be7a04c7ab5baedc7c09881203eae5f5f417ec8f8e8fcee9cd943130e'),
    # The exact tail dispatch for GetValue_Constant and the 23 easing curves.
    (0x47701c, 0x477038, 'e8ed9d1a14079cfc0506ef7e685e035a20dfef774665dcc0178743ae7ab03036'),
    (0xfb9240, 0xfb9280, '95f45fec6c95843eee87db4e6eb6066861eecfdd55e5d6439d4b69e8b038f5f3'),
    (0xfb9200, 0xfb9238, 'af845601432490e25db5e9a1240c17c1b6cc30f84d43a9dad5c85c2ac45f0877'),
    (0xfb9078, 0xfb9090, '16604f29a150cde2ef2576a48316e8f40da3fd895b21b532bfba60fe4110678f'),
    (0x1174938, 0x11749f8, '1cae9674a1bb766cba8bd189551b8ce37ad78bd933f9cebc79f29aaa30d3f802'),
    (0x61df8c, 0x61df94, 'ac74fb0a2296a0e3883cc77b7f6e61fe49963f793739c632b7a34dc87bc812c1'),
)
ALLOC, CTOR, SIZE, LOAD, GET = 0x44facc, 0x475468, 0x4755dc, 0x475c54, 0x47dd10


def apply(image):
    check_area(image, START, END, REGIONS, 'SPFX timeline')

    def put(pc, *words):
        pack_into(f'<{len(words)}I', image, pc, *words)

    def tag(raw, reg):
        lo = int.from_bytes(raw[:2], 'little')
        hi = int.from_bytes(raw[2:], 'little')
        return 0x52800000 | lo << 5 | reg, 0x72a00000 | hi << 5 | reg

    def cond(pc, dest, cc):
        return 0x54000000 | ((dest-pc)//4 << 5) | cc

    # MagiaParticle621.h puts a single validated MC67 first in GeTI. During
    # sizing x25 is the chunk header. Both passes reserve the 32-byte object
    # *and* its native subobjects in the effect's own arena, so disposal and
    # sharing across instances keep CN's original lifetime.
    put(0x496578, _branch(0x496578, 0x2000))
    put(0x2000,
        0xb9400328, *tag(b'ITeG', 9), 0x6b09011f, cond(0x2010, 0x2060, 1),
        0xb9400728, 0x7100711f, cond(0x201c, 0x2060, 3),  # GeTI length >= 28
        0xb9400b29, *tag(b'MC67', 10), 0x6b0a013f, cond(0x2030, 0x2060, 1),
        0xb9400f29, 0x51002108, 0x6b09011f, cond(0x2040, 0x2060, 3),
        0x7100513f, cond(0x2048, 0x2060, 3),  # 20 <= MC67 length <= parent - 8
        0x52800400, _branch(0x2050, ALLOC, True),
        0x91004320, 0xb9400f21, _branch(0x205c, SIZE, True),
        0xb9400728, _branch(0x2064, 0x49657c))

    # At the inlined item reader x10 points to the GeTI payload, w9 is its
    # size, x11 is the original 28-byte timeline record. Never extend its
    # stride. Its short count and padding form a tagged positive relative
    # offset for a dynamic parameter only. Both allocations share one arena.
    put(0x49704c, _branch(0x49704c, 0x2080))
    put(0x2080,
        0x79000d7f, 0x7100713f, cond(0x2088, 0x2110, 3),  # clear high half
        0xb940014c, *tag(b'MC67', 13), 0x6b0d019f, cond(0x209c, 0x2110, 1),
        0xb940054c, 0x5100212d, 0x6b0c01bf, cond(0x20ac, 0x2110, 3),
        0x7100519f, cond(0x20b4, 0x2110, 3),
        0xa9bd7be5, 0xa90127e8, 0xa9022fea,  # preserve x5/lr, x8..x11
        0x52800400, _branch(0x20c8, ALLOC, True),
        0xb40001a0,  # cbz x0, 2100
        0xa9007c1f, 0xa9017c1f, _branch(0x20d8, CTOR, True),
        0xa9422fea, 0xcb0b000c, 0x3201018c, 0xb900056c,  # +4 = (self - item) | bit31
        0x91002141, 0xb9400542, 0xf85a83a3,  # emitter listener [fp, #-88]
        _branch(0x20f8, LOAD, True), 0xd503201f,
        0xa9422fea, 0xa94127e8, 0xa8c37be5, 0x2a1f03e2,
        0x9100056c, _branch(0x2114, 0x497050))
    # A GnCn always wins, including its signed-short semantics. Clear the
    # tag on a legacy write even if another field preceded it.
    put(0x49718c, 0x78624944, 0xb90001c4)

    # Android 1.8.5 1107864..110790c: sample *each* due injection. Both
    # clocks of the local TimeParameter receive (overshoot - begin). CN92's
    # TimeParameter is 12 bytes, not Android's 20. The original overshoot,
    # target, velocity, emitter and clock still go to CN's injection method.
    put(0x46d044, _branch(0x46d044, 0x2140))
    put(0x2140,
        0xb9400502, 0x36f802e2,  # tbz w2,31,21a0
        0xd100c3ff, 0xa90127e8, 0xbd0023e0, 0xf90017fe,
        0xfd400281, 0xb9400a89, 0xb9000be9,  # copy third clock
        0xbd400d02, 0x1e223802, 0x0e040442, 0x0e21d441, 0xfd0003e1,
        0x12007842, 0x8b020100, 0x910003e1, _branch(0x2184, GET, True),
        _branch(0x2188, 0x2200),
        0xf94017fe, 0xbd4023e0, 0xa94127e8, 0x9100c3ff,
        _branch(0x219c, 0x46d048),
        0x13003c42, _branch(0x21a4, 0x46d048))

    # Android eea054 emits exactly one particle per distance interval.
    # Unmarked GnCn continues to use the CN count for both paths.
    put(0x466eac, _branch(0x466eac, 0x21c0))
    put(0x21c0,
        0xb9400522, 0x36f80062, 0x52800022, _branch(0x21cc, 0x466eb0),
        0x13003c42, _branch(0x21d4, 0x466eb0))

    # CoRT=1: CN92 47bfe8..47c034 returns directly through GetValue's
    # tail calls with the generated xorshift word still in w8. Reuse it
    # once with Android's low-20-bit scaling. Never draw a second random
    # number, mutate the global generator, or change unrelated particles.
    put(0x2200,
        0xf9400be9, 0xb940052a, 0x1200794a, 0x8b0a0129,  # item -> parameter
        0x3940212a, 0x350001ea,  # non-constant -> 2250
        0xf9400929, 0x3940512a, 0x3400018a,  # no displacement -> 2250
        0x2d410520, 0xbd401122,  # CoVl, CoRS, CoRG
        0x52800109, 0x72a6b009, 0x12004d08, 0x1e213842, 0x1e270124,
        0x1e230103, 0x1e240842, 0x1e202820, 0x1f030040,
        0x1e240002, _branch(0x2254, 0x218c))  # fcvtas w2,s0 as in Android f02454
