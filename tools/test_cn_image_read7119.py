# SPDX-License-Identifier: GPL-3.0-only
"""python3 tools/test_cn_image_read7119.py <CN92 executable> [cn_base_04.zip]"""
from hashlib import sha256
from pathlib import Path
from struct import pack
import sys
from zipfile import ZipFile

from unicorn import Uc, UC_ARCH_ARM64, UC_MODE_ARM, UC_HOOK_CODE
from unicorn.arm64_const import (UC_ARM64_REG_LR, UC_ARM64_REG_PC, UC_ARM64_REG_SP,
                                 UC_ARM64_REG_X0, UC_ARM64_REG_X8)
from cn_draws60 import BASE
from cn_image_read7119 import CODE, END, CLEARERR, FREAD, FSEEK, REGIONS, apply_image_read
from cn_story719 import stage


def load(image, entry, raw, reads, *, seek_error=False, allocation_error=False):
    """Use the real Cocos image, file and Data routines up to the decoder."""
    cpu = Uc(UC_ARCH_ARM64, UC_MODE_ARM)
    cpu.mem_map(BASE, 0x1500000)
    for lo, hi in ((CODE, END), (0x924bb0, 0x924ef4), (0x97322c, 0x973770),
                   (0xa0ca00, 0xa0ca64), (0xa1691c, 0xa16ac0), (0xfdc990, 0xfdc9b0)):
        cpu.mem_write(BASE+lo, bytes(image[lo:hi]))
    obj, path, utils, vtable, file, data, stack, stop = [
        BASE+off for off in (0x1200000, 0x1201000, 0x1202000, 0x1203000,
                            0x1204000, 0x1210000, 0x1400000, 0x1401000)]
    short = b'bg_adv_20231.jpg'
    name = short.ljust(23, b'\0') + bytes([len(short)])
    cpu.mem_write(path, name)
    cpu.mem_write(utils, pack('<Q', vtable))
    for slot, fn in ((40, 0x97322c), (56, 0x9735e4), (80, 0x9743c4), (296, 0x9743c4)):
        cpu.mem_write(vtable+slot, pack('<Q', BASE+fn))
    calls, result = [], []
    expected = list(reads)

    def handle(cpu, addr, size, _):
        pc = addr-BASE
        a, b, c, d = (cpu.reg_read(UC_ARM64_REG_X0+i) for i in range(4))
        value = 0
        if pc == 0xa0cd5c:
            value = utils
        elif pc in (0x9743c4, 0xce4d6c):
            assert cpu.mem_read(b, 24) == name
            cpu.mem_write(a if pc == 0xce4d6c else cpu.reg_read(UC_ARM64_REG_X8), name)
        elif pc == 0xce5864:
            assert cpu.mem_read(a, len(short)) == short
            value = file
        elif pc == 0xce584c:
            assert a == file
            value = 22
        elif pc == 0xce58e8:
            assert a == 22
            cpu.mem_write(b+96, pack('<Q', len(raw)))
        elif pc == 0xce6650:
            assert not a and b == len(raw)
            value = 0 if allocation_error else data
        elif pc == FREAD:
            assert (a,b,c,d) == (data,1,len(raw),file) and expected
            value = expected.pop(0)
            assert 0 <= value <= len(raw)
            cpu.mem_write(a, raw[:value])
            calls.append('read')
        elif pc == CLEARERR:
            assert a == file
            calls.append('clear')
        elif pc == FSEEK:
            assert (a,b,c) == (file,0,0)
            value = int(seek_error)
            calls.append('seek')
        elif pc == 0xce5804:
            assert a == file
            calls.append('close')
        elif pc == 0xce58a0:
            assert a in (0,data)
            if a:
                calls.append('release')
        elif pc == 0x924c88:
            assert a == obj and b == data
            result.append(bytes(cpu.mem_read(b,c)))
            value = 1
        else:
            return
        cpu.reg_write(UC_ARM64_REG_X0, value)
        cpu.reg_write(UC_ARM64_REG_PC, cpu.reg_read(UC_ARM64_REG_LR))

    cpu.hook_add(UC_HOOK_CODE, handle)
    cpu.reg_write(UC_ARM64_REG_X0, obj)
    cpu.reg_write(UC_ARM64_REG_X0+1, path)
    cpu.reg_write(UC_ARM64_REG_SP, stack)
    cpu.reg_write(UC_ARM64_REG_LR, stop)
    cpu.emu_start(BASE+entry, stop, count=1000)
    assert cpu.reg_read(UC_ARM64_REG_PC) == stop and cpu.reg_read(UC_ARM64_REG_SP) == stack
    assert not expected and cpu.reg_read(UC_ARM64_REG_X0) == len(result)
    sequence = ['read'] if reads else []
    if seek_error or len(reads) == 2:
        sequence += ['clear', 'seek']
        if not seek_error:
            sequence.append('read')
    sequence.append('close')
    if raw and not allocation_error:
        sequence.append('release')
    assert calls == sequence
    return result


def check(binary, raw):
    image = stage(binary)
    for at in [CODE]+[lo for lo, _, _ in REGIONS]:
        damaged = bytearray(binary)
        damaged[at] ^= 1
        try:
            apply_image_read(damaged)
        except ValueError:
            continue
        raise AssertionError(f'Unexpected layout accepted at {at:#x}')
    n = len(raw)
    for entry in (0x924bb0, 0x924e50):
        # Original CN still passed the whole allocation to the decoder.
        assert load(binary, entry, raw, [n//2]) == [raw[:n//2].ljust(n, b'\0')]
        for reads in ([n], [n//2,n], [0,n], [n-1,n]):
            assert load(image, entry, raw, reads) == [raw]
        for reads in ([n//2,n-1], [0,0]):
            assert not load(image, entry, raw, reads)
        assert not load(image, entry, raw, [n//2], seek_error=True)
        assert not load(image, entry, raw, [], allocation_error=True)
        assert not load(image, entry, b'', [])


if __name__ == '__main__':
    payload = bytes(range(251))
    if len(sys.argv) > 2:
        with ZipFile(sys.argv[2]) as archive:
            payload = archive.read('madomagi/resource/image_native/bg/story/bg_adv_20231.jpg')
        assert sha256(payload).hexdigest() == '837657736a14f21039edb942e5867ab40cf6c94ea1cb001233377c3418983d10'
    check(Path(sys.argv[1]).read_bytes(), payload)
    print('CN92 sync/async image reads passed, including one retry, empty and failed reads')
