# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_opening7117.py <CN92 executable>"""
from pathlib import Path
from struct import pack, unpack
import sys

from unicorn import Uc, UC_ARCH_ARM64, UC_MODE_ARM, UC_HOOK_CODE
from unicorn.arm64_const import (UC_ARM64_REG_LR, UC_ARM64_REG_PC, UC_ARM64_REG_SP,
                                 UC_ARM64_REG_X0, UC_ARM64_REG_X1)
from cn_opening7117 import UPDATE, SITE, REGIONS, apply_opening
from cn_story719 import stage


def exercise(image, phase, queue, ticks):
    base = 0x100000000
    cpu = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
    cpu.mem_map(base, 0x1300000)
    for start, end in ((UPDATE, 0x17faf4), (0xf82418, 0xf82450), (0x1812cc, 0x1812d4)):
        cpu.mem_write(base + start, bytes(image[start:end]))
    obj, service, pop, done = [base + x for x in (0x1200000, 0x1201000, 0x1202000, 0x1203000)]
    cpu.mem_write(obj + 0x318, pack('<I', phase))
    cpu.mem_write(obj + 0x2e0, pack('<I', queue))
    cpu.mem_write(service, pack('<Q', service))
    cpu.mem_write(service + 0x20, pack('<Q', pop))
    cpu.mem_write(base + 0xf4c880, pack('<Q', service))
    cpu.mem_write(base + 0x1163cd8, b'\1')
    events = []

    def external(uc, pc, size, user):
        arg = uc.reg_read(UC_ARM64_REG_X1)
        if pc == base + 0x17faf4:
            assert uc.reg_read(UC_ARM64_REG_X0) == obj
            events.append(bytes(uc.mem_read(arg, 24)).split(b'\0')[0].decode())
        elif pc == base + 0xf9990:
            uc.reg_write(UC_ARM64_REG_X0, service)
        elif pc == pop:
            events.append(('pop', arg))
        elif pc == base + 0x17fcc8:
            events.append('download')
        elif pc == base + 0x96263c:
            events.append('unschedule')
        uc.reg_write(UC_ARM64_REG_PC, uc.reg_read(UC_ARM64_REG_LR))

    for target in (0x17faf4, 0xf9990, pop-base, 0x17fcc8, 0x11ebf4, 0x96263c):
        cpu.hook_add(UC_HOOK_CODE, external, begin=base + target, end=base + target)
    for i in range(ticks):
        cpu.reg_write(UC_ARM64_REG_X0, obj)
        cpu.reg_write(UC_ARM64_REG_LR, done)
        cpu.reg_write(UC_ARM64_REG_SP, obj + 0x8000)
        cpu.emu_start(base + UPDATE, done, count=180)
        assert cpu.reg_read(UC_ARM64_REG_PC) == done
    return events, unpack('<I', cpu.mem_read(obj + 0x318, 4))[0]


def check(raw):
    image = bytearray(raw)
    for start, _, _ in REGIONS:
        image[start] ^= 1
        try:
            apply_opening(image)
        except ValueError:
            pass
        else:
            raise AssertionError('unknown prologue accepted')
        image[start] ^= 1
    apply_opening(image)
    assert image[:SITE] == raw[:SITE] and image[SITE+8:] == raw[SITE+8:]
    assembled = stage(raw)
    assert assembled[UPDATE:0x17faf4] == image[UPDATE:0x17faf4]
    completed = ['OP999', ('pop', 22)]
    assert exercise(raw, 3, 2, 1) == (completed + ['download'], 7)
    assert exercise(image, 3, 0, 1) == ([], 3)  # no remaining tasks, mark queue done
    assert exercise(image, 3, 2, 1) == (completed, 6)
    assert exercise(assembled, 3, 0, 3) == (completed + ['unschedule', 'prologue', ('pop', 5)], 6)
    print('CN92 native prologue: OP999, local content ready, prologue, scene exit OK')


if __name__ == '__main__':
    check(Path(sys.argv[1]).read_bytes())
