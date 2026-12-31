# SPDX-License-Identifier: GPL-3.0-only
"""Stage only the gameplay draws of CN 2.2.1 (92), after cn_battle_v532."""

from hashlib import sha256
import struct


# Each group is ordered as in MagiaDraws60.hpp. Do not change the game's
# general random utilities, their imports, or their other callers.
INTEGER = (
    0xA83AC, 0xA98C4,                                  # protection, provoke
    0xD3358, 0xD33A0, 0xD374C, 0xD3990, 0xD3EAC, 0xD4154,  # pools and redraw
    0x145AF8,                                           # remove bad condition
    0x1DB23C, 0x1DB858, 0x1DBDC8, 0x1DCE00, 0x1DD0FC,  # targeting and heal
    0x1DDBF8, 0x1DE414, 0x1DEB5C, 0x21B738,            # revive, buff, heal
    0x2B352C, 0x2B3874,                                 # enemy orders
    0x2DC3C4, 0x2DC3FC,                                 # cast, condition
)
FLOAT = (0x2BEB30, 0x2BF6D4)  # power and conditional minimum damage
CONTEXT = (0xA9D70, 0xA9DBC, 0xA9FB4, 0x189724)  # shared target/count helpers
GROUPS = (INTEGER, FLOAT, CONTEXT)
BASE = 0x100000000
CODE = 0x4000
SLOTS = 0x11F83A0
ORIGINAL = (0xC00B8, 0xC0104, 0xC00B8)


def _layout(out):
    if len(out) < 0xF48000 or struct.unpack_from('<II', out) != (0xFEEDFACF, 0x0100000C):
        raise ValueError('Expected CN92 arm64 executable')
    count, size = struct.unpack_from('<II', out, 16)
    cursor = 32
    if size + cursor > CODE or out[0xC50:0xC60] != bytes.fromhex('57bf2f109d723bf184c0ff8775df451d'):
        raise ValueError('Unexpected CN92 header')
    layout = set()
    for _ in range(count):
        kind, length = struct.unpack_from('<II', out, cursor)
        if length < 8 or cursor + length > size + 32:
            raise ValueError('Unexpected CN92 load command')
        if kind == 25:
            seg, vm, mem, file, used, _, flags, n = struct.unpack_from('<16s4Q3I', out, cursor + 8)
            seg = seg.rstrip(b'\0')
            if length != 72 + n * 80:
                raise ValueError('Unexpected CN92 sections')
            if seg == b'__TEXT' and vm == BASE and file == 0 and used >= 0x2DC414 and flags == 5:
                layout.add('text')
            if seg == b'__DATA' and vm + used <= BASE + SLOTS and BASE + SLOTS + 24 <= vm + mem and flags == 3:
                layout.add('zero')
            for p in range(cursor + 72, cursor + length, 80):
                start, span = struct.unpack_from('<QQ', out, p + 32)
                for offset, width in ((CODE, 96), (SLOTS, 24)):
                    if start < BASE + offset + width and start + span > BASE + offset:
                        raise ValueError('CN92 scene replay storage is occupied')
        cursor += length
    if cursor != size + 32 or layout != {'text', 'zero'} or any(out[CODE:CODE+96]):
        raise ValueError('Unexpected CN92 scene replay layout')


def _branch(pc, target, link=False):
    return (0x94000000 if link else 0x14000000) | (((target - pc) // 4) & 0x3FFFFFF)


def apply(out):
    """Validate the complete change set before touching the unsigned staging buffer."""
    _layout(out)
    # Check the surrounding arithmetic and both game functions, including
    # the V53.2 damage floor. The two shared helpers have standard x29 frames.
    sites = sorted(INTEGER + FLOAT + CONTEXT)
    span = b''.join(out[k-16:k+20] for k in sites) + out[0xC00B8:0xC0138]
    if sha256(span).hexdigest() != 'b548088688bcc3495623f22dd5f742ad969e800729f2522f5a01f74324de27e3':
        raise ValueError('Unexpected CN92 gameplay draws')
    for pc, expected in (
        (0xA9BF0, 0xA9097BFD), (0xA9BF4, 0x910243FD),
        (0x1896C8, 0xA9017BFD), (0x1896CC, 0x910043FD),
        (0xF8230, 0x97FEC66A), (0x23C528, 0x97F9B5AC), (0x23C564, 0x97F9B59D),
        (0x1DE2FC, 0x97FEACF2), (0x11C994, 0x9401B34C),
    ):
        if struct.unpack_from('<I', out, pc)[0] != expected:
            raise ValueError(f'Unexpected CN92 gameplay context at {pc:#x}')
    for group, original in zip(GROUPS, ORIGINAL):
        for pc in group:
            if struct.unpack_from('<I', out, pc)[0] != _branch(pc, original, True):
                raise ValueError(f'Unexpected CN92 draw call at {pc:#x}')

    for index, (group, original) in enumerate(zip(GROUPS, ORIGINAL)):
        start = CODE + 32 * index
        # The original BL supplies the gameplay site's return PC. Keep LR,
        # x0/s0 and the stack intact. A zero slot always takes the original
        # function, including before initialization and after every session.
        instructions = [
            0x90008FB0,                                  # adrp x16, __DATA page
            0x91000210 | (((SLOTS + 8*index) & 4095) << 10),  # add x16, x16, slot
            0xC8DFFE10,                                  # ldar x16, [x16]
            0xB4000090 if index == 2 else 0xB4000070,     # cbz x16, original
            0xAA1E03E0 if index == 1 else 0xAA1E03E1,     # mov x0 (float) / x1 (int), lr
        ]
        if index == 2:
            instructions.append(0xF94007A2)              # ldr x2, [x29, #8]
        instructions.append(0xD61F0200)                  # br x16
        instructions.append(_branch(start + 4*len(instructions), original))
        struct.pack_into('<8I', out, start, *(instructions + [0xD503201F])[:8])
        for pc in group:
            struct.pack_into('<I', out, pc, _branch(pc, start, True))
