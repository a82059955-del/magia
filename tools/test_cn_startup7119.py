# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_startup7119.py <CN92 offline input> [CN92.ipa]"""
from itertools import product
from pathlib import Path
from struct import pack, unpack
import sys
from zipfile import ZipFile

from unicorn import Uc, UC_ARCH_ARM64, UC_MODE_ARM, UC_HOOK_CODE
from unicorn.arm64_const import (UC_ARM64_REG_LR, UC_ARM64_REG_PC, UC_ARM64_REG_SP,
                                 UC_ARM64_REG_X0, UC_ARM64_REG_X1, UC_ARM64_REG_S0)
from cn_startup7119 import WAIT, REGIONS, apply_startup
from cn_story719 import stage


def exercise(image, taps):
    """Execute CN's update, sequence, playAnimation and touch handlers.

    Stub the Cocos nodes, action scheduler and layer manager. A real sequence
    supplies the address that a timer expiry invokes, independent of touch.
    """
    cpu = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
    base = 0x100000000
    cpu.mem_map(base, 0x1300000)
    for lo, hi in ((0x1fdd10, 0x1fe6b4), (0xd09e3d, 0xd09e41)):
        cpu.mem_write(base+lo, bytes(image[lo:hi]))
    scene, table, listener, scratch, done = [base+i for i in
        (0x1200000, 0x1201000, 0x1202000, 0x1203000, 0x1204000)]
    run, hide, remove, push = (0x1204100, 0x1204110, 0x1204120, 0x1204130)
    write = lambda addr, n: cpu.mem_write(addr, pack('<Q', n))
    ptr = lambda addr: unpack('<Q', cpu.mem_read(addr, 8))[0]
    write(base+0xf4c880, table)
    write(scene, table)
    write(listener+8, scene)
    for field, target in ((0x3a8, run), (0x170, hide), (0x280, remove), (0x18, push)):
        write(table+field, base+target)
    nodes = [scene+0x400+16*i for i in range(4)]
    for i, node in enumerate(nodes):
        write(scene+0x2e8+8*i, node)
        write(node, table)
    # initAnimation sets the started flag and calls playAnimation in state 1.
    cpu.mem_write(scene+0x2e0, pack('<II', 1, 1))
    events, durations, callbacks = [], [], []

    def intercept(uc, address, size, user):
        pc = address-base
        obj, arg = uc.reg_read(UC_ARM64_REG_X0), uc.reg_read(UC_ARM64_REG_X1)
        if pc in (0x9575d4, 0x9566e0, 0x9576c4):
            durations.append(round(unpack('<f', pack('<I', uc.reg_read(UC_ARM64_REG_S0)))[0], 3))
        elif pc == 0x94d674:  # CallFuncN captures playAnimation and its owner
            closure = ptr(obj+24)
            assert ptr(closure+24) == scene
            callbacks.append(ptr(closure+8)-base)
            write(obj+24, 0)  # test scheduler takes ownership
        elif pc == 0xce515c:
            uc.reg_write(UC_ARM64_REG_X0, scratch)
        elif pc == run:
            events.append(('logo', nodes.index(obj)))
        elif pc == 0x1fe500:
            events.append('sdk')
        elif pc == 0xf9990:
            uc.reg_write(UC_ARM64_REG_X0, scene)
        elif pc == remove:
            events.append(('remove', nodes.index(arg)))
        elif pc == push:
            events.append(('layer', unpack('<I', uc.mem_read(arg+36, 4))[0]))
        uc.reg_write(UC_ARM64_REG_PC, uc.reg_read(UC_ARM64_REG_LR))

    for site in (0x9575d4, 0x9566e0, 0x9576c4, 0x94d674, 0x955960, 0xce515c, 0x9fa0cc,
                 0x1fe500, 0xf9990, run, hide, remove, push):
        cpu.hook_add(UC_HOOK_CODE, intercept, begin=base+site, end=base+site)

    def invoke(pc, obj=scene):
        cpu.reg_write(UC_ARM64_REG_X0, obj)
        cpu.reg_write(UC_ARM64_REG_SP, scene+0x8000)
        cpu.reg_write(UC_ARM64_REG_LR, done)
        cpu.emu_start(base+pc, done, count=500)
        assert cpu.reg_read(UC_ARM64_REG_PC) == done
        return cpu.reg_read(UC_ARM64_REG_X0)

    invoke(0x1fe214)
    for i, tap in enumerate(taps):
        assert not invoke(0x1fe1fc)  # isAnimationFinish
        invoke(0x1fddcc)
        assert events == [('logo', n+1) for n in range(i+1)] + (['sdk'] if i == 2 else [])
        if tap:
            assert invoke(0x1fe5e8, listener)
            invoke(0x1fe6ac, listener)
        else:
            invoke(callbacks[i])
    assert durations == [0.4, 0.8, 1.0]*3
    assert invoke(0x1fe1fc)
    invoke(0x1fddcc)
    invoke(0x1fe6ac, listener)  # late touch or completion must not repeat the transition
    invoke(0x1fddcc)
    assert events[4:] == [('remove', i) for i in range(4)] + [('layer', 4)]


def check(raw):
    # Exercise the supplied build before substituting known input variants.
    image = bytearray(raw)
    apply_startup(image)
    assert image[:WAIT] == raw[:WAIT] and image[WAIT+16:] == raw[WAIT+16:]
    for at in [WAIT]+[lo for lo, _, _ in REGIONS]:
        image[at] ^= 1
        try:
            apply_startup(image)
        except ValueError:
            image[at] ^= 1
        else:
            raise AssertionError(f'unrecognized startup accepted at {at:#x}')

    # Raw little-endian bytes from MagiaCN.patched9, V71.19 and phase4h.
    original = bytes.fromhex('68e642b9 1f150071 0419407a 81030054')
    restored = bytes.fromhex('08e442b9 1f010071 0419457a 81030054')
    skipped = bytes.fromhex('1f2003d5') * 4
    for source, expected in ((original, original), (restored, restored), (skipped, original)):
        image[WAIT:WAIT+16] = source
        built = stage(bytes(image))
        apply_startup(image)
        assert image[WAIT:WAIT+16] == expected
        assert image[:WAIT] == raw[:WAIT] and image[WAIT+16:] == raw[WAIT+16:]
        assert built[0x1fdd10:0x1fe6b4] == image[0x1fdd10:0x1fe6b4]
        apply_startup(built)
        assert built[WAIT:WAIT+16] == expected
        for taps in product((False, True), repeat=3):
            exercise(built, taps)


if __name__ == '__main__':
    check(Path(sys.argv[1]).read_bytes())
    if len(sys.argv) > 2:
        from cn_startup7119 import verify_startup
        with ZipFile(sys.argv[2]) as ipa:
            path, = [p for p in ipa.namelist() if p.endswith('/package/startup/logo01.png')]
            verify_startup(ipa, path.removesuffix('package/startup/logo01.png'))
            for i in range(1, 4):
                logo, = [p for p in ipa.namelist() if p.endswith(f'/package/startup/logo0{i}.png')]
                assert ipa.read(logo).startswith(b'\x89PNG\r\n\x1a\n')
    print('CN92 logo sequence: 3 input variants x 8 tap/auto combinations passed')
