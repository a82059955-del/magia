# SPDX-License-Identifier: GPL-3.0-only
"""Run on a prepared CN92 executable. Interpret only the V65 adapter words."""
from pathlib import Path
import sys

from cn_battle_v65 import stage, previous, check_layout
from test_cn_audio_layout64 import word, destination

SITES = {0x40e90: 0x3800, 0x132af8: 0x3820, 0x40f48: 0x3890, 0x94c194: 0x3900,
         0x9a7f70: 0x3920, 0x94c1c4: 0x3980, 0x112b88: 0x37c0}
SLOT, LISTENER, SE = 0x1203050, 0x51000000, 0x15c86c
SP, FP, RESULT, ARM, ANIM = 0x70000000, 0x70000040, 0x71000000, 0x72000000, 0x73000000


class Run:
    def __init__(self, image, bound=True, zoom=False):
        self.image, self.zoom = image, zoom
        self.x = list(range(31))
        self.x[29] = FP
        self.sp = SP
        self.mem = {SLOT: LISTENER if bound else 0, FP+8: 0, ARM+816: ANIM}
        self.calls, self.cues = [], []

    def run(self, pc):
        x, mem = self.x, self.mem
        eq = None
        for _ in range(48):
            if pc == SE:
                self.cues.append(x[0])
                pc = x[30]
            if pc not in SITES and not 0x37c0 <= pc < 0x3a00:
                assert self.sp == SP
                return pc
            w = word(self.image, pc)
            pc += 4
            rd, rn, rm = w & 31, w >> 5 & 31, w >> 16 & 31
            imm, delta = w >> 10 & 4095, ((w >> 5 & 0x7ffff)-1)*4
            if w & 0x7c000000 == 0x14000000:
                if w >> 31:
                    x[30] = pc
                pc = destination(pc-4, w)
            elif w & 0x9f000000 == 0x90000000:
                pages = (w >> 29 & 3) | ((w >> 5 & 0x7ffff) << 2)
                x[rd] = ((pc-4) & ~4095) + (pages << 12)
            elif w & 0xffc00000 == 0xf9400000:
                x[rd] = mem[x[rn]+8*imm]
            elif w & 0xffc00000 == 0xf9000000:
                mem[(self.sp if rn == 31 else x[rn])+8*imm] = x[rd]
            elif w & 0xffc0001f == 0x3900001f:
                mem[x[rn]+imm] = 0
            elif w & 0x7fe0ffe0 == 0x2a0003e0:
                x[rd] = 0 if rm == 31 else x[rm]
            elif w & 0xffe00000 == 0x52800000:
                x[rd] = w >> 5 & 65535
            elif w & 0x7fc00000 == 0x11000000:
                x[rd] = x[rn]+imm
            elif w & 0xffc0001f == 0x7100001f:
                eq = (x[rn] & 0xffffffff) == imm
            elif w & 0xffe0fc1f == 0xeb00001f:
                eq = x[rn] == x[rm]
            elif w & 0xffe0fc00 == 0x1a800000:
                assert eq is not None
                x[rd] = x[rn] if eq else x[rm]
            elif w & 0xff00001f == 0x54000001:
                assert eq is not None
                if not eq:
                    pc += delta
            elif w & 0xff000000 == 0xb4000000:
                if not x[rd]:
                    pc += delta
            elif w & 0xfff80000 == 0x36000000:
                if not x[rd] & 1:
                    pc += delta
            elif w == 0xa9bf7be0:
                self.sp -= 16
                mem[self.sp], mem[self.sp+8] = x[0], x[30]
            elif w == 0xa8c17be0:
                x[0], x[30] = mem[self.sp], mem[self.sp+8]
                self.sp += 16
            elif w == 0xd65f03c0:
                pc = x[30]
            elif w == 0xd63f0200:
                assert x[16] == LISTENER and mem[SLOT] and self.sp % 16 == 0
                kind = x[1]
                self.calls.append((kind, x[0]))
                x[:18] = [-1]*18
                x[0], x[30] = int(kind in (5, 7) or (kind == 4 and self.zoom)), pc
            elif w == 0xd63f0100:
                assert x[0] == ANIM and x[8] == 0x9a7f24
                mem[FP+8], mem[SP+32] = pc, x[22]  # animation prologue
                x[19] = x[0]
                pc = 0x9a7f70  # ProcessBase and tweens have run once
            elif w == word(self.image, 0x9a7f24) and pc == 0x39b4:
                assert self.image[pc-4:pc+28] == self.image[0x9a7f24:0x9a7f44]
                assert x[0] == ANIM and x[30] == 0x3994
                x[19] = x[0]
                pc += 28
            else:
                raise AssertionError(f'unexpected word {w:#x} at {pc-4:#x}')
        raise AssertionError('missing native continuation')


def audio(image):
    for bound in (False, True):
        r = Run(image, bound)
        for size in (0, 1, 5, 5):
            before = len(r.cues)
            r.x[0] = 123
            assert r.run(0x40e90) == 0x40e94 and r.x[19] == 123 and not r.x[22]
            for i in range(size):
                r.mem[FP+8] = 0x40f2c
                r.x[20], r.x[21] = RESULT+i, 0
                r.x[0] = 77
                assert r.run(0x132af8) == 0x132afc
                r.x[20], r.x[21] = 0, RESULT+i
                r.x[0] = 77
                assert r.run(0x40f48) == 0x40f4c
                if bound:
                    assert r.calls[-2:] == [(5, RESULT+i), (7 if i else 6, RESULT+i)]
            assert r.cues[before:] == [77]*(int(bool(size)) if bound else 2*size)
        if not bound:
            assert not r.calls
        for origin in (0x132920, 0x132cfc):
            r.mem[FP+8] = origin
            r.x[0], r.x[20] = 77, RESULT
            n = len(r.cues)
            assert r.run(0x132af8) == 0x132afc and r.cues[n:] == [77]
            if bound:
                assert r.calls[-1] == (8, RESULT)
        for site in (0x132af8, 0x40f48):
            r.mem[FP+8] = 0x40f2c
            r.x[0] = 91
            n, m = len(r.cues), len(r.calls)
            assert r.run(site) == site+4 and r.cues[n:] == [91] and len(r.calls) == m


def camera(image):
    for bound in (False, True):
        for zoom in (False, True):
            for count in (0, 2):
                r = Run(image, bound, zoom)
                r.mem[ANIM+224] = count
                r.x[0], r.x[8], r.x[19] = ANIM, 0x9a7f24, ARM
                deferred = bool(bound and zoom and count)
                assert r.run(0x94c194) == (0x9a80e8 if deferred else 0x9a7f74)
                assert r.calls == ([(4, ANIM)] if count and bound else [])
                if not deferred:
                    assert r.x[8] == count
                # Native epilogue restores the private marker before bones run.
                r.x[22], r.x[19] = r.mem[SP+32], ARM
                assert r.x[22] == (ANIM if deferred else 0)
                assert r.run(0x94c1c4) == (0x9a7f74 if deferred else 0x94c1c8)
                if deferred:
                    assert r.x[8] == count and r.x[19] == ANIM
                    r.x[19] = ARM
                    assert r.run(r.x[30]) == 0x94c1c8
                assert r.mem[ARM+724] == 0
    # Independent animation updates never wait for a parent, and replacing
    # the animator in the bone loop never dereferences the previous one.
    r = Run(image, zoom=True)
    r.x[19], r.mem[ANIM+224] = ANIM, 1
    assert r.run(0x9a7f70) == 0x9a7f74 and not r.calls
    r.x[22], r.x[19], r.mem[ARM+816] = ANIM, ARM, 0
    assert r.run(0x94c1c4) == 0x94c1c8
    for origin in (0, 0x10d180):
        r.x[0], r.x[20], r.mem[ARM+8], r.mem[FP+8] = ANIM, ARM, 51, origin
        assert r.run(0x112b88) == 0x112b8c and r.x[0] == 51
        assert r.calls == ([(9, ANIM)] if origin else [])


def main(path):
    raw = Path(path).read_bytes()
    before, after = previous(raw), stage(raw)
    audio(after)
    camera(after)
    for site, target in SITES.items():
        assert destination(site, word(after, site)) == target
        after[site:site+4] = before[site:site+4]
    after[0x37c0:0x3a00] = before[0x37c0:0x3a00]
    assert before == after  # no CRI settings, damage, replay or resource changes
    for offset in (*SITES, 0x37c0, 0x39ff, 0x1bbe44, 0x9a9154, 0x9a80f0):
        before[offset] ^= 1
        try:
            check_layout(before)
        except ValueError:
            pass
        else:
            raise AssertionError(f'unexpected layout accepted at {offset:#x}')
        before[offset] ^= 1
    print('V65 CN92: grouped SE, unbound passthrough, frame order, anchors and byte coverage passed')


if __name__ == '__main__':
    main(sys.argv[1])
